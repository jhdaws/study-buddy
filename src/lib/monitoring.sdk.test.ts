// The options in src/lib/monitoring.ts, run through the REAL browser SDK
// (V7, #153). The other monitoring tests mock Sentry, which is how a dead
// option (`sendDefaultPii`, gone in Sentry 11) once passed them while the
// SDK went on collecting. Here nothing is mocked but the network.

import { BrowserClient, defaultStackParser, getDefaultIntegrations } from "@sentry/browser";
import type { Transport } from "@sentry/core";
import { describe, expect, it } from "vitest";

import { sentryOptions } from "./monitoring";

const DSN = "https://abc123def456@o4500000000000000.ingest.us.sentry.io/4500000000000001";

/** A client with our options whose transport records what would be sent. */
function client() {
  const options = sentryOptions({ dsn: DSN, environment: "production", release: "0e53f9d" })!;
  const sent: string[] = [];
  const transport = (): Transport => ({
    send: async (envelope) => {
      sent.push(JSON.stringify(envelope));
      return {};
    },
    flush: async () => true,
  });
  const sentry = new BrowserClient({
    ...options,
    transport,
    stackParser: defaultStackParser,
    integrations: options.integrations(getDefaultIntegrations({})),
  });
  sentry.init();
  return { sentry, sent };
}

describe("Sentry's browser client, given our options", () => {
  it("collects no user info, cookies, headers, bodies or query strings", () => {
    expect(client().sentry.getDataCollectionOptions()).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      databaseQueryData: false,
    });
  });

  it("runs no breadcrumbs, console capture or per-page-view sessions", () => {
    const { sentry } = client();
    expect(sentry.getIntegrationByName("Breadcrumbs")).toBeUndefined();
    expect(sentry.getIntegrationByName("BrowserSession")).toBeUndefined();
    expect(sentry.getIntegrationByName("Console")).toBeUndefined();
    expect(sentry.getIntegrationByName("GlobalHandlers")).toBeDefined();
  });

  it("tells Sentry never to infer the visitor's IP, and sends no email", async () => {
    const { sentry, sent } = client();

    sentry.captureException(new Error("No profile for jane@vanderbilt.edu"));
    await sentry.flush(2000);

    const envelope = sent.join("\\n");
    expect(envelope).toContain('"infer_ip":"never"');
    expect(envelope).not.toContain("{{auto}}");
    expect(envelope).not.toContain("jane@vanderbilt.edu");
  });
});
