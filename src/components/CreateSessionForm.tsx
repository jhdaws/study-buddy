"use client";

/**
 * The create-session form (US-02). Built by W5 (#12) against the W4
 * contracts in docs/contracts.md.
 *
 * `useActionState(createSession, ...)` with createSession from
 * src/app/sessions/actions.ts (a stub until S3 #20). On success it redirects
 * to /sessions; otherwise it returns a CreateSessionState, rendered here as
 * an error beside each field (`role="alert"`, linked by `aria-describedby`,
 * with `aria-invalid` on the input) plus a form-level message by the button.
 *
 * Field names are createSessionSchema's keys (src/lib/validation.ts), except
 * the course:
 *   course          <CourseBox> (#115): one text field, `CS 3251` or a
 *                   picked `CS 3251 · Title`. The action splits it into
 *                   departmentCode and courseNumber (withCourseText), so
 *                   their errors are shown under this box.
 *   topic, room     text; room optional.
 *   placeId         <LocationPicker> submits it itself -- and, with a Maps
 *                   key, `placeSessionToken` beside it (M2), which
 *                   createSession() hands to resolvePlace().
 *   locationLabel   text, prefilled from the picker's onSelect label unless
 *                   the host has typed their own (ADR 0008 rule 14).
 *   startsAt/endsAt HIDDEN inputs carrying ISO 8601 with an offset. The
 *                   visible datetime-local inputs have no name: their values
 *                   have no time zone and the schema rejects them on
 *                   purpose, so they are converted in the browser
 *                   (src/lib/datetime-local.ts). They are read as
 *                   NASHVILLE time, not the device's -- the same zone the
 *                   list shows -- and each says so in a hint. This form
 *                   therefore needs JavaScript to submit valid times.
 *   capacity        number, at least MIN_CAPACITY, the host included.
 *
 * KEEPING WHAT THE STUDENT TYPED. React resets the form after every action,
 * including one that returns errors. Uncontrolled inputs (topic, room,
 * capacity) take `state.values` as `defaultValue`, which the reset then
 * restores. Fields with logic attached (course, label, times) are
 * controlled, and a controlled text or hidden input survives the reset.
 * CreateSessionForm.test.tsx submits twice and checks nothing is lost.
 *
 * BUG-15 (a controlled <select> undoing a pick between its `input` and
 * `change` events) was about the department select, which #115 removed. The
 * place picker's fixture <select> in LocationPicker.tsx still handles
 * `input` for the same reason, and the journeys still choose it by keyboard
 * (tests/e2e/helpers.ts, chooseByKeyboard).
 *
 * `noValidate`: the browser's own validation bubbles are skipped so every
 * message comes from createSessionSchema, worded once. `required`, `min` and
 * `maxLength` stay on the inputs for assistive technology and to stop
 * over-long typing.
 *
 * Mobile first (ADR 0004): one column, 44px controls (`min-h-11`), and
 * `text-base` on every input so iOS Safari does not zoom on focus.
 */

import { useActionState, useEffect, useId, useRef, useState } from "react";

import { createSession, type CreateSessionState } from "@/app/sessions/actions";
import CourseBox from "@/components/CourseBox";
import LocationPicker, { type PickedPlace } from "@/components/LocationPicker";
import SessionPreview, { EMPTY_PREVIEW, type PreviewValues } from "@/components/SessionPreview";
import Icon from "@/components/ui/Icon";
import {
  BUTTON_PRIMARY,
  FIELD,
  FIELD_ERROR,
  HINT,
  INPUT,
  LABEL,
} from "@/components/ui/styles";
import { isoToLocalInput, localInputToIso } from "@/lib/datetime-local";
import {
  LOCATION_LABEL_MAX_LENGTH,
  MAX_REPEAT_WEEKS,
  MIN_CAPACITY,
  MIN_REPEAT_WEEKS,
  ROOM_MAX_LENGTH,
  TOPIC_MAX_LENGTH,
} from "@/lib/limits";
import { parseCourseText } from "@/lib/session-course";
// Types only: importing a value from validation.ts would ship zod to the
// browser (see src/lib/limits.ts).
import type { CreateSessionField } from "@/lib/validation";

// Each fieldset is a white section with a plain heading. The legend floats
// so it sits inside the section rather than on its border.
const SECTION = "min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6";
const LEGEND = "float-left mb-4 w-full text-[17px] font-bold text-ink";
const GROUP = "clear-both flex flex-col gap-5";
const DATE_INPUT = INPUT;
/** A problem shown beside the submit button. */
const PAGE_ALERT =
  "rounded-xl border border-danger-text/30 bg-danger-on-light/5 px-4 py-3 text-[15px] font-medium text-danger-text";
const STEP_BUTTON =
  "grid size-12 shrink-0 place-items-center rounded-xl border border-field bg-surface text-ink hover:bg-paper";

export type CreateSessionFormProps = {
  /**
   * useActionState's starting state. `{}` on the page; tests pass one with
   * errors and values to check how it renders. S7 (US-09) also uses it to
   * prefill the form with a session's current values for editing -- every
   * field below already reads its initial value from here.
   */
  initialState?: CreateSessionState;
  /**
   * The action behind the form. Defaults to createSession(). S7 passes
   * `editSession.bind(null, sessionId)`, which has the same shape because
   * editSessionSchema has the same fields (src/lib/validation.ts).
   */
  action?: (state: CreateSessionState, formData: FormData) => Promise<CreateSessionState>;
  /** The submit button, idle and pending. Defaults to creating a session. */
  submitLabel?: string;
  pendingLabel?: string;
  /**
   * US-20: show the "Repeat weekly" controls. On for create; off for edit
   * (S7) -- editing one copy of a series must not invent the others.
   */
  showRepeat?: boolean;
};

export default function CreateSessionForm({
  initialState = {},
  action = createSession,
  submitLabel = "Create session",
  pendingLabel = "Creating session…",
  showRepeat = true,
}: CreateSessionFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const values = state.values ?? {};
  const prefix = useId();
  // Local only so the weeks field can appear without a round trip; the
  // submitted value is still the checkbox's own name="repeatWeekly".
  const [repeatWeekly, setRepeatWeekly] = useState(
    values.repeatWeekly === "on" || values.repeatWeekly === "true",
  );

  // --- Course: the course box's text, or a prefill of its two halves ------
  // The edit page and a study request's "Host it" link prefill
  // departmentCode and courseNumber; a failed submit returns `course`.
  const initialCourse =
    initialState.values?.course ??
    [initialState.values?.departmentCode, initialState.values?.courseNumber]
      .filter(Boolean)
      .join(" ");

  // --- Location label: prefilled from the picker until the host edits it ----
  const [locationLabel, setLocationLabel] = useState(
    () => initialState.values?.locationLabel ?? "",
  );
  const [labelEdited, setLabelEdited] = useState(
    () => Boolean(initialState.values?.locationLabel),
  );
  const initialPlace: PickedPlace | undefined = initialState.values?.placeId
    ? {
        placeId: initialState.values.placeId,
        label: initialState.values.locationLabel ?? "",
      }
    : undefined;

  function onPlaceSelect(place: PickedPlace | null) {
    if (labelEdited) return;
    setLocationLabel(place?.label ?? "");
  }

  // --- Times: visible local inputs, hidden ISO inputs ----------------------
  const [startsAtLocal, setStartsAtLocal] = useState(() =>
    isoToLocalInput(initialState.values?.startsAt),
  );
  const [endsAtLocal, setEndsAtLocal] = useState(() =>
    isoToLocalInput(initialState.values?.endsAt),
  );

  // --- Live preview ---------------------------------------------------------
  // Read from the form itself, so it covers controlled and uncontrolled
  // fields alike and adds nothing to what is submitted. Refreshed on every
  // input event, and after each render for changes made in code (a typeahead
  // pick, a prefilled label); the comparison stops that from looping.
  const formRef = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<PreviewValues>(EMPTY_PREVIEW);
  const [previewNow] = useState(() => new Date());
  const refreshPreview = () => {
    if (!formRef.current) return;
    const data = new FormData(formRef.current);
    const read = (key: keyof PreviewValues | "course") => String(data.get(key) ?? "");
    const course = parseCourseText(read("course"));
    const next: PreviewValues = {
      departmentCode: course?.departmentCode ?? "",
      courseNumber: course?.number ?? "",
      topic: read("topic"),
      locationLabel: read("locationLabel"),
      room: read("room"),
      startsAt: read("startsAt"),
      endsAt: read("endsAt"),
      capacity: read("capacity"),
    };
    setPreview((current) =>
      (Object.keys(next) as (keyof PreviewValues)[]).every((k) => current[k] === next[k])
        ? current
        : next,
    );
  };
  useEffect(refreshPreview);

  // --- Capacity stepper (spec page 7) ----------------------------------------
  // Nudges the real number input, which stays uncontrolled so React's
  // post-action reset still restores the submitted value.
  const capacityInput = useRef<HTMLInputElement>(null);
  const stepCapacity = (delta: 1 | -1) => {
    const input = capacityInput.current;
    if (!input) return;
    const current = Number.parseInt(input.value, 10);
    const next = Number.isFinite(current) ? current + delta : MIN_CAPACITY;
    input.value = String(Math.max(MIN_CAPACITY, next));
    refreshPreview();
  };

  // --- Errors ---------------------------------------------------------------
  const ids = (field: CreateSessionField) => ({
    input: `${prefix}-${field}`,
    hint: `${prefix}-${field}-hint`,
    error: `${prefix}-${field}-error`,
  });
  const errorFor = (field: CreateSessionField) => state.fieldErrors?.[field]?.[0];
  // The course box carries both halves of the course, so either's error.
  const courseError = errorFor("departmentCode") ?? errorFor("courseNumber");
  /** aria-invalid and aria-describedby for a field's input. */
  const a11y = (field: CreateSessionField, hasHint = false) => {
    const error = errorFor(field);
    const describedBy = [hasHint && ids(field).hint, error && ids(field).error]
      .filter(Boolean)
      .join(" ");
    return {
      "aria-invalid": error ? true : undefined,
      "aria-describedby": describedBy || undefined,
    };
  };
  // Boxes marked, not schema fields: the course box shows both halves of the
  // course, so an empty form said "Check the 8 fields" over 7 boxes (BUG-38).
  const errorCount = new Set(
    Object.entries(state.fieldErrors ?? {})
      .filter(([, messages]) => messages && messages.length > 0)
      .map(([field]) => (field === "departmentCode" || field === "courseNumber" ? "course" : field)),
  ).size;

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onInput={refreshPreview}
      onChange={refreshPreview}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start"
    >
      <div className="flex min-w-0 flex-col gap-5">
      {/* ------------------------------------------------------------ Course */}
      <fieldset className={SECTION}>
        <legend className={LEGEND}>
          Course
        </legend>
        <div className={GROUP}>
          <div className={FIELD}>
            <label htmlFor={ids("departmentCode").input} className={LABEL}>
              Course
            </label>
            <p id={ids("departmentCode").hint} className={HINT}>
              Search by code or name. Not listed? Type it, like CS 8395.
            </p>
            <CourseBox
              id={ids("departmentCode").input}
              defaultValue={initialCourse}
              aria-invalid={courseError ? true : undefined}
              aria-describedby={
                [ids("departmentCode").hint, courseError && ids("departmentCode").error]
                  .filter(Boolean)
                  .join(" ")
              }
              className={INPUT}
            />
            <FieldError id={ids("departmentCode").error} message={courseError} />
          </div>

          <div className={FIELD}>
            <label htmlFor={ids("topic").input} className={LABEL}>
              What are you studying?
            </label>
            <input
              id={ids("topic").input}
              name="topic"
              type="text"
              defaultValue={values.topic}
              required
              maxLength={TOPIC_MAX_LENGTH}
              placeholder="e.g. Exam 2 practice problems"
              {...a11y("topic")}
              className={INPUT}
            />
            <FieldError id={ids("topic").error} message={errorFor("topic")} />
          </div>
        </div>
      </fieldset>

      {/* ------------------------------------------------------------- Where */}
      <fieldset className={SECTION}>
        <legend className={LEGEND}>
          Where
        </legend>
        <div className={GROUP}>
          <div className={FIELD}>
            <label htmlFor={ids("placeId").input} className={LABEL}>
              Place
            </label>
            <LocationPicker
              id={ids("placeId").input}
              defaultValue={initialPlace}
              onSelect={onPlaceSelect}
              required
              {...a11y("placeId")}
            />
            <FieldError id={ids("placeId").error} message={errorFor("placeId")} />
          </div>

          <div className={FIELD}>
            <label htmlFor={ids("locationLabel").input} className={LABEL}>
              Location name
            </label>
            <p id={ids("locationLabel").hint} className={HINT}>
              Shown on the session. Filled in from the place &mdash; change it to
              what students call it.
            </p>
            <input
              id={ids("locationLabel").input}
              name="locationLabel"
              type="text"
              value={locationLabel}
              onChange={(event) => {
                setLocationLabel(event.target.value);
                // Emptying the field hands it back to the picker.
                setLabelEdited(event.target.value !== "");
              }}
              required
              maxLength={LOCATION_LABEL_MAX_LENGTH}
              {...a11y("locationLabel", true)}
              className={INPUT}
            />
            <FieldError id={ids("locationLabel").error} message={errorFor("locationLabel")} />
          </div>

          <div className={FIELD}>
            <label htmlFor={ids("room").input} className={LABEL}>
              Room <span className="font-normal text-ink-2">(optional)</span>
            </label>
            <input
              id={ids("room").input}
              name="room"
              type="text"
              defaultValue={values.room}
              maxLength={ROOM_MAX_LENGTH}
              placeholder="e.g. Room 100"
              {...a11y("room")}
              className={INPUT}
            />
            <FieldError id={ids("room").error} message={errorFor("room")} />
          </div>
        </div>
      </fieldset>

      {/* -------------------------------------------------------------- When */}
      <fieldset className={SECTION}>
        <legend className={LEGEND}>
          When
        </legend>
        <div className={GROUP}>
          <div className={FIELD}>
            <label htmlFor={ids("startsAt").input} className={LABEL}>
              Starts
            </label>
            <p id={ids("startsAt").hint} className={HINT}>
              Nashville time (Central)
            </p>
            <input
              id={ids("startsAt").input}
              type="datetime-local"
              value={startsAtLocal}
              onChange={(event) => setStartsAtLocal(event.target.value)}
              required
              {...a11y("startsAt", true)}
              className={DATE_INPUT}
            />
            <input type="hidden" name="startsAt" value={localInputToIso(startsAtLocal)} />
            <FieldError id={ids("startsAt").error} message={errorFor("startsAt")} />
          </div>

          <div className={FIELD}>
            <label htmlFor={ids("endsAt").input} className={LABEL}>
              Ends
            </label>
            <p id={ids("endsAt").hint} className={HINT}>
              Nashville time (Central)
            </p>
            <input
              id={ids("endsAt").input}
              type="datetime-local"
              value={endsAtLocal}
              onChange={(event) => setEndsAtLocal(event.target.value)}
              required
              {...a11y("endsAt", true)}
              className={DATE_INPUT}
            />
            <input type="hidden" name="endsAt" value={localInputToIso(endsAtLocal)} />
            <FieldError id={ids("endsAt").error} message={errorFor("endsAt")} />
          </div>

          <div className={FIELD}>
            <label htmlFor={ids("capacity").input} className={LABEL}>
              How many people, including you?
            </label>
            <p id={ids("capacity").hint} className={HINT}>
              At least {MIN_CAPACITY} &mdash; you count as one. There&apos;s no maximum.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepCapacity(-1)}
                aria-label="One fewer person"
                className={STEP_BUTTON}
              >
                <Icon name="minus" className="size-5" />
              </button>
              <input
                ref={capacityInput}
                id={ids("capacity").input}
                name="capacity"
                type="number"
                inputMode="numeric"
                defaultValue={values.capacity}
                required
                min={MIN_CAPACITY}
                step={1}
                placeholder={String(MIN_CAPACITY)}
                {...a11y("capacity", true)}
                className={`${INPUT} text-center font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
              />
              <button
                type="button"
                onClick={() => stepCapacity(1)}
                aria-label="One more person"
                className={STEP_BUTTON}
              >
                <Icon name="plus" className="size-5" />
              </button>
            </div>
            <FieldError id={ids("capacity").error} message={errorFor("capacity")} />
          </div>

          {showRepeat && (
            <div className={FIELD}>
              <label className="flex min-h-11 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  name="repeatWeekly"
                  value="on"
                  checked={repeatWeekly}
                  onChange={(event) => setRepeatWeekly(event.target.checked)}
                  className="mt-1 size-5 shrink-0 rounded border-field text-brand focus:ring-signal/30"
                />
                <span>
                  <span className={LABEL}>Repeat weekly</span>
                  <span className={`${HINT} mt-0.5 block`}>
                    Creates separate sessions a week apart — same spot, topic and
                    time. Each one can be edited or cancelled on its own.
                  </span>
                </span>
              </label>
              {repeatWeekly && (
                <div className="mt-2 pl-8">
                  <label htmlFor={ids("weeks").input} className={LABEL}>
                    For how many weeks?
                  </label>
                  <p id={ids("weeks").hint} className={HINT}>
                    {MIN_REPEAT_WEEKS} to {MAX_REPEAT_WEEKS}, including this one.
                  </p>
                  <input
                    id={ids("weeks").input}
                    name="weeks"
                    type="number"
                    inputMode="numeric"
                    defaultValue={values.weeks ?? String(MIN_REPEAT_WEEKS)}
                    required
                    min={MIN_REPEAT_WEEKS}
                    max={MAX_REPEAT_WEEKS}
                    step={1}
                    {...a11y("weeks", true)}
                    className={`${INPUT} mt-1.5 max-w-[8rem]`}
                  />
                  <FieldError id={ids("weeks").error} message={errorFor("weeks")} />
                </div>
              )}
            </div>
          )}
        </div>
      </fieldset>

      </div>

      {/* ------------------------------------------- Preview and submit */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-8">
        <SessionPreview values={preview} now={previewNow} />
        {state.formError && (
          <p role="alert" className={PAGE_ALERT}>
            {state.formError}
          </p>
        )}
        {errorCount > 0 && (
          <p role="alert" className={PAGE_ALERT}>
            {errorCount === 1
              ? "Check the field marked above."
              : `Check the ${errorCount} fields marked above.`}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className={`${BUTTON_PRIMARY} h-12 w-full disabled:cursor-wait`}
        >
          {pending ? pendingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={FIELD_ERROR}>
      {message}
    </p>
  );
}
