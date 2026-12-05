"use client";

/**
 * One roster entry's Remove button (US-13), shown only to the host. Posts to
 * removeAttendee() (src/app/sessions/actions.ts) with `useActionState`, the
 * same pattern Block uses. Its own component, not inline in <SessionRoster>'s
 * map, because each needs its own hook state.
 *
 * No confirmation step, like Leave: the seat frees and the student cannot
 * rejoin unless the host restores them from the Removed list; the database
 * refuses only self-remove and non-hosts.
 */

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import { removeAttendee, type SessionActionState } from "@/app/sessions/actions";
import { FORM_ERROR } from "@/components/ui/styles";

export type RemoveAttendeeButtonProps = {
  sessionId: string;
  userId: string;
  /** As the roster shows it; null for a profile with no name yet. */
  displayName: string | null;
};

const NOTHING_YET: SessionActionState = {};

export default function RemoveAttendeeButton({
  sessionId,
  userId,
  displayName,
}: RemoveAttendeeButtonProps) {
  const router = useRouter();
  const [state, remove, pending] = useActionState(
    removeAttendee.bind(null, sessionId, userId),
    NOTHING_YET,
  );

  // Success revalidates via the action; a refusal means this page was stale
  // (student already left), so refresh so the button disappears with them.
  useEffect(() => {
    if (state.error) router.refresh();
  }, [state, router]);

  const name = displayName ?? "this student";

  return (
    <>
      <form action={remove}>
        <button
          type="submit"
          disabled={pending}
          aria-label={`Remove ${name}`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-ink-2 hover:bg-paper hover:text-danger-on-light disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Removing…" : "Remove"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className={`${FORM_ERROR} mt-1`}>
          {state.error}
        </p>
      )}
    </>
  );
}
