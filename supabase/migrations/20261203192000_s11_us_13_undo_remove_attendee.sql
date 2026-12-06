-- S11 follow-up · Host can undo a removal (US-13).
--
-- Adds two host-only SECURITY DEFINER functions on top of session_removals
-- (*_s11_us_13_remove_attendee.sql):
--   1. restore_attendee(p_session_id, p_user_id) -- deletes the removal row so
--      the student can join the session again.
--   2. list_session_removals(p_session_id) -- returns the students currently
--      removed from this session so the host can see and restore them.
--
-- session_removals itself keeps no client grants (RLS on, SECURITY DEFINER
-- only). join_session() is unchanged and keeps its generic refusal message.
--
-- Never edit this file once it has merged. Add a new migration instead.


-- ---------------------------------------------------------------------------
-- 1. restore_attendee -- host undoes a removal so the student can rejoin
-- ---------------------------------------------------------------------------

create or replace function public.restore_attendee(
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

  delete from public.session_removals sr
  where sr.session_id = locked.id and sr.user_id = p_user_id;

  if not found then
    raise exception 'not_removed' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.restore_attendee from public;
revoke execute on function public.restore_attendee(uuid, uuid) from anon;
grant execute on function public.restore_attendee(uuid, uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 2. list_session_removals -- host lists students removed from this session
-- ---------------------------------------------------------------------------

create or replace function public.list_session_removals(
  p_session_id uuid
)
returns table (
  user_id uuid,
  display_name text,
  removed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  v_host_id uuid;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select s.host_id into v_host_id
  from public.sessions s
  where s.id = p_session_id;

  if not found then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;

  if v_host_id is distinct from caller then
    raise exception 'not_session_host' using errcode = 'P0001';
  end if;

  return query
  select sr.user_id, p.display_name, sr.removed_at
  from public.session_removals sr
  left join public.profiles p on p.id = sr.user_id
  where sr.session_id = p_session_id
  order by sr.removed_at desc;
end;
$$;

revoke all on function public.list_session_removals from public;
revoke execute on function public.list_session_removals(uuid) from anon;
grant execute on function public.list_session_removals(uuid) to authenticated;
