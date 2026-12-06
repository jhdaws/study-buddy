"use client";

/**
 * The course box (US-02, #115): one searchable field for which course,
 * across the whole Vanderbilt catalogue. Used by the create and edit session
 * forms, the study-request form, the course filter on /sessions and the
 * academic profile. Replaces the department select, "Add a department" and
 * the course-number typeahead (W5's CourseNumberInput).
 *
 * It submits ONE plain text field (`name`, default `course`) holding what is
 * shown: `CS 3251`, or a picked `CS 3251 · Intermediate Software Design`.
 * The server reads it with parseCourseText() (src/lib/session-course.ts),
 * which ignores everything from the `·` on. That is the whole no-JavaScript
 * fallback: without JS this is an ordinary text box, and typing `CS 3251`
 * works the same.
 *
 * Suggestions are a help, not a closed list: a course missing from the
 * catalogue (special topics, graduate sections) can be typed as a code and
 * number. The DEPARTMENT list is closed, and the database enforces it
 * (get_or_create_course refuses an unknown one) -- this box only explains it.
 *
 * Lookups go through fetchCourseSuggestions() (GET /api/courses). Each
 * keystroke cancels the previous request, in the debounce window and on the
 * wire, so a slow answer for `c` can never overwrite the answer for `cs 32`.
 *
 * Accessibility: the WAI-ARIA combobox pattern with a listbox popup. Focus
 * stays in the input (options are picked with aria-activedescendant, the
 * arrow keys and Enter, or a tap), options are at least 44px tall, and a
 * polite live region says how many suggestions there are.
 *
 * The value is controlled, so React's reset after an action does not clear
 * it (docs/contracts.md).
 */

import { useEffect, useId, useRef, useState } from "react";

import { fetchCourseSuggestions } from "@/lib/course-search";
import { formatSessionCount } from "@/lib/format";
import { formatCourseText, parseCourseText } from "@/lib/session-course";
import type { CourseSuggestion } from "@/lib/sessions";

/** Wait this long after the last keystroke before asking the server. */
export const SUGGESTION_DEBOUNCE_MS = 200;

type Lookup = {
  query: string;
  status: "loading" | "done" | "error";
  suggestions: CourseSuggestion[];
};

export type CourseBoxProps = {
  id: string;
  /** The submitted field's name. */
  name?: string;
  /** Read once, on mount. */
  defaultValue?: string;
  placeholder?: string;
  className?: string;
  /** Called with the box's text whenever it changes (typing or a pick). */
  onValueChange?: (value: string) => void;
  /**
   * Called when a suggestion is picked, after the value is set. The profile
   * uses it to add the course to its list straight away.
   */
  onPick?: (course: CourseSuggestion) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export default function CourseBox({
  id,
  name = "course",
  defaultValue = "",
  placeholder = "Search, e.g. CS 3251 or Software Design",
  className,
  onValueChange,
  onPick,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: CourseBoxProps) {
  const [value, setValue] = useState(defaultValue);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<AbortController | null>(null);
  const listId = useId();

  // Nothing may land after unmount (the form redirects away on success).
  useEffect(
    () => () => {
      clearTimeout(debounce.current);
      inFlight.current?.abort();
    },
    [],
  );

  function update(next: string) {
    setValue(next);
    onValueChange?.(next);
  }

  function lookUp(rawQuery: string) {
    clearTimeout(debounce.current);
    inFlight.current?.abort();
    inFlight.current = null;
    setActive(-1);

    // A picked value searches for its code, not its title too.
    const query = rawQuery.split("·")[0].trim();
    if (!query) {
      setLookup(null);
      return;
    }

    const controller = new AbortController();
    inFlight.current = controller;
    // Keep showing the previous suggestions while the new ones load, so the
    // list does not flicker on every keystroke.
    setLookup((previous) => ({
      query,
      status: "loading",
      suggestions: previous?.suggestions ?? [],
    }));

    debounce.current = setTimeout(() => {
      fetchCourseSuggestions(query, { signal: controller.signal })
        .then((suggestions) => {
          if (controller.signal.aborted) return;
          setLookup({ query, status: "done", suggestions });
        })
        .catch(() => {
          // Aborted: a newer lookup replaced this one. Anything else: the
          // box still works without suggestions.
          if (controller.signal.aborted) return;
          setLookup({ query, status: "error", suggestions: [] });
        });
    }, SUGGESTION_DEBOUNCE_MS);
  }

  const suggestions = lookup?.suggestions ?? [];
  const expanded = open && suggestions.length > 0;
  const activeIndex = expanded && active < suggestions.length ? active : -1;
  const optionId = (index: number) => `${listId}-option-${index}`;

  // Typed a code the catalogue does not have: say what will happen.
  const typed = parseCourseText(value);
  const noMatch =
    open &&
    lookup?.status === "done" &&
    lookup.query !== "" &&
    !suggestions.some(
      (s) => s.departmentCode === typed?.departmentCode && s.number === typed?.number,
    );

  function choose(index: number) {
    const suggestion = suggestions[index];
    if (!suggestion) return;
    update(formatCourseText(suggestion));
    setOpen(false);
    setActive(-1);
    onPick?.(suggestion);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case "ArrowDown":
        if (suggestions.length === 0) return;
        event.preventDefault();
        setOpen(true);
        setActive(activeIndex < 0 ? 0 : (activeIndex + 1) % suggestions.length);
        break;
      case "ArrowUp":
        if (suggestions.length === 0) return;
        event.preventDefault();
        setOpen(true);
        setActive(activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1);
        break;
      case "Enter":
        // Only intercept Enter when it picks a suggestion; otherwise it
        // submits the form as usual.
        if (activeIndex >= 0) {
          event.preventDefault();
          choose(activeIndex);
        }
        break;
      case "Escape":
        if (expanded) {
          event.preventDefault();
          setOpen(false);
          setActive(-1);
        }
        break;
    }
  }

  let status = "";
  if (expanded) {
    status = suggestions.length === 1 ? "1 course found." : `${suggestions.length} courses found.`;
  } else if (open && lookup?.status === "done" && lookup.query !== "") {
    status = "No courses found.";
  }

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          update(event.target.value);
          setOpen(true);
          lookUp(event.target.value);
        }}
        onFocus={() => {
          setOpen(true);
          lookUp(value);
        }}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        className={className}
      />

      <ul
        id={listId}
        role="listbox"
        aria-label="Courses"
        hidden={!expanded}
        // Keep focus in the input when an option is pressed, so the tap
        // registers as a click before blur closes the list.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-xl border border-line bg-surface p-1 text-ink shadow-lg"
      >
        {suggestions.map((suggestion, index) => (
          <li
            key={suggestion.id}
            id={optionId(index)}
            role="option"
            aria-selected={activeIndex === index}
            onClick={() => choose(index)}
            className={optionClass(activeIndex === index)}
          >
            <span>
              <span className="font-semibold">
                {suggestion.departmentCode} {suggestion.number}
              </span>
              {suggestion.title && <span className="text-ink-2"> · {suggestion.title}</span>}
            </span>
            {suggestion.sessionCount > 0 && (
              <span className="shrink-0 text-sm text-ink-2">
                {formatSessionCount(suggestion.sessionCount)}
              </span>
            )}
          </li>
        ))}
      </ul>

      <p aria-live="polite" className="sr-only">
        {status}
      </p>
      {noMatch && typed && (
        <p className="mt-1 text-sm text-ink-2">
          {typed.departmentCode} {typed.number} isn&apos;t in the catalogue. If it&apos;s a real
          course, it will be added without a title.
        </p>
      )}
      {open && lookup?.status === "error" && (
        <p className="mt-1 text-sm text-ink-2">
          Course search isn&apos;t available right now. You can still type a course, like CS 3251.
        </p>
      )}
    </div>
  );
}

function optionClass(active: boolean): string {
  return (
    "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[15px] " +
    (active ? "bg-paper" : "hover:bg-paper")
  );
}
