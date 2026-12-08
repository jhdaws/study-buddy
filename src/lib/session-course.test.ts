import { describe, expect, it } from "vitest";

import {
  COURSE_PARAM,
  formatCourseParam,
  formatCourseText,
  hostSessionHref,
  parseCourseParam,
  parseCourseText,
} from "./session-course";

describe("formatCourseParam / parseCourseParam (US-06)", () => {
  it("round-trips a normal course", () => {
    const course = { departmentCode: "CS", number: "3251" };

    expect(formatCourseParam(course)).toBe("CS-3251");
    expect(parseCourseParam(formatCourseParam(course))).toEqual(course);
  });

  it("keeps a letter suffix on the course number", () => {
    expect(formatCourseParam({ departmentCode: "ENGL", number: "1100W" })).toBe("ENGL-1100W");
    expect(parseCourseParam("ENGL-1100W")).toEqual({
      departmentCode: "ENGL",
      number: "1100W",
    });
  });

  it("normalises a casually typed value", () => {
    // Shared links get edited; cs-3251 and CS-3251 must be the same filter.
    expect(parseCourseParam(" cs-3251 ")).toEqual({
      departmentCode: "CS",
      number: "3251",
    });
  });

  it("uses the param name the page and the chips agree on", () => {
    expect(COURSE_PARAM).toBe("course");
  });

  it("returns null for missing or empty values", () => {
    expect(parseCourseParam(null)).toBeNull();
    expect(parseCourseParam(undefined)).toBeNull();
    expect(parseCourseParam("")).toBeNull();
    expect(parseCourseParam("   ")).toBeNull();
  });

  it("reads the course box's text when there is no hyphen (#115)", () => {
    // The filter form submits the course box as ?course=, so without
    // JavaScript the value is what the student typed or picked.
    expect(parseCourseParam("CS3251")).toEqual({ departmentCode: "CS", number: "3251" });
    expect(parseCourseParam("CS 3251 · Intermediate Software Design")).toEqual({
      departmentCode: "CS",
      number: "3251",
    });
    expect(parseCourseParam("not a course")).toBeNull();
  });

  it("returns null for a value that is not a course", () => {
    expect(parseCourseParam("CS-")).toBeNull();
    expect(parseCourseParam("-3251")).toBeNull();
    expect(parseCourseParam("CS-32")).toBeNull();
    expect(parseCourseParam("not-a-course")).toBeNull();
  });
});

describe("parseCourseText / formatCourseText (#115: the course box)", () => {
  it.each([
    ["CS 3251", { departmentCode: "CS", number: "3251" }],
    ["cs3251w", { departmentCode: "CS", number: "3251W" }],
    ["C.S.-3251", { departmentCode: "CS", number: "3251" }],
    ["CS 3251 · Intermediate Software Design", { departmentCode: "CS", number: "3251" }],
    ["MATH 2410 · Methods of Linear Algebra · 2", { departmentCode: "MATH", number: "2410" }],
    ["  bsci   1510  ", { departmentCode: "BSCI", number: "1510" }],
  ])("reads %j", (text, course) => {
    expect(parseCourseText(text)).toEqual(course);
  });

  it.each([null, undefined, "", "   ", "CS", "3251", "CS 32", "CS 32510", "software design", "· CS 3251"])(
    "refuses %j",
    (text) => {
      expect(parseCourseText(text)).toBeNull();
    },
  );

  it("writes a course the way the box shows it, title optional", () => {
    expect(
      formatCourseText({ departmentCode: "CS", number: "3251", title: "Intermediate Software Design" }),
    ).toBe("CS 3251 · Intermediate Software Design");
    expect(formatCourseText({ departmentCode: "CS", number: "8395", title: null })).toBe("CS 8395");
  });

  it("reads back what it writes", () => {
    const course = { departmentCode: "PHYS", number: "1601L", title: "Lab · Mechanics" };
    expect(parseCourseText(formatCourseText(course))).toEqual({ departmentCode: "PHYS", number: "1601L" });
  });
});

describe("hostSessionHref (BUG-35)", () => {
  it("links to the create form with the course filled in", () => {
    expect(hostSessionHref({ departmentCode: "CS", number: "3251" })).toBe(
      "/sessions/new?department=CS&course=3251",
    );
  });

  it("escapes what it puts in the query string", () => {
    expect(hostSessionHref({ departmentCode: "A&B", number: "2100W" })).toBe(
      "/sessions/new?department=A%26B&course=2100W",
    );
  });
});
