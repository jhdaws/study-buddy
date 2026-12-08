import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { reportClientError } from "@/lib/monitoring-client";

import MapErrorBoundary from "./MapErrorBoundary";

vi.mock("@/lib/monitoring-client", () => ({ reportClientError: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(reportClientError).mockClear();
});

function Thrower({ error }: { error: Error | null }) {
  if (error) throw error;
  return <p>the map</p>;
}

describe("<MapErrorBoundary> (BUG-33)", () => {
  it("shows its children while nothing throws, and reports nothing", () => {
    render(
      <MapErrorBoundary fallback={<p>Map unavailable</p>}>
        <Thrower error={null} />
      </MapErrorBoundary>,
    );

    expect(screen.getByText("the map")).toBeTruthy();
    expect(screen.queryByText("Map unavailable")).toBeNull();
    expect(reportClientError).not.toHaveBeenCalled();
  });

  it("shows the fallback in place of a map that threw, and reports the error", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new TypeError("Cannot read properties of undefined (reading 'getRootNode')");

    render(
      <div>
        <h1>Study sessions</h1>
        <MapErrorBoundary fallback={<p>Map unavailable</p>}>
          <Thrower error={error} />
        </MapErrorBoundary>
      </div>,
    );

    // Only the map is lost: what is around it stays.
    expect(screen.getByRole("heading", { name: "Study sessions" })).toBeTruthy();
    expect(screen.getByText("Map unavailable")).toBeTruthy();
    expect(screen.queryByText("the map")).toBeNull();
    expect(reportClientError).toHaveBeenCalledWith(error);
  });

  it("tries the map again when it is mounted afresh", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = render(
      <MapErrorBoundary key="first" fallback={<p>Map unavailable</p>}>
        <Thrower error={new Error("refused")} />
      </MapErrorBoundary>,
    );
    expect(screen.getByText("Map unavailable")).toBeTruthy();

    // Switching to the list and back remounts it, as a new key does here.
    rerender(
      <MapErrorBoundary key="second" fallback={<p>Map unavailable</p>}>
        <Thrower error={null} />
      </MapErrorBoundary>,
    );
    expect(screen.getByText("the map")).toBeTruthy();
  });
});
