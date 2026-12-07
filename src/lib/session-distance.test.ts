import { describe, expect, it } from "vitest";

import type { SessionListItem } from "@/lib/sessions";

import { formatDistance, sortByDistance } from "./session-distance";

// A student standing at Featheringill Hall.
const ORIGIN = { lat: 36.1445, lng: -86.8035 };

function session(id: string, lat: number, lng: number): SessionListItem {
  return {
    id,
    course: { departmentCode: "CS", number: "3251", title: null },
    topic: "Topic",
    locationLabel: "Somewhere",
    room: null,
    lat,
    lng,
    startsAt: "2026-10-01T19:00:00.000Z",
    endsAt: "2026-10-01T21:00:00.000Z",
    capacity: 4,
    attendeeCount: 1,
    seatsLeft: 3,
    hostDisplayName: "Priya",
  };
}

// ~110 m north per 0.001 degree of latitude.
const here = session("here", 36.1445, -86.8035);
const near = session("near", 36.1455, -86.8035);
const far = session("far", 36.1545, -86.8035);

describe("sortByDistance", () => {
  it("puts the nearest session first and reports each distance", () => {
    const result = sortByDistance([far, here, near], ORIGIN);
    expect(result.map((r) => r.session.id)).toEqual(["here", "near", "far"]);
    expect(result[0].meters).toBeCloseTo(0, 0);
    expect(result[1].meters).toBeGreaterThan(100);
    expect(result[1].meters).toBeLessThan(120);
    expect(result[2].meters).toBeGreaterThan(1000);
  });

  it("keeps the incoming order for sessions the same distance away", () => {
    const a = session("a", 36.1455, -86.8035);
    const b = session("b", 36.1455, -86.8035);
    expect(sortByDistance([b, a], ORIGIN).map((r) => r.session.id)).toEqual(["b", "a"]);
  });

  it("sorts sessions with unusable coordinates last, in their incoming order", () => {
    const nanLat = session("nan", Number.NaN, -86.8035);
    const wild = session("wild", 123, -86.8035);
    const result = sortByDistance([nanLat, far, wild, near], ORIGIN);
    expect(result.map((r) => r.session.id)).toEqual(["near", "far", "nan", "wild"]);
    expect(result[2].meters).toBeNull();
    expect(result[3].meters).toBeNull();
  });

  it("changes nothing, and measures nothing, when the origin is not real", () => {
    const result = sortByDistance([far, near], { lat: Number.NaN, lng: 0 });
    expect(result.map((r) => r.session.id)).toEqual(["far", "near"]);
    expect(result.every((r) => r.meters === null)).toBe(true);
  });

  it("does not mutate its input", () => {
    const input = [far, near];
    sortByDistance(input, ORIGIN);
    expect(input.map((s) => s.id)).toEqual(["far", "near"]);
  });

  it("returns an empty list for no sessions", () => {
    expect(sortByDistance([], ORIGIN)).toEqual([]);
  });
});

describe("formatDistance", () => {
  it("rounds short walks to the nearest 10 m, never below 10 m", () => {
    expect(formatDistance(0)).toBe("10 m");
    expect(formatDistance(4)).toBe("10 m");
    expect(formatDistance(246)).toBe("250 m");
    expect(formatDistance(294)).toBe("290 m");
  });

  it("switches to miles once the rounded distance reaches 300 m, to one decimal", () => {
    expect(formatDistance(295)).toBe("0.2 mi");
    expect(formatDistance(300)).toBe("0.2 mi");
    expect(formatDistance(483)).toBe("0.3 mi");
    expect(formatDistance(1609.344)).toBe("1.0 mi");
    expect(formatDistance(16093)).toBe("10.0 mi");
  });

  it("says nothing when the distance is unknown or not a real length", () => {
    expect(formatDistance(null)).toBe("");
    expect(formatDistance(Number.NaN)).toBe("");
    expect(formatDistance(Number.POSITIVE_INFINITY)).toBe("");
    expect(formatDistance(-5)).toBe("");
  });
});
