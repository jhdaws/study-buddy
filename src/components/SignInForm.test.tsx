import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signIn, signInWithPassword, verifyCode } from "@/app/login/actions";

import SignInForm, { RESEND_AFTER_SECONDS } from "./SignInForm";

// The real actions are a "use server" module that talks to Supabase; they
// are replaced so the form can be driven in jsdom.
vi.mock("@/app/login/actions", () => ({
  signIn: vi.fn(),
  signInWithPassword: vi.fn(),
  verifyCode: vi.fn(),
}));

const signInMock = vi.mocked(signIn);
const verifyCodeMock = vi.mocked(verifyCode);
const passwordMock = vi.mocked(signInWithPassword);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function hidden(name: string): HTMLInputElement | null {
  return document.querySelector(`input[type="hidden"][name="${name}"]`);
}

async function click(name: RegExp) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

/** The input is invalid and points at an alert carrying `message`. */
function expectFieldError(input: HTMLElement, message: string) {
  expect(input.getAttribute("aria-invalid")).toBe("true");
  const alert = screen
    .getAllByRole("alert")
    .find((element) => element.textContent === message);
  expect(alert, `no alert saying "${message}"`).toBeDefined();
  expect(input.getAttribute("aria-describedby")?.split(" ")).toContain(alert!.id);
}

describe("<SignInForm> password step", () => {
  it("opens on email and password, with the browser's sign-in autofill hints", () => {
    render(<SignInForm next="/sessions/new" />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    const email = screen.getByLabelText("Vanderbilt email") as HTMLInputElement;
    const password = screen.getByLabelText("Password") as HTMLInputElement;

    expect(email.getAttribute("autocomplete")).toBe("username");
    expect(password.type).toBe("password");
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    expect(password.className).toContain("text-base");
    expect(hidden("next")?.value).toBe("/sessions/new");
  });

  it("submits email, password and next to signInWithPassword", async () => {
    passwordMock.mockResolvedValue({});
    render(<SignInForm next="/sessions/new" />);
    fireEvent.change(screen.getByLabelText("Vanderbilt email"), {
      target: { value: "jane@vanderbilt.edu" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct horse" } });
    await click(/^sign in$/i);

    const submitted = passwordMock.mock.calls[0][1] as FormData;
    expect(submitted.get("email")).toBe("jane@vanderbilt.edu");
    expect(submitted.get("password")).toBe("correct horse");
    expect(submitted.get("next")).toBe("/sessions/new");
    expect(signInMock).not.toHaveBeenCalled();
  });

  it("shows a refused password as an alert, keeping the address", async () => {
    passwordMock.mockResolvedValue({
      formError: "That email and password don't match.",
      values: { email: "jane@vanderbilt.edu" },
    });
    render(<SignInForm />);
    await click(/^sign in$/i);

    expect(screen.getByRole("alert").textContent).toBe("That email and password don't match.");
    expect((screen.getByLabelText("Vanderbilt email") as HTMLInputElement).value).toBe(
      "jane@vanderbilt.edu",
    );
  });

  it("switches to a code by email for a new or forgetful student, and back", async () => {
    render(<SignInForm />);
    await click(/get a sign-in code by email/i);
    expect(screen.getByRole("heading", { name: "Get a sign-in code" })).toBeTruthy();
    expect(screen.queryByLabelText("Password")).toBeNull();

    await click(/i have a password/i);
    expect(screen.getByLabelText("Password")).toBeTruthy();
  });

  it("does not carry an old email error into \"Forgot your password?\" (BUG-37)", async () => {
    signInMock.mockResolvedValue({ fieldErrors: { email: ["Enter your Vanderbilt email address."] } });
    render(<SignInForm />);
    await click(/get a sign-in code by email/i);
    await click(/send code/i);
    expect(screen.getByRole("alert").textContent).toBe("Enter your Vanderbilt email address.");

    await click(/i have a password/i);
    await click(/forgot your password/i);

    expect(screen.getByRole("heading", { name: "Reset your password" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("Vanderbilt email").getAttribute("aria-invalid")).not.toBe("true");
  });
});

describe("<SignInForm> email step", () => {
  it("asks for a Vanderbilt address, mobile-sized, with a hint", () => {
    render(<SignInForm initialMode="code" />);
    const email = screen.getByLabelText("Vanderbilt email") as HTMLInputElement;

    expect(email.name).toBe("email");
    expect(email.type).toBe("email");
    expect(email.getAttribute("autocomplete")).toBe("email");
    expect(email.className).toContain("text-base");
    expect(email.className).toContain("min-h-11");
    expect(screen.getByText(/Only @vanderbilt\.edu addresses can sign in/)).toBeTruthy();
    expect(email.getAttribute("aria-describedby")).toBeTruthy();
    expect(hidden("next")).toBeNull();
  });

  it("carries a next path in a hidden field", () => {
    render(<SignInForm initialMode="code" next="/sessions/new" />);
    expect(hidden("next")?.value).toBe("/sessions/new");
  });

  it("shows a field error and a form error as alerts, keeping what was typed", () => {
    render(
      <SignInForm
        initialMode="code"
        initialState={{
          fieldErrors: { email: ["Use your @vanderbilt.edu email address."] },
          formError: "Something went wrong on our side. Try again in a moment.",
          values: { email: "jane@gmail.com" },
        }}
      />,
    );
    const email = screen.getByLabelText("Vanderbilt email") as HTMLInputElement;
    expect(email.value).toBe("jane@gmail.com");
    expectFieldError(email, "Use your @vanderbilt.edu email address.");
    expect(
      screen.getAllByRole("alert").some((a) => a.textContent?.includes("Try again in a moment")),
    ).toBe(true);
  });

  it("submits to signIn, then moves to the code step for that address", async () => {
    signInMock.mockResolvedValue({ sentTo: "jane@vanderbilt.edu" });
    render(<SignInForm initialMode="code" next="/sessions/new" />);

    fireEvent.change(screen.getByLabelText("Vanderbilt email"), {
      target: { value: "Jane@Vanderbilt.edu" },
    });
    await click(/send code/i);

    expect(signInMock).toHaveBeenCalledTimes(1);
    const sent = signInMock.mock.calls[0][1] as FormData;
    expect(sent.get("email")).toBe("Jane@Vanderbilt.edu");
    expect(sent.get("next")).toBe("/sessions/new");

    expect(screen.getByRole("heading", { name: "Check your inbox" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("jane@vanderbilt.edu");
  });
});

describe("<SignInForm> code step", () => {
  const sent = { sentTo: "jane@vanderbilt.edu" };

  it("offers a resend only after the countdown, posting the same address to signIn", async () => {
    vi.useFakeTimers();
    try {
      signInMock.mockResolvedValue({ sentTo: "jane@vanderbilt.edu" });
      render(<SignInForm initialMode="code" next="/sessions/new" initialState={sent} />);
      expect(screen.getByText(/Resend in 1:00/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: /resend code/i })).toBeNull();

      for (let i = 0; i < RESEND_AFTER_SECONDS; i++) {
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      }
      vi.useRealTimers();
      await click(/resend code/i);

      expect(signInMock).toHaveBeenCalledTimes(1);
      const data = signInMock.mock.calls[0][1] as FormData;
      expect(data.get("email")).toBe("jane@vanderbilt.edu");
      expect(data.get("next")).toBe("/sessions/new");
    } finally {
      vi.useRealTimers();
    }
  });

  it("draws one box per digit, at least six, over a single real input", () => {
    render(<SignInForm initialMode="code" initialState={sent} />);
    const code = screen.getByLabelText("Sign-in code") as HTMLInputElement;
    const boxes = () => code.parentElement!.querySelectorAll("[aria-hidden] > span");
    expect(boxes()).toHaveLength(6);
    fireEvent.change(code, { target: { value: "12345678" } });
    expect(boxes()).toHaveLength(8);
    expect(boxes()[7].textContent).toBe("8");
  });

  it("asks for the code with a numeric, one-time-code input", () => {
    render(<SignInForm initialMode="code" next="/sessions/new" initialState={sent} />);
    const code = screen.getByLabelText("Sign-in code") as HTMLInputElement;

    expect(code.name).toBe("code");
    expect(code.getAttribute("inputmode")).toBe("numeric");
    expect(code.getAttribute("autocomplete")).toBe("one-time-code");
    expect(code.className).toContain("text-base");
    expect(code.className).toContain("min-h-11");
    expect(hidden("email")?.value).toBe("jane@vanderbilt.edu");
    expect(hidden("next")?.value).toBe("/sessions/new");
    // Code only: the email carries no link any more.
    expect(screen.getByRole("status").textContent).toMatch(/We sent a sign-in code to/);
    expect(screen.getByRole("status").textContent).not.toMatch(/link/i);
    // Not from "Forgot your password?", so no reset flag.
    expect(hidden("reset")).toBeNull();
  });

  it("posts reset=1 from \"Forgot your password?\", and not from \"New here?\"", () => {
    const { unmount } = render(<SignInForm next="/sessions" initialState={sent} />);
    fireEvent.click(screen.getByRole("button", { name: "Forgot your password?" }));
    expect(hidden("reset")?.value).toBe("1");
    unmount();

    render(<SignInForm next="/sessions" initialState={sent} />);
    fireEvent.click(screen.getByRole("button", { name: "Get a sign-in code by email" }));
    expect(hidden("reset")).toBeNull();
  });

  it("submits email, code and next to verifyCode", async () => {
    verifyCodeMock.mockResolvedValue({});
    render(<SignInForm initialMode="code" next="/sessions/new" initialState={sent} />);

    fireEvent.change(screen.getByLabelText("Sign-in code"), { target: { value: "123456" } });
    await click(/^sign in$/i);

    expect(verifyCodeMock).toHaveBeenCalledTimes(1);
    const data = verifyCodeMock.mock.calls[0][1] as FormData;
    expect(data.get("email")).toBe("jane@vanderbilt.edu");
    expect(data.get("code")).toBe("123456");
    expect(data.get("next")).toBe("/sessions/new");
  });

  it("shows a refused code as an alert and keeps it in the field", async () => {
    verifyCodeMock.mockResolvedValue({
      fieldErrors: { code: ["Enter the code from the email — digits only."] },
      values: { email: "jane@vanderbilt.edu", code: "12a456" },
    });
    render(<SignInForm initialMode="code" initialState={sent} />);

    fireEvent.change(screen.getByLabelText("Sign-in code"), { target: { value: "12a456" } });
    await click(/^sign in$/i);

    const code = screen.getByLabelText("Sign-in code") as HTMLInputElement;
    expect(code.value).toBe("12a456");
    expectFieldError(code, "Enter the code from the email — digits only.");
  });

  it("shows a form-level error from verifyCode", async () => {
    verifyCodeMock.mockResolvedValue({
      formError: "That code didn't work.",
      values: { email: "jane@vanderbilt.edu", code: "123456" },
    });
    render(<SignInForm initialMode="code" initialState={sent} />);
    await click(/^sign in$/i);
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toContain(
      "That code didn't work.",
    );
  });

  it("goes back to the email step, prefilled, with 'Use a different email'", async () => {
    render(<SignInForm initialMode="code" initialState={sent} />);
    await click(/use a different email/i);

    const email = screen.getByLabelText("Vanderbilt email") as HTMLInputElement;
    expect(email.value).toBe("jane@vanderbilt.edu");
    expect(screen.queryByLabelText("Sign-in code")).toBeNull();
  });

  it("shows the code step again after a new email is sent", async () => {
    signInMock.mockResolvedValue({ sentTo: "other@vanderbilt.edu" });
    render(<SignInForm initialMode="code" initialState={sent} />);
    await click(/use a different email/i);

    fireEvent.change(screen.getByLabelText("Vanderbilt email"), {
      target: { value: "other@vanderbilt.edu" },
    });
    await click(/send code/i);

    expect(screen.getByRole("status").textContent).toContain("other@vanderbilt.edu");
    expect(hidden("email")?.value).toBe("other@vanderbilt.edu");
  });
});
