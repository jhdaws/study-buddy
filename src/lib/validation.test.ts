import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  CHAT_MESSAGE_MAX_LENGTH,
  chatMessageSchema,
  DEPARTMENT_CODE_MAX_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  MIN_CAPACITY,
  OTP_CODE_MAX_LENGTH,
  OTP_CODE_MIN_LENGTH,
  START_GRACE_MINUTES,
  createSessionSchema,
  displayNameSchema,
  editSessionSchema,
  passwordSignInSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  setPasswordSchema,
  invalidFormState,
  normalizeCourseNumber,
  normalizeDepartmentCode,
  signInSchema,
  STUDY_REQUEST_NOTE_MAX_LENGTH,
  studyRequestSchema,
  verifyCodeSchema,
  withCourseText,
} from "./validation";

// A fixed clock for every time rule, so the tests do not depend on when they
// run.
const NOW = new Date("2026-10-01T15:00:00.000Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const iso = (offsetMs: number) => new Date(NOW.getTime() + offsetMs).toISOString();

/** A submission that passes, as the form would post it: every value a string. */
function validSession(overrides: Record<string, string> = {}) {
  return {
    departmentCode: "CS",
    courseNumber: "3251",
    topic: "Design patterns review",
    room: "Room 100",
    placeId: "ChIJ-FAKE-featheringill-hall",
    locationLabel: "Featheringill Hall",
    startsAt: iso(1 * HOUR),
    endsAt: iso(3 * HOUR),
    capacity: "4",
    ...overrides,
  };
}

function fieldErrors<T>(result: z.ZodSafeParseResult<T>) {
  expect(result.success).toBe(false);
  return result.success ? {} : (z.flattenError(result.error).fieldErrors as Record<string, string[]>);
}

afterEach(() => {
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------

describe("signInSchema (US-01)", () => {
  it("accepts a Vanderbilt address, trimmed and lowercased", () => {
    const result = signInSchema.safeParse({ email: "  Jane.Doe@Vanderbilt.EDU " });
    expect(result).toEqual({ success: true, data: { email: "jane.doe@vanderbilt.edu" } });
  });

  it.each([
    ["another domain", "jane@gmail.com"],
    ["a subdomain", "jane@mail.vanderbilt.edu"],
    ["a lookalike domain", "jane@notvanderbilt.edu"],
    ["the domain as the local part", "vanderbilt.edu@gmail.com"],
  ])("rejects %s with the domain message", (_case, email) => {
    expect(fieldErrors(signInSchema.safeParse({ email })).email).toEqual([
      "Use your @vanderbilt.edu email address.",
    ]);
  });

  it("gives one message for a malformed address, not the domain one too", () => {
    expect(fieldErrors(signInSchema.safeParse({ email: "not-an-email" })).email).toEqual([
      "Enter a valid email address.",
    ]);
  });

  it("asks for an address when the field is blank or missing", () => {
    expect(fieldErrors(signInSchema.safeParse({ email: "   " })).email?.[0]).toBe(
      "Enter your Vanderbilt email address.",
    );
    expect(fieldErrors(signInSchema.safeParse({})).email?.[0]).toBe(
      "Enter your Vanderbilt email address.",
    );
  });
});

// ---------------------------------------------------------------------------

describe("verifyCodeSchema (US-01)", () => {
  const email = "jane@vanderbilt.edu";

  it("accepts the code, dropping spaces and hyphens a paste might add", () => {
    for (const code of ["123456", " 123 456 ", "123-456"]) {
      expect(verifyCodeSchema.safeParse({ email, code })).toEqual({
        success: true,
        data: { email, code: "123456" },
      });
    }
  });

  it(`accepts every length Supabase can be set to (${OTP_CODE_MIN_LENGTH}-${OTP_CODE_MAX_LENGTH} digits)`, () => {
    expect(OTP_CODE_MIN_LENGTH).toBe(6);
    expect(OTP_CODE_MAX_LENGTH).toBe(10);
    for (let length = OTP_CODE_MIN_LENGTH; length <= OTP_CODE_MAX_LENGTH; length++) {
      expect(verifyCodeSchema.safeParse({ email, code: "7".repeat(length) }).success).toBe(true);
    }
  });

  it.each([
    ["too short", "12345"],
    ["too long", "12345678901"],
    ["letters", "12a456"],
    ["a full-width digit", "12345\uff16"],
  ])("rejects a code that is %s", (_case, code) => {
    expect(fieldErrors(verifyCodeSchema.safeParse({ email, code })).code).toEqual([
      "Enter the code from the email — digits only.",
    ]);
  });

  it("asks for the code when it is blank or missing", () => {
    expect(fieldErrors(verifyCodeSchema.safeParse({ email, code: "  " })).code?.[0]).toBe(
      "Enter the code from the email.",
    );
    expect(fieldErrors(verifyCodeSchema.safeParse({ email })).code?.[0]).toBe(
      "Enter the code from the email.",
    );
  });

  it("re-checks the address with the sign-in rule", () => {
    expect(fieldErrors(verifyCodeSchema.safeParse({ email: "jane@gmail.com", code: "123456" })).email)
      .toEqual(["Use your @vanderbilt.edu email address."]);
    expect(verifyCodeSchema.safeParse({ email: " Jane@Vanderbilt.EDU", code: "123456" })).toEqual({
      success: true,
      data: { email: "jane@vanderbilt.edu", code: "123456" },
    });
  });
});

// ---------------------------------------------------------------------------

describe("displayNameSchema (US-01, ADR 0008 rule 1)", () => {
  it("accepts a name, trimmed", () => {
    expect(displayNameSchema.safeParse({ displayName: "  Priya  " })).toEqual({
      success: true,
      data: { displayName: "Priya" },
    });
  });

  it("rejects a blank name", () => {
    expect(fieldErrors(displayNameSchema.safeParse({ displayName: "   " })).displayName).toEqual([
      "Enter a display name.",
    ]);
  });

  it("trims tabs and no-break spaces too, as A2's CHECK does", () => {
    expect(
      fieldErrors(displayNameSchema.safeParse({ displayName: "\t\u00a0\u3000" })).displayName,
    ).toEqual(["Enter a display name."]);
    expect(displayNameSchema.safeParse({ displayName: "\u00a0Sam\n" })).toEqual({
      success: true,
      data: { displayName: "Sam" },
    });
  });

  it(`rejects a name longer than ${DISPLAY_NAME_MAX_LENGTH} characters`, () => {
    expect(
      displayNameSchema.safeParse({ displayName: "x".repeat(DISPLAY_NAME_MAX_LENGTH) }).success,
    ).toBe(true);
    expect(
      fieldErrors(displayNameSchema.safeParse({ displayName: "x".repeat(DISPLAY_NAME_MAX_LENGTH + 1) }))
        .displayName,
    ).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------

describe("normalizeDepartmentCode / normalizeCourseNumber (S2, US-02; data/README.md)", () => {
  it.each([
    ["cs", "CS"],
    [" CS ", "CS"],
    ["C.S.", "CS"],
    ["c-s", "CS"],
  ])("normalizeDepartmentCode(%j) -> %j", (raw, expected) => {
    expect(normalizeDepartmentCode(raw)).toBe(expected);
  });

  it.each([
    ["3251", "3251"],
    [" 3251 ", "3251"],
    ["cs-3251", "CS3251"],
    ["3251w", "3251W"],
    ["2100W", "2100W"],
  ])("normalizeCourseNumber(%j) -> %j", (raw, expected) => {
    expect(normalizeCourseNumber(raw)).toBe(expected);
  });
});

describe("createSessionSchema (US-02)", () => {
  describe("department and course normalisation (S2)", () => {
    it("normalises department code the same way as the database", () => {
      const result = createSessionSchema(NOW).safeParse(
        validSession({ departmentCode: " cs " }),
      );
      expect(result.success && result.data.departmentCode).toBe("CS");
    });

    it("normalises course number, uppercasing a letter suffix", () => {
      const result = createSessionSchema(NOW).safeParse(
        validSession({ courseNumber: "3251w" }),
      );
      expect(result.success && result.data.courseNumber).toBe("3251W");
    });

    it("rejects a course number that is not four digits plus an optional letter", () => {
      for (const courseNumber of ["325", "32511", "CS3251", "3251WW"]) {
        expect(
          fieldErrors(createSessionSchema(NOW).safeParse(validSession({ courseNumber })))
            .courseNumber,
        ).toEqual(["Enter a 4-digit course number, like 3251 or 2100W."]);
      }
    });

    it("rejects a department code that normalises to nothing", () => {
      expect(
        fieldErrors(createSessionSchema(NOW).safeParse(validSession({ departmentCode: "--" })))
          .departmentCode,
      ).toEqual(["Choose a course from the list, or type one like CS 3251."]);
    });

    it(`accepts a department code of ${DEPARTMENT_CODE_MAX_LENGTH} after normalising, and refuses one longer`, () => {
      // The longest real code, INDS-NYC, normalises to 7 (data/README.md).
      const real = createSessionSchema(NOW).safeParse(validSession({ departmentCode: "INDS-NYC" }));
      expect(real.success && real.data.departmentCode).toBe("INDSNYC");
      expect(
        createSessionSchema(NOW).safeParse(
          validSession({ departmentCode: "A".repeat(DEPARTMENT_CODE_MAX_LENGTH) }),
        ).success,
      ).toBe(true);
      expect(
        fieldErrors(
          createSessionSchema(NOW).safeParse(
            validSession({ departmentCode: "A".repeat(DEPARTMENT_CODE_MAX_LENGTH + 1) }),
          ),
        ).departmentCode,
      ).toEqual([`Department codes are at most ${DEPARTMENT_CODE_MAX_LENGTH} letters or digits.`]);
    });
  });


  it("accepts a valid session and converts it for the database", () => {
    const result = createSessionSchema(NOW).safeParse(
      validSession({ topic: "  Design patterns review  " }),
    );
    expect(result).toEqual({
      success: true,
      data: {
        departmentCode: "CS",
        courseNumber: "3251",
        topic: "Design patterns review",
        room: "Room 100",
        placeId: "ChIJ-FAKE-featheringill-hall",
        placeSessionToken: undefined,
        locationLabel: "Featheringill Hall",
        startsAt: new Date(NOW.getTime() + 1 * HOUR),
        endsAt: new Date(NOW.getTime() + 3 * HOUR),
        capacity: 4,
        repeatWeekly: false,
        weeks: undefined,
      },
    });
  });

  it("passes the picker's Autocomplete session token through, trimmed (M2)", () => {
    const token = "0b6c8a52-3f0e-4c1d-9d55-6f1d3c0a9e21";
    const result = createSessionSchema(NOW).safeParse(
      validSession({ placeSessionToken: ` ${token} ` }),
    );
    expect(result.success && result.data.placeSessionToken).toBe(token);
  });

  it("never fails over the session token: blank, missing or not text becomes undefined", () => {
    for (const placeSessionToken of ["", "   ", undefined, new File([], "x"), 42]) {
      const result = createSessionSchema(NOW).safeParse({ ...validSession(), placeSessionToken });
      expect(result.success).toBe(true);
      expect(result.success && result.data.placeSessionToken).toBeUndefined();
    }
  });

  it("treats a blank or missing room as none", () => {
    const blank = createSessionSchema(NOW).safeParse(validSession({ room: "  " }));
    expect(blank.success && blank.data.room).toBeNull();

    const withoutRoom: Record<string, string> = validSession();
    delete withoutRoom.room;
    const missing = createSessionSchema(NOW).safeParse(withoutRoom);
    expect(missing.success && missing.data.room).toBeNull();
  });

  it("accepts a time with a UTC offset, not only Z", () => {
    const result = createSessionSchema(NOW).safeParse(
      validSession({ startsAt: "2026-10-01T11:00:00-05:00", endsAt: "2026-10-01T13:00:00-05:00" }),
    );
    expect(result.success && result.data.startsAt).toEqual(new Date("2026-10-01T16:00:00Z"));
  });

  it("rejects a bare datetime-local value, which has no time zone", () => {
    const errors = fieldErrors(
      createSessionSchema(NOW).safeParse(validSession({ startsAt: "2026-10-01T16:00" })),
    );
    expect(errors.startsAt).toEqual(["Choose a start time."]);
  });

  describe("US-02b: impossible times are blocked with a field-level error", () => {
    it("rejects an end before the start, on endsAt", () => {
      const errors = fieldErrors(
        createSessionSchema(NOW).safeParse(validSession({ startsAt: iso(3 * HOUR), endsAt: iso(2 * HOUR) })),
      );
      expect(errors).toEqual({ endsAt: ["The end time must be after the start time."] });
    });

    it("rejects an end equal to the start", () => {
      const errors = fieldErrors(
        createSessionSchema(NOW).safeParse(validSession({ startsAt: iso(HOUR), endsAt: iso(HOUR) })),
      );
      expect(errors.endsAt).toEqual(["The end time must be after the start time."]);
    });

    it("rejects a start in the past, on startsAt", () => {
      const errors = fieldErrors(
        createSessionSchema(NOW).safeParse(validSession({ startsAt: iso(-HOUR), endsAt: iso(HOUR) })),
      );
      expect(errors).toEqual({ startsAt: ["The start time has already passed."] });
    });

    it(`allows a start up to ${START_GRACE_MINUTES} minutes ago, and no more`, () => {
      const schema = createSessionSchema(NOW);
      const grace = START_GRACE_MINUTES * MINUTE;
      expect(schema.safeParse(validSession({ startsAt: iso(-grace) })).success).toBe(true);
      expect(fieldErrors(schema.safeParse(validSession({ startsAt: iso(-grace - 1000) }))).startsAt).toEqual([
        "The start time has already passed.",
      ]);
    });

    it("reports a past start and an end before it together", () => {
      const errors = fieldErrors(
        createSessionSchema(NOW).safeParse(validSession({ startsAt: iso(-HOUR), endsAt: iso(-2 * HOUR) })),
      );
      expect(errors.startsAt).toEqual(["The start time has already passed."]);
      expect(errors.endsAt).toEqual(["The end time must be after the start time."]);
    });

    it("reports the end-before-start error alongside errors in other fields", () => {
      const errors = fieldErrors(
        createSessionSchema(NOW).safeParse(
          validSession({ topic: "", startsAt: iso(3 * HOUR), endsAt: iso(2 * HOUR) }),
        ),
      );
      expect(errors.topic).toBeDefined();
      expect(errors.endsAt).toEqual(["The end time must be after the start time."]);
    });

    it("reads the clock per call when no time is injected", () => {
      vi.useFakeTimers();
      vi.setSystemTime(NOW);
      const schema = createSessionSchema();
      expect(schema.safeParse(validSession({ startsAt: iso(-HOUR) })).success).toBe(false);
      expect(schema.safeParse(validSession()).success).toBe(true);
    });
  });

  describe("capacity (ADR 0008 rule 2: at least 2, the host counts)", () => {
    it("rejects fewer than two", () => {
      for (const capacity of ["1", "0", "-3"]) {
        expect(
          fieldErrors(createSessionSchema(NOW).safeParse(validSession({ capacity }))).capacity,
        ).toEqual([`At least ${MIN_CAPACITY} — you count as one.`]);
      }
    });

    it("accepts exactly two, and has no product maximum", () => {
      expect(createSessionSchema(NOW).safeParse(validSession({ capacity: "2" })).success).toBe(true);
      expect(createSessionSchema(NOW).safeParse(validSession({ capacity: "500" })).success).toBe(true);
    });

    it("rejects a blank, a non-number, and a fraction", () => {
      const message = (capacity: string) =>
        fieldErrors(createSessionSchema(NOW).safeParse(validSession({ capacity }))).capacity;
      expect(message("")).toEqual(["Enter how many people can come, including you."]);
      expect(message("lots")).toEqual(["Enter how many people can come, including you."]);
      expect(message("2.5")).toEqual(["Enter a whole number."]);
    });

    it("rejects a number too big for a Postgres integer", () => {
      expect(
        fieldErrors(createSessionSchema(NOW).safeParse(validSession({ capacity: "2147483648" }))).capacity,
      ).toHaveLength(1);
    });
  });

  it("reports every missing field on the first submit", () => {
    const errors = fieldErrors(createSessionSchema(NOW).safeParse({}));
    expect(Object.keys(errors).sort()).toEqual(
      [
        "capacity",
        "courseNumber",
        "departmentCode",
        "endsAt",
        "locationLabel",
        "placeId",
        "startsAt",
        "topic",
      ].sort(),
    );
  });
});

// ---------------------------------------------------------------------------

describe("invalidFormState", () => {
  it("returns field errors and the submitted values, without React's own entries", () => {
    const formData = new FormData();
    for (const [key, value] of Object.entries(validSession({ capacity: "1" }))) {
      formData.set(key, value);
    }
    formData.set("$ACTION_ID_abc123", "");

    const result = createSessionSchema(NOW).safeParse(Object.fromEntries(formData));
    expect(result.success).toBe(false);
    if (result.success) return;

    const state = invalidFormState(result.error, formData);
    expect(state.fieldErrors).toEqual({ capacity: [`At least ${MIN_CAPACITY} — you count as one.`] });
    expect(state.formError).toBeUndefined();
    expect(state.values).toEqual(validSession({ capacity: "1" }));
  });
});

describe("passwordSignInSchema (A6)", () => {
  it("normalises the address like signInSchema, and keeps the password exactly", () => {
    expect(passwordSignInSchema.parse({ email: " Jane@Vanderbilt.EDU ", password: " pw " })).toEqual({
      email: "jane@vanderbilt.edu",
      password: " pw ",
    });
  });

  it("asks for a password, and only checks that there is one", () => {
    const result = passwordSignInSchema.safeParse({ email: "jane@vanderbilt.edu", password: "" });
    expect(result.success).toBe(false);
    expect(z.flattenError(result.error!).fieldErrors.password).toEqual(["Enter your password."]);
    expect(passwordSignInSchema.safeParse({ email: "jane@vanderbilt.edu", password: "x" }).success).toBe(
      true,
    );
  });
});

describe("setPasswordSchema (A6)", () => {
  const errors = (values: Record<string, unknown>) => {
    const result = setPasswordSchema.safeParse(values);
    return result.success ? {} : z.flattenError(result.error).fieldErrors;
  };

  it(`accepts ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters, typed twice`, () => {
    const shortest = "a".repeat(PASSWORD_MIN_LENGTH);
    const longest = "a".repeat(PASSWORD_MAX_LENGTH);
    expect(setPasswordSchema.parse({ password: shortest, confirmPassword: shortest }).password).toBe(
      shortest,
    );
    expect(errors({ password: longest, confirmPassword: longest })).toEqual({});
  });

  it("refuses one character too few or too many", () => {
    const short = "a".repeat(PASSWORD_MIN_LENGTH - 1);
    const long = "a".repeat(PASSWORD_MAX_LENGTH + 1);
    expect(errors({ password: short, confirmPassword: short }).password).toEqual([
      `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    ]);
    expect(errors({ password: long, confirmPassword: long }).password).toEqual([
      `Keep it to ${PASSWORD_MAX_LENGTH} characters or fewer.`,
    ]);
  });

  it("refuses two passwords that differ, on the second field", () => {
    expect(errors({ password: "a long one", confirmPassword: "a long two" })).toEqual({
      confirmPassword: ["The two passwords don't match."],
    });
  });

  it("does not trim: spaces are part of a password", () => {
    expect(errors({ password: "  spaced  ", confirmPassword: "spaced" }).confirmPassword).toBeDefined();
  });
});


// ---------------------------------------------------------------------------
// editSessionSchema (S7, US-09) -- the create rules, plus one allowance.
// ---------------------------------------------------------------------------

describe("editSessionSchema", () => {
  const now = NOW;

  /** The same submission validSession() builds, with the times overridden. */
  const edit = (startsAt: string, endsAt: string) => validSession({ startsAt, endsAt });

  const future = iso(1 * HOUR);
  const laterStill = iso(3 * HOUR);
  const past = iso(-1 * HOUR);
  const longerAgo = iso(-2 * HOUR);

  it("accepts a start that has passed when the host did not move it", () => {
    // The session is already in progress; the host is fixing the topic.
    const result = editSessionSchema(new Date(past), now).safeParse(edit(past, laterStill));
    expect(result.success).toBe(true);
  });

  it("still refuses a start the host moved into the past", () => {
    const result = editSessionSchema(new Date(past), now).safeParse(edit(longerAgo, laterStill));

    expect(result.success).toBe(false);
    expect(fieldErrors(result)).toMatchObject({ startsAt: ["The start time has already passed."] });
  });

  it("compares the instant, not the string: a different offset for the same moment counts as unmoved", () => {
    // The stored start as PostgREST returns it (+00:00) and the same instant
    // written with a Central offset. The host did not move it.
    const sameMomentElsewhere = new Date(past).toISOString().replace("Z", "+00:00");
    const result = editSessionSchema(new Date(past), now).safeParse(
      edit(sameMomentElsewhere, laterStill),
    );
    expect(result.success).toBe(true);
  });

  it("keeps every other create rule", () => {
    const result = editSessionSchema(new Date(future), now).safeParse({
      ...edit(future, laterStill),
      topic: "   ",
      capacity: "1",
    });

    expect(result.success).toBe(false);
    expect(fieldErrors(result)).toMatchObject({
      topic: ["Say what you'll be studying."],
      capacity: ["At least 2 — you count as one."],
    });
  });

  it("still refuses an end at or before the start", () => {
    const result = editSessionSchema(new Date(future), now).safeParse(edit(future, future));

    expect(result.success).toBe(false);
    expect(fieldErrors(result)).toMatchObject({
      endsAt: ["The end time must be after the start time."],
    });
  });
});

// ---------------------------------------------------------------------------

describe("studyRequestSchema (US-16, R1)", () => {
  const ask = (overrides: Record<string, string> = {}) =>
    studyRequestSchema.safeParse({
      departmentCode: "cs",
      courseNumber: "3251",
      note: "Tue evening would suit me",
      ...overrides,
    });

  it("normalises the course the same way the create-session form does", () => {
    const result = ask({ departmentCode: " c.s. ", courseNumber: " 2100-w " });

    expect(result.success).toBe(true);
    // Both forms reach the same get_or_create_course, so a request that
    // normalised differently would ask for a course no session could satisfy.
    expect(result.data).toMatchObject({ departmentCode: "CS", courseNumber: "2100W" });
  });

  it("keeps the note it was given", () => {
    const result = ask({ note: "  Before the midterm  " });

    expect(result.success && result.data.note).toBe("Before the midterm");
  });

  it("treats a blank note as no note", () => {
    expect(ask({ note: "   " }).data?.note).toBeNull();
  });

  it("treats a missing note as no note", () => {
    const result = studyRequestSchema.safeParse({ departmentCode: "CS", courseNumber: "3251" });

    // Asking is the point; the note is a courtesy.
    expect(result.success).toBe(true);
    expect(result.data?.note).toBeNull();
  });

  it("accepts a note of exactly the limit", () => {
    expect(ask({ note: "x".repeat(STUDY_REQUEST_NOTE_MAX_LENGTH) }).success).toBe(true);
  });

  it("refuses a note over the limit", () => {
    expect(fieldErrors(ask({ note: "x".repeat(STUDY_REQUEST_NOTE_MAX_LENGTH + 1) })).note).toEqual([
      `Keep it to ${STUDY_REQUEST_NOTE_MAX_LENGTH} characters or fewer.`,
    ]);
  });

  it("asks for a department and a course number when they are missing", () => {
    const errors = fieldErrors(studyRequestSchema.safeParse({}));

    expect(errors.departmentCode).toEqual(["Choose a course from the list, or type one like CS 3251."]);
    expect(errors.courseNumber).toEqual(["Choose a course from the list, or type one like CS 3251."]);
  });

  it("refuses a course number that is not four digits", () => {
    expect(fieldErrors(ask({ courseNumber: "32" })).courseNumber).toEqual([
      "Enter a 4-digit course number, like 3251 or 2100W.",
    ]);
  });

  it("refuses a department code that is a pasted sentence", () => {
    expect(fieldErrors(ask({ departmentCode: "computer science and more" })).departmentCode).toEqual([
      `Department codes are at most ${DEPARTMENT_CODE_MAX_LENGTH} letters or digits.`,
    ]);
  });

  it("asks for nothing a request does not have", () => {
    // No time, place or capacity: a student who knew those would be hosting.
    expect(Object.keys(studyRequestSchema.shape).sort()).toEqual([
      "courseNumber",
      "departmentCode",
      "note",
    ]);
  });
});


describe("createSessionSchema: repeat weekly (US-20)", () => {
  it("defaults to a single session when the box is unchecked", () => {
    const result = createSessionSchema(NOW).safeParse(validSession());
    expect(result.success).toBe(true);
    expect(result.success && result.data.repeatWeekly).toBe(false);
    expect(result.success && result.data.weeks).toBeUndefined();
  });

  it("accepts a series of 2 to 8 weeks", () => {
    const result = createSessionSchema(NOW).safeParse(
      validSession({ repeatWeekly: "on", weeks: "3" }),
    );
    expect(result.success && result.data.repeatWeekly).toBe(true);
    expect(result.success && result.data.weeks).toBe(3);
  });

  it("demands a week count when repeating", () => {
    expect(
      fieldErrors(createSessionSchema(NOW).safeParse(validSession({ repeatWeekly: "on" }))).weeks,
    ).toEqual(["Choose 2 to 8 weeks."]);
  });

  it("refuses a series longer than 8 weeks", () => {
    expect(
      fieldErrors(
        createSessionSchema(NOW).safeParse(validSession({ repeatWeekly: "on", weeks: "9" })),
      ).weeks,
    ).toEqual(["Repeat for at most 8 weeks."]);
  });

  it("refuses a series shorter than 2 weeks", () => {
    expect(
      fieldErrors(
        createSessionSchema(NOW).safeParse(validSession({ repeatWeekly: "on", weeks: "1" })),
      ).weeks,
    ).toEqual(["Repeat for at least 2 weeks."]);
  });
});

describe("chatMessageSchema (US-05)", () => {
  const parse = (body: unknown) => chatMessageSchema.safeParse({ body });

  it("trims the message, keeping line breaks inside it", () => {
    expect(parse("  Room 204\nsecond floor \n").data).toEqual({ body: "Room 204\nsecond floor" });
  });

  it("refuses an empty, blank or missing message", () => {
    for (const body of ["", "   ", "\n\t", undefined]) {
      expect(parse(body).error?.issues[0].message).toBe("Write a message first.");
    }
  });

  it("allows exactly CHAT_MESSAGE_MAX_LENGTH characters, and no more", () => {
    expect(CHAT_MESSAGE_MAX_LENGTH).toBe(1000);
    expect(parse("x".repeat(1000)).success).toBe(true);
    expect(parse("x".repeat(1001)).error?.issues[0].message).toBe(
      "Keep messages to 1000 characters or fewer.",
    );
  });
});

describe("withCourseText (#115: one course box)", () => {
  it.each([
    ["CS 3251", "CS", "3251"],
    ["cs3251w", "CS", "3251W"],
    ["CS 3251 · Intermediate Software Design", "CS", "3251"],
    ["  c.s.-3251  ", "CS", "3251"],
  ])("splits %j into a department and a number", (course, departmentCode, courseNumber) => {
    expect(withCourseText({ course, topic: "t" })).toEqual({ topic: "t", departmentCode, courseNumber });
  });

  it("keeps a malformed number, so the student hears about the number", () => {
    const input = withCourseText({ course: "CS 32" });
    expect(input).toEqual({ departmentCode: "CS", courseNumber: "32" });
    const errors = fieldErrors(studyRequestSchema.safeParse(input));
    expect(errors.courseNumber?.[0]).toMatch(/4-digit course number/);
  });

  it.each(["", "   ", "software design", "3251"])(
    "asks for a course when %j has no department or no number",
    (course) => {
      const errors = fieldErrors(studyRequestSchema.safeParse(withCourseText({ course })));
      expect(errors.departmentCode).toEqual([
        "Choose a course from the list, or type one like CS 3251.",
      ]);
    },
  );

  it("leaves input without a course box alone", () => {
    const input = { departmentCode: "CS", courseNumber: "3251" };
    expect(withCourseText(input)).toBe(input);
  });
});
