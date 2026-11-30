import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEMO_MAP_ID,
  googleMapsMapId,
  googleMapsServerKey,
  optionalGoogleMapsBrowserKey,
  supabaseEnv,
  supabaseSecretKey,
} from "./env";

const URL_VAR = "NEXT_PUBLIC_SUPABASE_URL";
const KEY_VAR = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("supabaseEnv", () => {
  it("returns the URL and key when both are set", () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv(URL_VAR, "https://abc123.supabase.co");
    vi.stubEnv(KEY_VAR, "sb_publishable_test");

    expect(supabaseEnv()).toEqual({
      url: "https://abc123.supabase.co",
      anonKey: "sb_publishable_test",
    });
  });

  it("prefers SUPABASE_URL when set (BUG-24 server override)", () => {
    vi.stubEnv(URL_VAR, "http://127.0.0.1:54321");
    vi.stubEnv("SUPABASE_URL", "http://host.docker.internal:54321");
    vi.stubEnv(KEY_VAR, "sb_publishable_test");

    expect(supabaseEnv()).toEqual({
      url: "http://host.docker.internal:54321",
      anonKey: "sb_publishable_test",
    });
  });

  it("names the variable that is missing", () => {
    vi.stubEnv(URL_VAR, "https://abc123.supabase.co");
    vi.stubEnv(KEY_VAR, "");

    expect(() => supabaseEnv()).toThrow(KEY_VAR);
  });

  it("rejects a Postgres connection string pasted as the URL", () => {
    vi.stubEnv(URL_VAR, "postgresql://postgres:secret@db.abc123.supabase.co:5432/postgres");
    vi.stubEnv(KEY_VAR, "sb_publishable_test");

    expect(() => supabaseEnv()).toThrow(/not a postgresql:\/\/ connection string/);
  });
});

describe("googleMapsServerKey", () => {
  it("throws rather than returning undefined when unset", () => {
    vi.stubEnv("GOOGLE_MAPS_SERVER_API_KEY", "");

    expect(() => googleMapsServerKey()).toThrow("GOOGLE_MAPS_SERVER_API_KEY");
  });
});

describe("optionalGoogleMapsBrowserKey (M4)", () => {
  it("returns the key when set", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", "test-browser-key");

    expect(optionalGoogleMapsBrowserKey()).toBe("test-browser-key");
  });

  it("returns null rather than throwing when unset, so the map can fall back", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", "");

    expect(optionalGoogleMapsBrowserKey()).toBeNull();
  });
});

describe("googleMapsMapId (M4)", () => {
  it("returns the configured map ID", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID", "test-map-id");

    expect(googleMapsMapId()).toBe("test-map-id");
  });

  it("falls back to Google's demo map ID", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID", "");

    expect(googleMapsMapId()).toBe(DEMO_MAP_ID);
  });
});

describe("supabaseSecretKey", () => {
  it("returns the key when set", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");

    expect(supabaseSecretKey()).toBe("sb_secret_test");
  });

  it("throws rather than returning undefined when unset", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");

    expect(() => supabaseSecretKey()).toThrow("SUPABASE_SECRET_KEY");
  });

  it("rejects the publishable key pasted in its place", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_publishable_test");

    expect(() => supabaseSecretKey()).toThrow(/publishable key/);
  });
});
