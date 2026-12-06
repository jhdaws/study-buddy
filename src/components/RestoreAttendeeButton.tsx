"use client";

/**
 * One removed student's "Allow back" button (US-13 follow-up), shown only to
 * the host. It does not put the student back on the roster: it lets them join
 * again. Posts to restoreAttendee() (src/app/sessions/actions.ts) with
 * `useActionState`, matching <RemoveAttendeeButton>.
 */

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import { restoreAttendee, type SessionActionState } from "@/app/sessions/actions";
import { FORM_ERROR } from "@/components/ui/styles";

export type RestoreAttendeeButtonProps = {
  sessionId: string;
  userId: string;
  /** As the removed list shows it; null for a profile with no name yet. */
  displayName: string | null;
};

const NOTHING_YET: SessionActionState = {};

export default function RestoreAttendeeButton({
  sessionId,
  userId,
  displayName,
}: RestoreAttendeeButtonProps) {
  const router = useRouter();
  const [state, restore, pending] = useActionState(
    restoreAttendee.bind(null, sessionId, userId),
    NOTHING_YET,
  );

  // Success revalidates via the action; a refusal means this page was stale
  // (student already restored or session ended), so refresh to match.
  useEffect(() => {
    if (state.error) router.refresh();
  }, [state, router]);

  const name = displayName ?? "this student";

  return (
    <>
      <form action={restore}>
        <button
          type="submit"
          disabled={pending}
          aria-label={`Allow ${name} back`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-ink-2 hover:bg-paper hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Allowing back…" : "Allow back"}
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
