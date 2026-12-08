import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSession, type CreateSessionState } from "@/app/sessions/actions";
import { fetchCourseSuggestions } from "@/lib/course-search";
import { AUTOCOMPLETE_URL } from "@/lib/place-search";
import type { CourseSuggestion } from "@/lib/sessions";
import { formValues } from "@/lib/validation";

import CreateSessionForm from "./CreateSessionForm";

// The real action is a "use server" module that imports server-only code;
// the real typeahead helper calls fetch(). Both are replaced so the form can
// be driven in jsdom.
vi.mock("@/app/sessions/actions", () => ({ createSession: vi.fn() }));
vi.mock("@/lib/course-search", () => ({ fetchCourseSuggestions: vi.fn() }));
// The Google picker's map loads the Maps JavaScript API; jsdom has no use for it.
vi.mock("@/components/LocationMap", () => ({ default: () => null }));

const createSessionMock = vi.mocked(createSession);
const fetchSuggestionsMock = vi.mocked(fetchCourseSuggestions);

beforeEach(() => {
  // The form reads and shows campus (Nashville) time whatever the device's
  // zone is. Run in a far-away zone so a regression to device time fails.
  vi.stubEnv("TZ", "Asia/Tokyo");
  // The fixture <select> picker unless a test turns the Google one on.
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", "");
  fetchSuggestionsMock.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function form(): HTMLFormElement {
  return document.querySelector("form")!;
}

function submitted(): FormData {
  return new FormData(form());
}

function field(label: RegExp | string): HTMLInputElement {
  return screen.getByLabelText(label) as HTMLInputElement;
}

function change(element: HTMLElement, value: string) {
  fireEvent.change(element, { target: { value } });
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /create session/i }));
  });
}

/** The field's input is invalid and points at an alert carrying `message`. */
function expectFieldError(input: HTMLElement, message: string) {
  expect(input.getAttribute("aria-invalid")).toBe("true");
  const describedBy = (input.getAttribute("aria-describedby") ?? "").split(" ");
  const alert = describedBy
    .map((id) => document.getElementById(id))
    .find((element) => element?.getAttribute("role") === "alert");
  expect(alert?.textContent).toBe(message);
}

const COURSE_LABEL = "Course";

describe("<CreateSessionForm> errors and values", () => {
  it("renders each field error beside its input, linked for assistive technology", () => {
    const state: CreateSessionState = {
      fieldErrors: {
        departmentCode: ["Choose a course from the list, or type one like CS 3251."],
        courseNumber: ["Choose a course from the list, or type one like CS 3251."],
        topic: ["Say what you'll be studying."],
        placeId: ["Choose a location."],
        locationLabel: ["Give the location a name."],
        room: ["Keep the room to 50 characters or fewer."],
        startsAt: ["The start time has already passed."],
        endsAt: ["The end time must be after the start time."],
        capacity: ["At least 2 — you count as one."],
      },
      formError: "Something went wrong saving the session.",
      values: {},
    };
    render(<CreateSessionForm initialState={state} />);

    // One box for both halves of the course (#115).
    expectFieldError(field(COURSE_LABEL), "Choose a course from the list, or type one like CS 3251.");
    expectFieldError(field("What are you studying?"), "Say what you'll be studying.");
    expectFieldError(field("Place"), "Choose a location.");
    expectFieldError(field("Location name"), "Give the location a name.");
    expectFieldError(field(/^Room/), "Keep the room to 50 characters or fewer.");
    expectFieldError(field("Starts"), "The start time has already passed.");
    expectFieldError(field("Ends"), "The end time must be after the start time.");
    expectFieldError(field("How many people, including you?"), "At least 2 — you count as one.");

    const alerts = screen.getAllByRole("alert").map((alert) => alert.textContent);
    expect(alerts).toContain("Something went wrong saving the session.");
    // Eight boxes are marked: the course box carries both halves (BUG-38).
    expect(alerts).toContain("Check the 8 fields marked above.");
  });

  it("counts the course box once when both halves of the course are wrong (BUG-38)", () => {
    const message = "Choose a course from the list, or type one like CS 3251.";
    render(
      <CreateSessionForm
        initialState={{ fieldErrors: { departmentCode: [message], courseNumber: [message] }, values: {} }}
      />,
    );

    const alerts = screen.getAllByRole("alert").map((alert) => alert.textContent);
    expect(alerts).toContain("Check the field marked above.");
  });

  it("keeps hints linked and marks nothing invalid when there are no errors", () => {
    render(<CreateSessionForm />);

    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    const course = field(COURSE_LABEL);
    expect(course.getAttribute("aria-invalid")).toBeNull();
    expect(document.getElementById(course.getAttribute("aria-describedby")!)?.textContent).toMatch(
      /Search by code or name/,
    );
  });

  it("restores submitted values from the state", () => {
    const state: CreateSessionState = {
      fieldErrors: { topic: ["Say what you'll be studying."] },
      values: {
        course: "MATH 2410 · Methods of Linear Algebra",
        topic: "",
        room: "Group study room 3",
        placeId: "ChIJ-FAKE-central-library",
        locationLabel: "Library, 3rd floor",
        startsAt: "2026-10-01T19:30:00.000Z",
        endsAt: "2026-10-01T21:00:00.000Z",
        capacity: "3",
      },
    };
    render(<CreateSessionForm initialState={state} />);

    expect(field(COURSE_LABEL).value).toBe("MATH 2410 · Methods of Linear Algebra");
    expect(field(/^Room/).value).toBe("Group study room 3");
    expect(field("Place").value).toBe("ChIJ-FAKE-central-library");
    expect(field("Location name").value).toBe("Library, 3rd floor");
    expect(field("Starts").value).toBe("2026-10-01T14:30"); // campus/browser time
    expect(field("Ends").value).toBe("2026-10-01T16:00");
    expect(field("How many people, including you?").value).toBe("3");

    const data = submitted();
    expect(data.get("course")).toBe("MATH 2410 · Methods of Linear Algebra");
    expect(data.get("placeId")).toBe("ChIJ-FAKE-central-library");
    expect(data.get("startsAt")).toBe("2026-10-01T19:30:00.000Z");
    expect(data.get("endsAt")).toBe("2026-10-01T21:00:00.000Z");
  });

  it("keeps everything the host entered across failed submits, the course box included", async () => {
    // The action refuses every time, the way createSession does on a
    // validation error: field errors plus the submitted values.
    createSessionMock.mockImplementation(async (_prev, formData) => ({
      fieldErrors: { topic: ["Say what you'll be studying."] },
      values: formValues(formData),
    }));
    render(<CreateSessionForm />);

    change(field(COURSE_LABEL), "CS 3251");
    change(field("Place"), "ChIJ-FAKE-central-library");
    change(field(/^Room/), "Room 204");
    change(field("Starts"), "2026-10-01T14:30");
    change(field("Ends"), "2026-10-01T16:30");
    change(field("How many people, including you?"), "4");

    const expected = {
      course: "CS 3251",
      topic: "",
      room: "Room 204",
      placeId: "ChIJ-FAKE-central-library",
      locationLabel: "Central Library",
      startsAt: "2026-10-01T19:30:00.000Z",
      endsAt: "2026-10-01T21:30:00.000Z",
      capacity: "4",
    };

    // Twice: after the first failure the form has been reset once already,
    // and the second must not undo what the first restored.
    for (let attempt = 1; attempt <= 2; attempt++) {
      await submit();

      expect(createSessionMock).toHaveBeenCalledTimes(attempt);
      expectFieldError(field("What are you studying?"), "Say what you'll be studying.");
      expect(Object.fromEntries(submitted())).toEqual(expected);
      expect(field("Starts").value).toBe("2026-10-01T14:30");
    }
  });

  it("disables the button while the action runs", async () => {
    let finish: (state: CreateSessionState) => void = () => {};
    createSessionMock.mockImplementation(
      () => new Promise<CreateSessionState>((resolve) => (finish = resolve)),
    );
    render(<CreateSessionForm />);

    await submit();
    const button = screen.getByRole("button", { name: "Creating session…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);

    await act(async () => finish({}));
    expect((screen.getByRole("button", { name: "Create session" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });
});

describe("<CreateSessionForm> fields", () => {
  it("has no department picker and no way to add a department (#115)", () => {
    render(<CreateSessionForm />);
    expect(screen.queryByLabelText("Department")).toBeNull();
    expect(screen.queryByText(/add a department/i)).toBeNull();
    // One field carries the course; the action splits it (withCourseText).
    expect(submitted().has("departmentCode")).toBe(false);
    expect(submitted().has("courseNumber")).toBe(false);
    expect(submitted().get("course")).toBe("");
  });

  it("prefills the course box from a department and number (edit page, a study request's link)", () => {
    render(<CreateSessionForm initialState={{ values: { departmentCode: "CS", courseNumber: "3251" } }} />);
    expect(field(COURSE_LABEL).value).toBe("CS 3251");
  });

  it("prefills the location name from the picker, but never over the host's own", () => {
    render(<CreateSessionForm />);
    const label = field("Location name");

    change(field("Place"), "ChIJ-FAKE-featheringill-hall");
    expect(label.value).toBe("Featheringill Hall");

    change(label, "Featheringill, 2nd floor");
    change(field("Place"), "ChIJ-FAKE-central-library");
    expect(label.value).toBe("Featheringill, 2nd floor");

    // Emptying it hands it back to the picker.
    change(label, "");
    change(field("Place"), "ChIJ-FAKE-central-library");
    change(field("Place"), "ChIJ-FAKE-hillsboro-village-cafe");
    expect(label.value).toBe("Hillsboro Village café");
  });

  it("submits the times as ISO instants, never the raw local values", () => {
    render(<CreateSessionForm />);

    change(field("Starts"), "2026-12-01T09:00");
    change(field("Ends"), "2026-12-01T11:00");

    const data = submitted();
    // December: standard time, UTC-6.
    expect(data.get("startsAt")).toBe("2026-12-01T15:00:00.000Z");
    expect(data.get("endsAt")).toBe("2026-12-01T17:00:00.000Z");
    expect([...data.values()]).not.toContain("2026-12-01T09:00");
  });
});

describe("<CreateSessionForm> course box (#115)", () => {
  const suggestions: CourseSuggestion[] = [
    { id: "c1", departmentCode: "CS", number: "3251", title: "Intermediate Software Design", sessionCount: 2 },
    { id: "c2", departmentCode: "CS", number: "2201", title: "Program Design and Data Structures", sessionCount: 0 },
  ];

  it("searches the whole catalogue and shows code, title and how often each was used", async () => {
    fetchSuggestionsMock.mockResolvedValue(suggestions);
    render(<CreateSessionForm />);

    change(field(COURSE_LABEL), "cs 3");

    const option = await screen.findByRole("option", { name: /CS 3251/ });
    expect(option.textContent).toMatch(/Intermediate Software Design/);
    expect(option.textContent).toMatch(/2 sessions/);
    expect(screen.getByRole("option", { name: /CS 2201/ }).textContent).not.toMatch(/session/);
    expect(fetchSuggestionsMock).toHaveBeenLastCalledWith("cs 3", expect.anything());
    expect(screen.getByText("2 courses found.")).toBeTruthy();

    fireEvent.click(option);
    expect(field(COURSE_LABEL).value).toBe("CS 3251 · Intermediate Software Design");
    expect(submitted().get("course")).toBe("CS 3251 · Intermediate Software Design");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("picks a suggestion with the arrow keys and Enter", async () => {
    fetchSuggestionsMock.mockResolvedValue(suggestions);
    render(<CreateSessionForm />);
    const input = field(COURSE_LABEL);
    change(input, "program");
    await screen.findByRole("listbox");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe(
      screen.getByRole("option", { name: /CS 2201/ }).id,
    );
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input.value).toBe("CS 2201 · Program Design and Data Structures");
  });

  it("explains a typed course the catalogue does not have, and keeps it", async () => {
    render(<CreateSessionForm />);
    act(() => field(COURSE_LABEL).focus());
    change(field(COURSE_LABEL), "CS 8395");

    expect(
      await screen.findByText(/CS 8395 isn.t in the catalogue. If it.s a real course, it will be added without a title./),
    ).toBeTruthy();
    expect(screen.getByText("No courses found.")).toBeTruthy();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(submitted().get("course")).toBe("CS 8395");
  });

  it("does not look anything up for an empty box", async () => {
    render(<CreateSessionForm />);
    act(() => field(COURSE_LABEL).focus());
    change(field(COURSE_LABEL), "   ");

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(fetchSuggestionsMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("cancels the previous lookup when the host keeps typing", async () => {
    // Never answers, so the first request is still in flight.
    fetchSuggestionsMock.mockImplementation(() => new Promise(() => {}));
    render(<CreateSessionForm />);
    const input = field(COURSE_LABEL);

    change(input, "cs");
    await waitFor(() => expect(fetchSuggestionsMock).toHaveBeenCalledTimes(1));
    const firstSignal = fetchSuggestionsMock.mock.calls[0][1]?.signal;
    expect(firstSignal?.aborted).toBe(false);

    change(input, "cs 32");
    expect(firstSignal?.aborted).toBe(true);
    await waitFor(() => expect(fetchSuggestionsMock).toHaveBeenCalledTimes(2));
    expect(fetchSuggestionsMock.mock.calls[1][0]).toBe("cs 32");
  });

  it("debounces: quick keystrokes send one request", async () => {
    render(<CreateSessionForm />);
    const input = field(COURSE_LABEL);

    change(input, "c");
    change(input, "cs");
    change(input, "cs 3");
    await waitFor(() => expect(fetchSuggestionsMock).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(fetchSuggestionsMock).toHaveBeenCalledTimes(1);
    expect(fetchSuggestionsMock).toHaveBeenCalledWith("cs 3", expect.anything());
  });

  it("stays usable when search fails to load", async () => {
    fetchSuggestionsMock.mockRejectedValue(new Error("Course search failed with HTTP 500"));
    render(<CreateSessionForm />);
    act(() => field(COURSE_LABEL).focus());
    change(field(COURSE_LABEL), "CS 3251");

    expect(await screen.findByText(/Course search isn.t available right now/)).toBeTruthy();
    expect(submitted().get("course")).toBe("CS 3251");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("is a 44px, text-base combobox that a screen reader can follow", async () => {
    fetchSuggestionsMock.mockResolvedValue(suggestions);
    render(<CreateSessionForm />);
    const input = field(COURSE_LABEL);
    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.className).toMatch(/text-base/);
    expect(input.getAttribute("aria-expanded")).toBe("false");

    change(input, "cs");
    const listbox = await screen.findByRole("listbox");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(input.getAttribute("aria-controls")).toBe(listbox.id);
    for (const option of within(listbox).getAllByRole("option")) {
      expect(option.className).toMatch(/min-h-11/);
    }
  });
});

describe("<CreateSessionForm> capacity stepper and preview", () => {
  it("steps capacity up from the minimum and never below it", () => {
    render(<CreateSessionForm />);
    const capacity = field("How many people, including you?");
    expect(capacity.value).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "One more person" }));
    expect(capacity.value).toBe("2");
    fireEvent.click(screen.getByRole("button", { name: "One more person" }));
    expect(capacity.value).toBe("3");
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "One fewer person" }));
    expect(capacity.value).toBe("2");
    // The stepper adds nothing to what is submitted.
    expect(submitted().get("capacity")).toBe("2");
  });

  it("previews the card classmates will see as the host fills the form", () => {
    const { container } = render(<CreateSessionForm />);
    const preview = () => container.querySelector("figure")!;
    expect(preview().getAttribute("aria-hidden")).toBe("true");
    expect(preview().textContent).toContain("What you're studying");

    change(field(COURSE_LABEL), "CS 3251");
    fireEvent.input(field(COURSE_LABEL));
    change(field("What are you studying?"), "Design patterns review");
    fireEvent.input(field("What are you studying?"));
    fireEvent.click(screen.getByRole("button", { name: "One more person" }));
    fireEvent.click(screen.getByRole("button", { name: "One more person" }));

    expect(preview().textContent).toContain("Design patterns review");
    expect(preview().textContent).toContain("CS 3251");
    expect(preview().textContent).toContain("2 seats left");
    expect(preview().textContent).toContain("Hosted by you");
  });
});

describe("<CreateSessionForm> with the Google picker (M2)", () => {
  const FEATHERINGILL_ID = "ChIJQVdfNb1mZIgRoCFoSaNt4Do";
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", "test-browser-key");
    vi.stubGlobal("fetch", fetchMock);
    // Google, faked: one Autocomplete answer, and a pin for Place Details.
    fetchMock.mockImplementation(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () =>
        url === AUTOCOMPLETE_URL
          ? {
              suggestions: [
                {
                  placePrediction: {
                    placeId: FEATHERINGILL_ID,
                    text: { text: "Featheringill Hall, 24th Avenue South" },
                    structuredFormat: {
                      mainText: { text: "Featheringill Hall" },
                      secondaryText: { text: "24th Avenue South" },
                    },
                  },
                },
              ],
            }
          : { location: { latitude: 36.1445, longitude: -86.8037 } },
    }));
  });

  it("prefills the label, and the pick survives the re-renders later typing causes (BUG-15)", async () => {
    createSessionMock.mockResolvedValue({});
    render(<CreateSessionForm />);

    const place = field("Place");
    fireEvent.focus(place);
    fireEvent.input(place, { target: { value: "Feath" } });
    fireEvent.click(await screen.findByRole("option", { name: /Featheringill Hall/ }));
    expect(field("Location name").value).toBe("Featheringill Hall");
    const token = submitted().get("placeSessionToken");
    expect(token).toMatch(/^[0-9a-f-]{36}$/);

    // Real typing fires `input`, which refreshes the preview and re-renders
    // the whole form -- the event that undid BUG-15's department picks.
    fireEvent.input(field("What are you studying?"), { target: { value: "Exam 2" } });
    fireEvent.input(field(/^Room/), { target: { value: "Room 100" } });

    expect(field("Place").value).toBe("Featheringill Hall");
    // Only the search box answers to "Place", even loosely matched the way
    // Playwright's getByLabel() does -- not the list, not the clear button.
    expect(screen.getAllByLabelText(/place/i)).toEqual([field("Place")]);
    await submit();
    const sent = createSessionMock.mock.calls[0][1] as FormData;
    expect(sent.get("placeId")).toBe(FEATHERINGILL_ID);
    expect(sent.get("placeSessionToken")).toBe(token);
    expect(sent.get("locationLabel")).toBe("Featheringill Hall");
  });
});
