// Error tracking with Sentry (V7, #153). Pure and client-safe: both
// src/instrumentation.ts (the server) and src/instrumentation-client.ts (the
// browser) build their Sentry.init() options here, so what leaves the app is
// decided -- and unit tested -- in one place.
//
// OFF UNTIL A DSN IS SET. With no DSN, sentryOptions() returns null and
// Sentry is never initialised: local runs, CI, the Docker image and previews
// send nothing. The DSN goes in Vercel's Production environment only
// (docs/ops/monitoring.md, "One-time setup"):
//   SENTRY_DSN              read by the server at run time
//   NEXT_PUBLIC_SENTRY_DSN  the same value, inlined into the browser bundle at
//                           build time. A DSN is not a secret -- it only lets
//                           someone SEND events to the project -- which is why
//                           Sentry is designed for it to ship to browsers.
//
// WHAT IS SENT: unhandled errors only. No performance tracing (sample rate
// 0), no session replay, no breadcrumbs from the console (our own log lines
// are already in Vercel, and they should stay there; the Console
// integration is dropped for the same reason), and no browser sessions
// (BrowserSession sends one per page view, outside beforeSend).
//
// WHAT IS NEVER SENT (Sprint 4 A09, the same rule as src/lib/log.ts): cookies
// and headers (a session token lives in a cookie), request bodies and query
// strings (form fields, a sign-in code in a link), the user's IP or email,
// and anything shaped like an email address in an error's text.
//
// Two layers. `dataCollection` (Sentry 11; it replaced `sendDefaultPii`,
// which 11 silently ignores) stops the SDK collecting those in the first
// place -- `userInfo: false` is also what stops the browser asking Sentry to
// infer the visitor's IP. scrubEvent() then strips the same things from each
// event, because an SDK default can change in a new version and this must
// not. The options are checked against the SDK's own type (`satisfies`), and
// src/lib/monitoring.test.ts starts the real SDK with them, so an option the
// SDK does not know fails the build or the tests instead of doing nothing.

import type { ErrorEvent, init } from "@sentry/nextjs";

/** What Sentry.init() accepts, from the SDK itself. */
type SentryInitOptions = Parameters<typeof init>[0];

/** What sentryOptions() needs. */
export type MonitoringEnv = {
  dsn: string | undefined;
  /** "production", "staging", ... -- the same name /api/health reports. */
  environment: string;
  /** The deployed commit, so an error points at the code that threw it. */
  release: string | null;
};

/** Something shaped like an email address, stopping at brackets and quotes. */
const EMAIL = /[^\s@"'<>()[\]=,;:]+@[^\s@"'<>()[\]=,;:]+\.[a-z]{2,}/gi;

/** A DSN as Sentry issues them: https://<key>@<host>/<project id>. */
export function isSentryDsn(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username.length > 0 && /^\/\d+$/.test(url.pathname);
  } catch {
    return false;
  }
}

/** The origin events are sent to, for the browser's connect-src (src/lib/security-headers.ts). */
export function sentryOrigin(dsn: string | undefined): string | null {
  return isSentryDsn(dsn) ? new URL(dsn).origin : null;
}

function withoutQuery(url: string): string {
  return url.split("?")[0];
}

function redact(text: string | undefined): string | undefined {
  return text?.replace(EMAIL, "[email]");
}

/**
 * Sentry's beforeSend: removes everything listed under WHAT IS NEVER SENT.
 * Returns the same event, changed in place, so Sentry still sends it.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.query_string;
    // The path is useful ("/sessions/<id>/..."); a query string is not kept.
    if (event.request.url) event.request.url = withoutQuery(event.request.url);
  }
  // captureRequestError() copies the path, query string and all, here too
  // (/auth/confirm?token_hash=...).
  const nextjs = event.contexts?.nextjs;
  if (nextjs && typeof nextjs.request_path === "string") {
    nextjs.request_path = withoutQuery(nextjs.request_path);
  }
  if (event.transaction) event.transaction = withoutQuery(event.transaction);
  // Only an opaque id may identify a user; never an email, name or IP.
  if (event.user) {
    event.user = event.user.id === undefined ? {} : { id: event.user.id };
  }
  delete event.breadcrumbs;
  event.message = redact(event.message);
  for (const exception of event.exception?.values ?? []) {
    exception.value = redact(exception.value);
  }
  return event;
}

/** Integrations we never run: see WHAT IS SENT. */
export const DROPPED_INTEGRATIONS = ["Breadcrumbs", "BrowserSession", "Console"];

/** Options for Sentry.init(), or null when monitoring is off. */
export function sentryOptions({ dsn, environment, release }: MonitoringEnv) {
  if (!isSentryDsn(dsn)) return null;
  return {
    dsn,
    environment,
    release: release ?? undefined,
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      // A local variable's value can be a password or a code.
      stackFrameVariables: false,
      databaseQueryData: false,
    },
    integrations: <T extends { name: string }>(defaults: T[]): T[] =>
      defaults.filter((integration) => !DROPPED_INTEGRATIONS.includes(integration.name)),
    beforeSend: scrubEvent,
  } satisfies SentryInitOptions;
}
