-- S11 · Host can remove a disruptive attendee (US-13, #157).
--
-- A host-only SECURITY DEFINER function deletes the attendee's roster row
-- (freeing the seat) and records the removal so they cannot rejoin that
-- session. join_session() is replaced to refuse those students with a
-- generic message -- never "removed" -- so the reason is not advertised.
--
-- Nobody is auto-removed when blocked (US-22); removal is an explicit host
-- action. The host cannot remove themselves (they cancel instead, US-09).
--
-- Never edit this file once it has merged. Add a new migration instead.


-- ---------------------------------------------------------------------------
-- 1. session_removals -- who the host has kicked off a given session
-- ---------------------------------------------------------------------------

create table public.session_removals (
  session_id uuid not null
             references public.sessions (id) on delete cascade,
  user_id uuid not null
             references public.profiles (id) on delete cascade,
  removed_by uuid not null
             references public.profiles (id) on delete cascade,
  removed_at timestamptz not null default now(),

  primary key (session_id, user_id),
  constraint session_removals_not_self check (user_id <> removed_by)
);

create index session_removals_user_id_idx on public.session_removals (user_id);

alter table public.session_removals enable row level security;

-- Nobody reads or writes this table from the client. The function below is
-- the only writer; join_session reads it as SECURITY DEFINER. SEC-14: strip
-- the default grants Supabase adds on create.
revoke all on public.session_removals from anon;
revoke all on public.session_removals from authenticated;
revoke all on public.session_removals from public;


-- ---------------------------------------------------------------------------
-- 2. remove_attendee -- host removes one student from the roster
-- ---------------------------------------------------------------------------

create or replace function public.remove_attendee(
  p_session_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  locked public.sessions;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select * into locked
  from public.sessions
  where id = p_session_id
  for update;

  if locked.id is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;

  if locked.host_id is distinct from caller then
    raise exception 'not_session_host' using errcode = 'P0001';
  end if;

  if locked.status = 'cancelled' then
    raise exception 'session_cancelled' using errcode = 'P0001';
  end if;

  if locked.ends_at <= now() then
    raise exception 'session_ended' using errcode = 'P0001';
  end if;

  if p_user_id = caller then
    raise exception 'cannot_remove_self' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.session_attendees sa
    where sa.session_id = locked.id and sa.user_id = p_user_id
  ) then
    raise exception 'not_joined' using errcode = 'P0001';
  end if;

  delete from public.session_attendees sa
  where sa.session_id = locked.id and sa.user_id = p_user_id;

  insert into public.session_removals (session_id, user_id, removed_by)
  values (locked.id, p_user_id, caller)
  on conflict (session_id, user_id) do update
    set removed_by = excluded.removed_by,
        removed_at = now();
end;
$$;

revoke all on function public.remove_attendee from public;
revoke execute on function public.remove_attendee(uuid, uuid) from anon;
grant execute on function public.remove_attendee(uuid, uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 3. join_session -- also refuse students the host has removed
-- ---------------------------------------------------------------------------
-- Same body as *_p4_us_22_block_a_user.sql, plus the removals check. Worded
-- like cannot_join_session so a kicked student cannot tell why from the UI.

create or replace function public.join_session(session_id uuid)
returns public.session_attendees
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_display_name text;
  locked public.sessions;
  seats_taken integer;
  new_attendee public.session_attendees;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select display_name into caller_display_name
  from public.profiles
  where id = caller;

  if caller_display_name is null or btrim(caller_display_name) = '' then
    raise exception 'display_name_required' using errcode = 'P0001';
  end if;

  select * into locked
  from public.sessions
  where id = session_id
  for update;

  if locked.id is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;

  if locked.status = 'cancelled' then
    raise exception 'session_cancelled' using errcode = 'P0001';
  end if;

  if locked.ends_at <= now() then
    raise exception 'session_ended' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.blocks b
    where b.blocker_id = locked.host_id and b.blocked_id = caller
  ) then
    raise exception 'cannot_join_session' using errcode = 'P0001';
  end if;

  -- US-13: host removed this caller earlier. Same refusal family as a block.
  if exists (
    select 1 from public.session_removals r
    where r.session_id = locked.id and r.user_id = caller
  ) then
    raise exception 'cannot_join_session' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.session_attendees sa
    where sa.session_id = locked.id and sa.user_id = caller
  ) then
    raise exception 'already_joined' using errcode = 'P0001';
  end if;

  select count(*) into seats_taken
  from public.session_attendees sa
  where sa.session_id = locked.id;

  if seats_taken >= locked.capacity then
    raise exception 'session_full' using errcode = 'P0001';
  end if;

  insert into public.session_attendees (session_id, user_id)
  values (locked.id, caller)
  returning * into new_attendee;

  return new_attendee;
end;
$$;

revoke all on function public.join_session from public;
revoke execute on function public.join_session(uuid) from anon;
grant execute on function public.join_session to authenticated;
