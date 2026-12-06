-- N2 · US-10: a reminder 30 minutes before a session you joined or are
-- hosting starts. Same mechanism as N1/US-17 (#135,
-- *_n1_new_in_your_courses.sql): in-app only, computed on read rather than
-- pushed, and the new table is touched only through SECURITY DEFINER
-- functions.
--
-- Unlike last_seen_sessions_at (one cursor per profile), a reminder is per
-- (session, student): a row in session_reminders, absent until shown.
-- The host is a row in session_attendees too (S1's create_session inserts
-- them onto their own roster), so "attendees and host" is just the roster --
-- no separate host-only path.
--
-- Never edit this file once it has merged. Add a new migration instead.


-- ---------------- ---------------------------------------------------------------------------
-- 1. session_reminders: its own table, not a column on session_attendees
-- ---------------------------------------------------------------------------
--
-- The first version of this migration added session_attendees.
-- reminder_shown_at and, to hide it, swapped authenticated's table-wide
-- SELECT on session_attendees for a column list (N1's fix on profiles).
-- That broke every read that names the whole row: PostgREST builds an embed
-- such as listSessions()'s `session_attendees (count)` from a whole-row
-- reference, and Postgres refuses a whole-row reference unless the role can
-- read every column. The session list failed with "permission denied for
-- table session_attendees" (BUG-27, CI e2e on #193). Realtime's roster
-- subscription reads whole rows too.
--
-- A separate table needs no column carving at all: session_attendees keeps
-- its grants exactly as S1/SEC-14 left them, and session_reminders has RLS
-- on with no policy and no client grant, so only the SECURITY DEFINER
-- functions below can read or write it -- not even the row's own student.
--
-- The foreign key is to the roster row, not to sessions and profiles
-- separately: leaving, being removed (S11) or deleting the account deletes
-- the roster row, and the reminder goes with it, so a student who rejoins
-- is reminded again -- what the column version did by living on that row.

create table public.session_reminders (
  session_id uuid not null,
  user_id    uuid not null,
  shown_at   timestamptz not null default now(),

  primary key (session_id, user_id),
  foreign key (session_id, user_id)
    references public.session_attendees (session_id, user_id)
    on delete cascade
);

alter table public.session_reminders enable row level security;
revoke all on public.session_reminders from public, anon, authenticated;


-------------------------------------------------------------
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
    and not exists (
      select 1 from public.session_reminders r
      where r.session_id = sa.session_id and r.user_id = sa.user_id
    )
    and s.status = 'open'
    and s.starts_at > now()
    and s.starts_at <= now() + interval '30 minutes';
$$;

revoke all on function public.count_due_session_reminders() from public;
revoke execute on function public.count_due_session_reminders() from anon;
grant execute on function public.count_due_session_reminders() to authenticated;

-- The list shown to the student, soonest first. One statement both picks
-- the due sessions and records them as shown: the INSERT's ON CONFLICT DO
-- NOTHING means that if two requests race, only the one whose insert wins
-- returns the session, so nothing is shown twice, and nothing returned is
-- left unrecorded.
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
    with due as (
      select s.id, s.topic, s.starts_at, s.ends_at, s.location_label
      from public.session_attendees sa
      join public.sessions s on s.id = sa.session_id
      where sa.user_id = v_user
        and not exists (
          select 1 from public.session_reminders r
          where r.session_id = sa.session_id and r.user_id = v_user
        )
        and s.status = 'open'
        and s.starts_at > now()
        and s.starts_at <= now() + interval '30 minutes'
    ),
    shown as (
      insert into public.session_reminders (session_id, user_id, shown_at)
      select due.id, v_user, clock_timestamp() from due
      on conflict do nothing
      returning public.session_reminders.session_id
    )
    select due.id, due.topic, due.starts_at, due.ends_at, due.location_label
    from due
    join shown on shown.session_id = due.id
    order by due.starts_at;
end;
$$;

revoke all on function public.due_session_reminders() from public;
revoke execute on function public.due_session_reminders() from anon;
grant execute on function public.due_session_reminders() to authenticated;
