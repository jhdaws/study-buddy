"use server";

// Server actions for sign-in, the display-name and password steps, and
// sign-out (US-01, US-21). Owner: Track A.
//
// Two ways in (A6):
//   - email + password, for a returning student: signInWithPassword(). No
//     email is sent, so Supabase's email limits never apply.
//   - a one-time code by email, to sign up or when the password is
//     forgotten: signIn() sends it, verifyCode() checks it, and the student
//     then chooses a password (setPassword()).
//
// A "use server" file may export only async functions (and types, which are
// erased). Every action is a public POST endpoint: validate inside it.
//
// The email-domain rule in signInSchema is for the error message only. The
// authoritative check is A2's (#15) signup trigger in the database, so that
// calling the Supabase auth API directly cannot bypass it (US-01b).

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  authErrorReason,
  databaseErrorMessage,
  PASSWORD_CHANGE_NEEDS_CODE_MESSAGE,
  passwordSignInErrorMessage,
  setPasswordErrorMessage,
  signInErrorMessage,
  verifyCodeErrorMessage,
} from "@/lib/errors";
import { isAcceptedLinkType, loginWithLinkError } from "@/lib/email-link";
import { requestOrigin } from "@/lib/request-origin";
import { logSecurityEvent } from "@/lib/security-log";
import {
  DEFAULT_NEXT_PATH,
  loginPath,
  passwordPath,
  safeNext,
  safeNextPath,
} from "@/lib/safe-next";
import {
  canChoosePassword,
  createClient,
  getCurrentUser,
  HAS_PASSWORD,
  hasPassword,
  pathAfterSignIn,
} from "@/lib/supabase/server";
import {
  displayNameSchema,
  formValues,
  invalidFormState,
  passwordSignInSchema,
  setPasswordSchema,
  signInSchema,
  verifyCodeSchema,
  type DisplayNameField,
  type FormState,
  type PasswordSignInField,
  type SetPasswordField,
  type SignInField,
  type VerifyCodeField,
} from "@/lib/validation";

/**
 * What signIn() hands back to `useActionState`. Start from `{}`.
 * `sentTo` is set once a link has gone out: show "check your inbox" for that
 * address instead of the form.
 */
export type SignInState = FormState<SignInField> & {
  sentTo?: string;
};

/**
 * What signInWithPassword() hands back when it does not redirect. Start
 * from `{}`. `values` never carries the password back to the browser.
 */
export type PasswordSignInState = FormState<PasswordSignInField>;

/** What setPassword() hands back when it does not redirect. Start from `{}`. */
export type SetPasswordState = FormState<SetPasswordField>;

/**
 * What verifyCode() hands back when it does not redirect (it redirects on
 * success). Start from `{}`.
 */
export type VerifyCodeState = FormState<VerifyCodeField>;

/** What saveDisplayName() hands back when it does not redirect. Start from `{}`. */
export type DisplayNameState = FormState<DisplayNameField>;

// ---------------------------------------------------------------------------
// signIn -- A3 (#16).
//
// Form fields: `email`, and an optional hidden `next` (where to go after
// signing in; dropped unless safeNextPath() accepts it).
//
// The email carries ONLY the one-time code (A1's template,
// supabase/templates/magic_link.html). The link was dropped again on
// 2026-11-11: Vanderbilt's Outlook filtering held emails that carried one.
// `emailRedirectTo` is still set, for links already in inboxes: such a link
// is `emailRedirectTo` plus `&token_hash=…&type=email`, so it lands on
// /auth/confirm on this origin and works on any device. The token
// is spent only by the "Continue signing in" button on /login/continue
// (confirmSignIn() below), so a mail scanner that opens the link first
// spends nothing, and the code still works too.
//
// Same reply whether or not the address already has an account:
// signInWithOtp() signs up a new address and signs in a known one, and both
// end in { sentTo }.
// ---------------------------------------------------------------------------

/** Email a one-time sign-in code to a Vanderbilt address (US-01). */
export async function signIn(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return invalidFormState(parsed.error, formData);
  }
  const { email } = parsed.data;

  const origin = requestOrigin(await headers());
  if (!origin) {
    // Every browser request has a Host header; this is not a student's
    // mistake, so do not pretend a link went out.
    return { formError: signInErrorMessage(null), values: formValues(formData) };
  }
  const confirm = new URL("/auth/confirm", origin);
  confirm.searchParams.set("next", safeNextPath(formData.get("next")) ?? DEFAULT_NEXT_PATH);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirm.toString(), shouldCreateUser: true },
  });
  if (error) {
    return { formError: signInErrorMessage(error), values: formValues(formData) };
  }
  return { sentTo: email };
}

// ---------------------------------------------------------------------------
// verifyCode -- A3 (#16).
//
// The sign-in email carries a one-time code and, since 2026-10-12, nothing
// else: Vanderbilt mail goes through Microsoft Outlook, whose Safe Links
// scanning can open a link before the student does and spend the token, and
// a code typed on a phone works even when the email was opened on a laptop.
//
// A code sign-in always goes on to the password step (A6): the student is
// either new, or here because they forgot their password.
//
// Form fields: `email` and `next` (hidden, carried over from the sign-in
// step) and `code`. The email is re-validated -- the hidden field is as
// forgeable as any other -- and Supabase checks that the code belongs to it.
// ---------------------------------------------------------------------------

/** Sign in with the one-time code from the email (US-01). */
export async function verifyCode(
  _prev: VerifyCodeState,
  formData: FormData,
): Promise<VerifyCodeState> {
  const parsed = verifyCodeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return invalidFormState(parsed.error, formData);
  }
  const { email, code } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error || !data.user) {
    // SEC-09: the reason code and a hash of the address; never the code.
    await logSecurityEvent({ event: "sign_in_code_failed", reason: authErrorReason(error), email });
    return { formError: verifyCodeErrorMessage(error), values: formValues(formData) };
  }

  // The name step first if there is no name (A4), then the password step --
  // but only for a student with no password yet, or one who came from
  // "Forgot your password?" (reset=1). A returning student who simply signed
  // in by code goes straight on (BUG-22: every code sign-in used to be sent
  // to choose a password).
  const destination = await pathAfterSignIn(supabase, data.user, formData.get("next"), {
    choosePassword: formData.get("reset") === "1",
  });
  // Outside any try/catch: redirect() works by throwing.
  redirect(destination);
}

// ---------------------------------------------------------------------------
// confirmSignIn -- A7. The "Continue signing in" button on /login/continue.
//
// The emailed link lands on that page instead of being verified on GET
// (src/app/auth/confirm/route.ts), so a mail scanner that opens the link
// spends nothing: only this POST, made when the student presses the button,
// uses the one-time token. Form fields, all hidden: `token_hash`, `type`,
// `next`.
//
// Like a code sign-in, this always goes on to the password step (and the
// name step first if needed): the emailed link is for signing up and for a
// forgotten password, the same as the code.
// ---------------------------------------------------------------------------

/** Sign in with the token from the emailed link, once the student asks to. */
export async function confirmSignIn(formData: FormData): Promise<void> {
  const tokenHash = formData.get("token_hash");
  const type = formData.get("type");
  const next = formData.get("next");
  if (typeof tokenHash !== "string" || tokenHash === "" || !isAcceptedLinkType(type)) {
    redirect(loginWithLinkError(next));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error || !data.user) {
    // SEC-09: the reason code only. A link carries no email, and the token
    // hash is a credential, so neither is logged.
    await logSecurityEvent({ event: "sign_in_link_failed", reason: authErrorReason(error) });
    redirect(loginWithLinkError(next));
  }

  // As verifyCode(): the password step only if they have none yet (BUG-22).
  // Emails no longer carry a link; this serves links already sent.
  redirect(await pathAfterSignIn(supabase, data.user, next));
}

// ---------------------------------------------------------------------------
// signInWithPassword -- A6. A returning student's way in: no email is sent.
//
// Form fields: `email`, `password`, and an optional hidden `next`.
//
// Supabase answers an unknown address and a wrong password the same way
// (invalid_credentials), so the message never says whether an account
// exists. The password is never echoed back in `values`.
//
// An account given its password outside the app -- the Supabase dashboard,
// or a test user -- has no HAS_PASSWORD flag; signing in with a password
// proves it has one, so the flag is set here rather than sending the
// student to choose a password they already have.
// ---------------------------------------------------------------------------

/** Sign in with a Vanderbilt email and password (US-01). */
export async function signInWithPassword(
  _prev: PasswordSignInState,
  formData: FormData,
): Promise<PasswordSignInState> {
  const parsed = passwordSignInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return withoutPasswords(invalidFormState(parsed.error, formData));
  }
  const { email, password } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // SEC-09: the reason code and a hash of the address; never the password.
    await logSecurityEvent({ event: "sign_in_password_failed", reason: authErrorReason(error), email });
    return { formError: passwordSignInErrorMessage(error), values: { email } };
  }

  let user = data.user;
  if (!hasPassword(user)) {
    const { data: updated } = await supabase.auth.updateUser({ data: { [HAS_PASSWORD]: true } });
    // If that failed, requireUser() just asks for a password once; not worth
    // an error now that the student is signed in.
    if (updated.user) user = updated.user;
  }

  redirect(await pathAfterSignIn(supabase, user, formData.get("next")));
}

// ---------------------------------------------------------------------------
// setPassword -- A6. The step at /login/password, after a code sign-in.
// Form fields: `password`, `confirmPassword`, and an optional hidden `next`.
//
//   1. getCurrentUser() -- NOT requireUser(), which sends a student without
//      a password to this very step. Signed out: to /login.
//   1b. canChoosePassword() (SEC-15): a student who already has a password
//      may replace it only within 15 minutes of signing in by code. Anyone
//      else gets PASSWORD_CHANGE_NEEDS_CODE_MESSAGE and nothing changes.
//   2. setPasswordSchema; on failure, field errors (passwords not echoed).
//   3. updateUser() sets the password and the HAS_PASSWORD flag together.
//      Supabase enforces its own minimum length (keep it at
//      PASSWORD_MIN_LENGTH; supabase/README.md) -- the schema is for the
//      message.
//   4. redirect() to the safe `next`, else /sessions.
// ---------------------------------------------------------------------------

/** Choose (or replace) the password for this account (US-01, A6). */
export async function setPassword(
  _prev: SetPasswordState,
  formData: FormData,
): Promise<SetPasswordState> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(loginPath(formData.get("next")));
  }

  const supabase = await createClient();
  if (!(await canChoosePassword(supabase, user))) {
    return { formError: PASSWORD_CHANGE_NEEDS_CODE_MESSAGE };
  }

  const parsed = setPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return withoutPasswords(invalidFormState(parsed.error, formData));
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { [HAS_PASSWORD]: true },
  });
  if (error) {
    return { formError: setPasswordErrorMessage(error) };
  }

  redirect(safeNext(formData.get("next")));
}

/** A form state with any password stripped from what goes back to the browser. */
function withoutPasswords<Field extends string>(state: FormState<Field>): FormState<Field> {
  if (!state.values) return state;
  const values: Record<string, string | undefined> = { ...state.values };
  delete values.password;
  delete values.confirmPassword;
  return { ...state, values: values as FormState<Field>["values"] };
}

// ---------------------------------------------------------------------------
// saveDisplayName -- A4 (#17). Replaced W4's stub, which saved nothing.
//
// The name step at /login/name (ADR 0008 rule 1: required at first sign-in).
// Form fields: `displayName`, and an optional hidden `next`.
//
//   1. getCurrentUser() -- NOT requireUser(), which would bounce a user
//      without a name back to this very step. Signed out: to /login.
//   2. displayNameSchema; on failure, field errors.
//   3. Update the caller's own profiles row, through their own client: A2's
//      RLS policy and column grant allow exactly that, and nothing else.
//      A2's CHECK repeats the schema's rule; its error is mapped by
//      databaseErrorMessage(). No row updated (no profile, or A2's policy
//      missing) is an error too, not a silent success.
//   4. revalidatePath("/", "layout"): the header (avatar, account sheet) is
//      in the root layout, which a redirect from a Server Function does not
//      re-render on its own. Without this it keeps the "no name yet" render
//      until a full reload.
//   5. redirect() to the password step if they have no password yet (A6),
//      else to the safe `next`, or /sessions -- outside any try.
// ---------------------------------------------------------------------------

/** Shown when the update matched no row: there is no profile to name. */
const NO_PROFILE_MESSAGE =
  "We couldn't find your profile to save that name. Sign out, sign in again, and retry.";

/** Save the display name at first sign-in (US-01, ADR 0008 rule 1). */
export async function saveDisplayName(
  _prev: DisplayNameState,
  formData: FormData,
): Promise<DisplayNameState> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(loginPath(formData.get("next")));
  }

  const parsed = displayNameSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return invalidFormState(parsed.error, formData);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", user.id)
    .select("id");
  if (error) {
    return { formError: databaseErrorMessage(error), values: formValues(formData) };
  }
  if (!data || data.length === 0) {
    return { formError: NO_PROFILE_MESSAGE, values: formValues(formData) };
  }

  revalidatePath("/", "layout");
  redirect(hasPassword(user) ? safeNext(formData.get("next")) : passwordPath(formData.get("next")));
}

// ---------------------------------------------------------------------------
// signOut -- A3 (#16), US-21.
//
// Through the server client, which ends this session at Supabase (its
// refresh token is revoked) and clears the session cookies on this response.
// Changing cookies in a Server Action makes Next re-render the layout, so the
// header flips to "Sign in".
//
// scope "local": this device only. US-21 is about leaving a shared or
// borrowed device; auth-js's default, "global", would also sign the student
// out on their own phone. A "sign out everywhere" button (ADR 0003's
// follow-up) would pass "global". The cookies are cleared even if Supabase
// cannot be reached, so the error is not shown -- there is nothing the
// student could do about it.
// ---------------------------------------------------------------------------

/** Sign out (US-21). Use as `<form action={signOut}>`. */
/**
 * SEC-15: from /login/password when this session may not change the
 * password. Signs this device out (only this one) and goes to /login, where
 * "Get a code" leads back to the password step with a fresh code. Form
 * field: an optional hidden `next`, carried through safely.
 */
export async function restartWithCode(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect(loginPath(formData.get("next")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
