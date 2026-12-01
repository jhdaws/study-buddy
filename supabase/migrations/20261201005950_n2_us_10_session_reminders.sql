-- N2 · US-10: a reminder 30 minutes before a session you joined or are
-- hosting starts. Same mechanism as N1/US-17 (#135,
-- *_n1_new_in_your_courses.sql): in-app only, computed on read rather than
-- pushed, and the new column is touched only through SECURITY DEFINER
-- functions.
--
-- Unlike last_seen_sessions_at (one cursor per profile), a reminder is per
-- (session, student): session_attendees.reminder_shown_at, null until shown.
-- The host is a row in session_attendees too (S1's create_session inserts
-- them onto their own roster), so "attendees and host" is just this table --
-- no separate host-only path or column.
--
-- Never edit this file once it has merged. Add a new migration instead.


-- ---------------------------------------------------------------------------
-- 1. reminder_shown_at
-- ---------------------------------------------------------------------------
--
-- Null, not defaulted to now(): unlike last_seen_sessions_at, which needs a
-- starting point for "since", a reminder has no meaning until its session
-- exists, and every row inserted after this migration (every join_session,
-- every create_session) starts unreminded regardless of when it happens.

alter table public.session_attendees
  add column reminder_shown_at timestamptz;


-- ---------------------------------------------------------------------------
-- WHY THIS COLUMN HAS NO SELECT GRANT AT ALL, EVEN FOR ITS OWNER -- same
-- reasoning as N1's last_seen_sessions_at (that migration's own note).
--
-- session_attendees_select (S1) is `using (true)`: any signed-in student can
-- read any row, because the roster is public. `authenticated` still holds a
-- table-wide SELECT grant from S1, and a column-level REVOKE cannot carve one
-- column out of a table-level GRANT -- it authorizes every column of the
-- table, including ones added later. Left under that model, this column
-- would make "has this person been reminded, and when" readable by any other
-- student for any session, with no way to stop it after the fact.
--
-- The fix: stop granting SELECT at the table level, and grant it at the
-- column level instead, naming every column that is actually meant to be
-- public -- the same three (joined_at, session_id, user_id) the table had
-- before this migration. reminder_shown_at is deliberately left off.
-- ---------------------------------------------------------------------------

revoke select on public.session_attendees from authenticated;
grant select (joined_at, session_id, user_id)
  on public.session_attendees to authenticated;


-- ---------------------------------------------------------------------------
-- 2. The two functions
-- ---------------------------------------------------------------------------
--
-- Both: SECURITY DEFINER, empty search_path (BUG-08), revoked from public and
-- anon, EXECUTE granted to authenticated only. Both refuse a signed-out
-- caller the same way N1's functions do.
--
-- "Due" is: not yet shown, the session is still open (not cancelled), has
-- not started yet, and starts within 30 minutes -- so a session already in
-- progress, or one more than half an hour out, is never due.

-- Read-only, no side effect: safe to call on every render for the nav badge.
create function public.count_due_session_reminders()
returns integer
language sql
security definer
set search_path = ''
stable
as $$
  select count(*)::integer
  from public.session_attendees sa
  join public.sessions s on s.id = sa.session_id
  where sa.user_id = auth.uid()
    and sa.reminder_shown_at is null
    and s.status = 'open'
    and s.starts_at > now()
    and s.starts_at <= now() + interval '30 minutes';
$$;

revoke all on function public.count_due_session_reminders() from public;
revoke execute on function public.count_due_session_reminders() from anon;
grant execute on function public.count_due_session_reminders() to authenticated;

-- The list shown to the student. UPDATE ... RETURNING, not a read followed
-- by a separate write (unlike new_sessions_in_my_courses(), which needs the
-- OLD cursor value before advancing it): here the row being marked shown and
-- the row being returned are the same thing, so one statement does both
-- atomically -- nothing already shown is ever returned twice, and nothing
-- returned is left unmarked.
create function public.due_session_reminders()
returns table (
  session_id uuid,
  topic text,
  starts_at timestamptz,
  ends_at timestamptz,
  location_label text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'due_session_reminders: sign in required' using errcode = '42501';
  end if;

  return query
    update public.session_attendees sa
    set reminder_shown_at = clock_timestamp()
    from public.sessions s
    where s.id = sa.session_id
      and sa.user_id = v_user
      and sa.reminder_shown_at is null
      and s.status = 'open'
      and s.starts_at > now()
      and s.starts_at <= now() + interval '30 minutes'
    returning s.id, s.topic, s.starts_at, s.ends_at, s.location_label;
end;
$$;

revoke all on function public.due_session_reminders() from public;
revoke execute on function public.due_session_reminders() from anon;
grant execute on function public.due_session_reminders() to authenticated;
