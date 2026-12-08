"use client";

/**
 * "Students are waiting" on /sessions (US-16, R1).
 *
 * The cold-start half of the session list: a student whose course has no
 * session can say so, and a would-be host can see there is an audience before
 * giving up an evening. Two halves, both here because they are two views of
 * one idea:
 *
 *   - the open requests, most-wanted course first, each with a "Host one"
 *     link that PREFILLS the create-session form with that course
 *     (/sessions/new?department=CS&course=3251). Turning "someone wants
 *     this" into a hosted session is the point; making them retype the
 *     course would be the place it leaks.
 *   - a short form to add your own, hidden behind a button until wanted so
 *     it never competes with the session list itself.
 *
 * A Client Component for the disclosure and the two form states. The counts
 * come from listStudyRequests() via the page, already grouped by course.
 *
 * Withdrawing is per row, so each row owns its own useActionState -- one
 * shared state would show a failure under every request at once.
 *
 * The form replaces the "Request a session" button and the button comes back
 * when it closes, so focus is moved by hand (BUG-34): into the course box on
 * open, back to the button on Cancel or after posting. Without that, focus
 * fell to the page body each time.
 */

import Link from "next/link";
import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";

import { requestSession, withdrawRequest } from "@/app/sessions/actions";
import CourseBox from "@/components/CourseBox";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  FIELD,
  FIELD_ERROR,
  FORM_ERROR,
  HINT,
  INPUT,
  LABEL,
  PANEL,
  SECTION_TITLE,
} from "@/components/ui/styles";
import { STUDY_REQUEST_DAYS, STUDY_REQUEST_NOTE_MAX_LENGTH } from "@/lib/limits";
import { hostSessionHref } from "@/lib/session-course";
import type { StudyRequestGroup } from "@/lib/study-requests";

export type StudyRequestsProps = {
  requests: StudyRequestGroup[];
};

/** `CS 3251`, the way a student says it. */
function courseName(course: StudyRequestGroup["course"]): string {
  return `${course.departmentCode} ${course.number}`;
}

export default function StudyRequests({ requests }: StudyRequestsProps) {
  const [asking, setAsking] = useState(false);
  const headingId = useId();
  const askButton = useRef<HTMLButtonElement>(null);
  // Set only when the form closes, so the first render never takes focus.
  const returnFocus = useRef(false);

  useEffect(() => {
    if (asking || !returnFocus.current) return;
    returnFocus.current = false;
    askButton.current?.focus();
  }, [asking]);

  const closeForm = useCallback(() => {
    returnFocus.current = true;
    setAsking(false);
  }, []);

  return (
    <section aria-labelledby={headingId} className={`${PANEL} mt-8 px-5 py-6`}>
      <h2 id={headingId} className={SECTION_TITLE}>
        Students waiting for a session
      </h2>
      <p className={`${HINT} mt-1`}>
        No session for your course? Say so here — classmates see it, and asks
        expire after {STUDY_REQUEST_DAYS} days.
      </p>

      {requests.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3">
          {requests.map((group) => (
            <li key={group.courseId}>
              <RequestRow group={group} />
            </li>
          ))}
        </ul>
      )}

      {asking ? (
        <AskForm onDone={closeForm} />
      ) : (
        <button
          ref={askButton}
          type="button"
          onClick={() => setAsking(true)}
          className={`${BUTTON_SECONDARY} mt-4`}
        >
          Request a session
        </button>
      )}
    </section>
  );
}

function RequestRow({ group }: { group: StudyRequestGroup }) {
  const { course, count } = group;

  return (
    <div className="rounded-xl border border-line px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-[15px] font-semibold text-ink">
          {/* "1 student wants CS 3251", "3 students want CS 3251". */}
          {count === 1 ? "1 student wants" : `${count} students want`}{" "}
          {courseName(course)}
          {course.title && <span className="font-normal text-ink-2"> · {course.title}</span>}
        </p>
        <Link
          href={hostSessionHref(course)}
          className="min-h-11 text-sm font-semibold text-signal hover:underline"
        >
          Host one
        </Link>
      </div>

      {group.notes.length > 0 && (
        <ul className="mt-1.5 flex flex-col gap-1">
          {group.notes.map((note, index) => (
            // No stable id: notes are the group's own strings, in order, and
            // the list is replaced wholesale on every revalidate.
            <li key={index} className="text-sm text-ink-2">
              “{note}”
            </li>
          ))}
        </ul>
      )}

      {group.viewerAsked && group.viewerRequestId && (
        <WithdrawButton requestId={group.viewerRequestId} course={courseName(course)} />
      )}
    </div>
  );
}

function WithdrawButton({ requestId, course }: { requestId: string; course: string }) {
  const [state, formAction, pending] = useActionState(
    withdrawRequest.bind(null, requestId),
    {},
  );

  return (
    <form action={formAction} className="mt-2">
      <p className="text-sm text-ink-2">
        You asked for this one.{" "}
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 font-semibold text-signal hover:underline disabled:opacity-60"
        >
          {pending ? "Withdrawing…" : "Withdraw"}
        </button>
      </p>
      {state.error && (
        <p role="alert" className={FIELD_ERROR}>
          {`${course}: ${state.error}`}
        </p>
      )}
    </form>
  );
}

function AskForm({
  onDone,
}: {
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(requestSession, {});
  const fieldId = useId();
  const courseId = `${fieldId}-course`;
  const noteId = `${fieldId}-note`;

  // Close on success: a successful ask returns `{}`, same as the starting
  // state, so "empty" alone is not enough. Track that a submit was in flight
  // and close once it finishes with no errors -- that is the only empty state
  // that means "posted". Leaving the form open would also leave the course
  // typeahead's suggestions in the DOM, which collide with the new request
  // row in the e2e journey.
  const wasPending = useRef(false);
  // Opening the form replaced the button that had focus (BUG-34).
  useEffect(() => {
    document.getElementById(courseId)?.focus();
  }, [courseId]);
  useEffect(() => {
    if (wasPending.current && !pending && !state.formError && !state.fieldErrors) {
      onDone();
    }
    wasPending.current = pending;
  }, [pending, state.formError, state.fieldErrors, onDone]);

  const errorFor = (field: "departmentCode" | "courseNumber" | "note") =>
    state.fieldErrors?.[field]?.[0];
  // The course box carries both halves of the course (#115).
  const courseError = errorFor("departmentCode") ?? errorFor("courseNumber");

  return (
    <form action={formAction} className="mt-4 flex flex-col gap-4 border-t border-line pt-4">
      {state.formError && (
        <p role="alert" className={FORM_ERROR}>
          {state.formError}
        </p>
      )}

      <div className={FIELD}>
        <label htmlFor={courseId} className={LABEL}>
          Course
        </label>
        <CourseBox
          id={courseId}
          defaultValue={state.values?.course}
          aria-invalid={Boolean(courseError)}
          aria-describedby={courseError ? `${courseId}-error` : undefined}
          className={INPUT}
        />
        {courseError && (
          <p id={`${courseId}-error`} role="alert" className={FIELD_ERROR}>
            {courseError}
          </p>
        )}
      </div>

      <div className={FIELD}>
        <label htmlFor={noteId} className={LABEL}>
          Note <span className="font-normal text-ink-2">(optional)</span>
        </label>
        <textarea
          id={noteId}
          name="note"
          rows={2}
          maxLength={STUDY_REQUEST_NOTE_MAX_LENGTH}
          defaultValue={state.values?.note}
          placeholder="Tue or Wed evening would suit me"
          aria-invalid={Boolean(errorFor("note"))}
          aria-describedby={errorFor("note") ? `${noteId}-error` : undefined}
          className={INPUT}
        />
        {errorFor("note") && (
          <p id={`${noteId}-error`} role="alert" className={FIELD_ERROR}>
            {errorFor("note")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={pending} className={BUTTON_PRIMARY}>
          {pending ? "Asking…" : "Post request"}
        </button>
        <button type="button" onClick={onDone} className={BUTTON_SECONDARY}>
          Cancel
        </button>
      </div>
    </form>
  );
}
