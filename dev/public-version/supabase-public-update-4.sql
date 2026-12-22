-- Spott (Gym Public project) : update 4 : security update.
-- Paste into the SQL editor of the GYM PUBLIC project (ref uxxdikfpazjgdipadblt). NOT the couple app's project.
-- Needs the schema and updates 1 and 3 to have been run. It includes everything in update 2, so update 2 does not need running.
-- Safe to run more than once. Everything happens or nothing does: if any line fails, no change is kept.
begin;

-- ============ 1. who can see whose profile ============
-- You see your own profile and the people you have something to do with: friends and coach links (requests too) and anyone in a chat with you.
-- To add someone new the app looks up one exact username with app_find_user.
create or replace function public.app_can_see(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (p = auth.uid()
    or exists (select 1 from public.app_friends where (requester = auth.uid() and addressee = p) or (addressee = auth.uid() and requester = p))
    or exists (select 1 from public.app_trainers where (client = auth.uid() and trainer = p) or (trainer = auth.uid() and client = p))
    or exists (select 1 from public.app_members a join public.app_members b on b.conv_id = a.conv_id where a.user_id = auth.uid() and b.user_id = p));
$$;
create or replace function public.app_find_user(u text) returns setof public.app_profiles
language sql stable security definer set search_path = public as $$
  select * from public.app_profiles where auth.uid() is not null and username = lower(trim(u));
$$;
drop policy if exists prof_read on public.app_profiles;
create policy prof_read on public.app_profiles for select to authenticated using (id = auth.uid() or public.app_can_see(id));

-- ============ 2. what a coach can read ============
-- A coach gets the client's workouts, and the list of progress photos only while the client allows it. Body stats, food, notes and settings stay private.
create or replace function public.app_client_state(c uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('logs', coalesce(s.data->'logs', '{}'::jsonb),
                            'photos', case when t.photos = 'yes' then coalesce(s.data->'photos', '{}'::jsonb) else '{}'::jsonb end)
  from public.app_trainers t join public.app_state s on s.user_id = t.client
  where t.trainer = auth.uid() and t.client = c and t.status = 'accepted';
$$;
drop policy if exists st_read on public.app_state;
create policy st_read on public.app_state for select to authenticated using (user_id = auth.uid());

-- a plan always stays with the person it belongs to
create or replace function public.app_keep_owner() returns trigger
language plpgsql set search_path = public as $$ begin new.user_id := old.user_id; return new; end $$;
drop trigger if exists app_routines_owner on public.app_routines;
create trigger app_routines_owner before update on public.app_routines for each row execute function public.app_keep_owner();

-- ============ 3. messages, notifications and requests: the server sets the time and keeps the pace sensible ============
create or replace function public.app_guard_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if (select count(*) from public.app_messages where conv_id = new.conv_id and sender = new.sender and created_at > now() - interval '1 minute') >= 40
    then raise exception 'too many messages, wait a minute'; end if;
  return new;
end $$;
drop trigger if exists app_msg_guard on public.app_messages;
create trigger app_msg_guard before insert on public.app_messages for each row execute function public.app_guard_message();

create or replace function public.app_guard_note() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now(); new.read := false;
  if (select count(*) from public.app_notes where user_id = new.user_id and from_id = new.from_id and created_at > now() - interval '1 hour') >= 30
    then raise exception 'too many notifications, wait a while'; end if;
  return new;
end $$;
drop trigger if exists app_note_guard on public.app_notes;
create trigger app_note_guard before insert on public.app_notes for each row execute function public.app_guard_note();

create or replace function public.app_guard_friend() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if (select count(*) from public.app_friends where requester = new.requester and status = 'pending') >= 50 then raise exception 'too many requests waiting'; end if;
  return new;
end $$;
drop trigger if exists app_friend_guard on public.app_friends;
create trigger app_friend_guard before insert on public.app_friends for each row execute function public.app_guard_friend();

create or replace function public.app_guard_trainer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now(); new.photos := 'no';
  if (select count(*) from public.app_trainers where client = new.client and status = 'pending') >= 5 then raise exception 'too many requests waiting'; end if;
  return new;
end $$;
drop trigger if exists app_trainer_guard on public.app_trainers;
create trigger app_trainer_guard before insert on public.app_trainers for each row execute function public.app_guard_trainer();

-- notifications: only the kinds the app sends, never free text; the coach kinds only from that person's own coach
drop policy if exists nt_send on public.app_notes;
create policy nt_send on public.app_notes for insert to authenticated with check (
  from_id = auth.uid() and body = '' and (kind = 'challenge' or data = '{}'::jsonb) and (
    (kind in ('nudge', 'hype', 'challenge') and public.app_linked(auth.uid(), user_id))
    or (kind in ('routine', 'trainer_ok', 'photos') and public.app_trains(auth.uid(), user_id))));

-- deleting a message also takes it out of the chat list
create or replace function public.app_unbump_conv() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select body, photo, created_at into m from public.app_messages where conv_id = old.conv_id order by created_at desc, id desc limit 1;
  if found then
    update public.app_convs set last_at = m.created_at, last_text = left(coalesce(nullif(m.body, ''), case when m.photo is not null then '📷 Photo' else '' end), 120) where id = old.conv_id;
  else
    update public.app_convs set last_text = '' where id = old.conv_id;
  end if;
  return old;
end $$;
drop trigger if exists app_msg_unbump on public.app_messages;
create trigger app_msg_unbump after delete on public.app_messages for each row execute function public.app_unbump_conv();

-- tidy anything already stored with a time in the future, and previews of messages that are gone
update public.app_messages set created_at = now() where created_at > now() + interval '1 hour';
update public.app_notes set created_at = now() where created_at > now() + interval '1 hour';
update public.app_members set last_read = now() where last_read > now() + interval '1 hour';
update public.app_convs c set last_at = coalesce(m.created_at, least(c.last_at, now())),
    last_text = left(coalesce(nullif(m.body, ''), case when m.photo is not null then '📷 Photo' else '' end), 120)
  from public.app_convs c2 left join lateral (select body, photo, created_at from public.app_messages where conv_id = c2.id order by created_at desc, id desc limit 1) m on true
  where c2.id = c.id;

-- groups: at most 20 new ones a day per person and 100 people in each
create or replace function public.app_new_group(title text, people uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid; p uuid;
begin
  if me is null then raise exception 'sign in'; end if;
  if coalesce(array_length(people, 1), 0) > 99 then raise exception 'group full'; end if;
  if (select count(*) from public.app_convs where created_by = me and kind = 'group' and created_at > now() - interval '1 day') >= 20 then raise exception 'too many new groups today'; end if;
  insert into public.app_convs (kind, title, created_by) values ('group', left(coalesce(title, ''), 40), me) returning id into c;
  insert into public.app_members (conv_id, user_id) values (c, me);
  foreach p in array coalesce(people, '{}') loop
    if p <> me and public.app_are_friends(me, p) then
      insert into public.app_members (conv_id, user_id) values (c, p) on conflict do nothing;
    end if;
  end loop;
  return c;
end $$;
create or replace function public.app_group_add(c uuid, p uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.app_member(c, auth.uid()) or not public.app_are_friends(auth.uid(), p) then raise exception 'not allowed'; end if;
  if (select kind from public.app_convs where id = c) <> 'group' then raise exception 'not a group'; end if;
  if (select count(*) from public.app_members where conv_id = c) >= 100 then raise exception 'group full'; end if;
  insert into public.app_members (conv_id, user_id) values (c, p) on conflict do nothing;
end $$;

-- ============ 4. size limits (this is update 2) ============
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'app_messages_len') then
    alter table public.app_messages add constraint app_messages_len check (char_length(coalesce(body, '')) <= 4000 and char_length(coalesce(photo, '')) <= 300) not valid; end if;
  if not exists (select 1 from pg_constraint where conname = 'app_notes_len') then
    alter table public.app_notes add constraint app_notes_len check (char_length(kind) <= 30 and char_length(body) <= 500 and pg_column_size(data) <= 4096) not valid; end if;
  if not exists (select 1 from pg_constraint where conname = 'app_profiles_color') then
    alter table public.app_profiles add constraint app_profiles_color check (color ~ '^#[0-9a-fA-F]{6}$') not valid; end if;
  if not exists (select 1 from pg_constraint where conname = 'app_routines_size') then
    alter table public.app_routines add constraint app_routines_size check (pg_column_size(routine) <= 300000 and char_length(note) <= 500) not valid; end if;
  if not exists (select 1 from pg_constraint where conname = 'app_public_size') then
    alter table public.app_public add constraint app_public_size check (pg_column_size(data) <= 100000) not valid; end if;
  if not exists (select 1 from pg_constraint where conname = 'app_state_size') then
    alter table public.app_state add constraint app_state_size check (pg_column_size(data) <= 8000000) not valid; end if;
end $$;

-- ============ 5. photo storage ============
update storage.buckets set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id in ('app-photos', 'app-chat');
create or replace function public.app_file_count(b text) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects o where o.bucket_id = b and o.name like auth.uid()::text || '/%';
$$;
-- progress photos: your own folder, up to 200 pictures
drop policy if exists "app photos own" on storage.objects;
drop policy if exists "app photos own read" on storage.objects;
drop policy if exists "app photos own add" on storage.objects;
drop policy if exists "app photos own change" on storage.objects;
drop policy if exists "app photos own remove" on storage.objects;
create policy "app photos own read" on storage.objects for select to authenticated using (bucket_id = 'app-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "app photos own add" on storage.objects for insert to authenticated
  with check (bucket_id = 'app-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.app_file_count('app-photos') < 200);
create policy "app photos own change" on storage.objects for update to authenticated
  using (bucket_id = 'app-photos' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'app-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "app photos own remove" on storage.objects for delete to authenticated using (bucket_id = 'app-photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- profile pictures: deleting a file needs permission to read it too, so without this an old picture stayed online after being replaced or removed
drop policy if exists "app avatars own" on storage.objects;
drop policy if exists "app avatars add" on storage.objects;
create policy "app avatars own" on storage.objects for select to authenticated using (bucket_id = 'app-avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "app avatars add" on storage.objects for insert to authenticated
  with check (bucket_id = 'app-avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.app_file_count('app-avatars') < 20);
-- photos in chats aren't built yet, so nothing may be uploaded there for now
drop policy if exists "app chat send" on storage.objects;

-- ============ 6. counting tries (used only by the login and food-search functions) ============
create table if not exists public.app_limits (k text primary key, n int not null default 0, since timestamptz not null default now());
alter table public.app_limits enable row level security;
revoke all on public.app_limits from public, anon, authenticated;
grant select, insert, update, delete on public.app_limits to service_role;
-- counts one try for k and says whether it is still within lim tries per mins minutes
create or replace function public.app_limit(k text, lim int, mins int) returns boolean
language plpgsql security definer set search_path = public as $$
declare used int;
begin
  delete from public.app_limits a where a.since < now() - interval '1 day';
  insert into public.app_limits as a (k, n, since) values (app_limit.k, 1, now())
    on conflict on constraint app_limits_pkey do update set
      n = case when a.since < now() - make_interval(mins => app_limit.mins) then 1 else a.n + 1 end,
      since = case when a.since < now() - make_interval(mins => app_limit.mins) then now() else a.since end
    returning a.n into used;
  return used <= lim;
end $$;

-- ============ 7. who may call the functions ============
revoke execute on function public.app_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.app_limit(text, int, int) to service_role;
revoke execute on function public.app_guard_message(), public.app_guard_note(), public.app_guard_friend(), public.app_guard_trainer(),
  public.app_unbump_conv(), public.app_keep_owner(), public.app_bump_conv() from public, anon, authenticated;
revoke execute on function public.app_can_see(uuid), public.app_find_user(text), public.app_client_state(uuid), public.app_file_count(text),
  public.app_are_friends(uuid, uuid), public.app_trains(uuid, uuid), public.app_linked(uuid, uuid), public.app_member(uuid, uuid), public.app_can_post(uuid, uuid), public.app_is_trainer(uuid),
  public.app_open_chat(uuid), public.app_new_group(text, uuid[]), public.app_group_add(uuid, uuid), public.app_group_rename(uuid, text) from public, anon;
grant execute on function public.app_can_see(uuid), public.app_find_user(text), public.app_client_state(uuid), public.app_file_count(text),
  public.app_are_friends(uuid, uuid), public.app_trains(uuid, uuid), public.app_linked(uuid, uuid), public.app_member(uuid, uuid), public.app_can_post(uuid, uuid), public.app_is_trainer(uuid),
  public.app_open_chat(uuid), public.app_new_group(text, uuid[]), public.app_group_add(uuid, uuid), public.app_group_rename(uuid, text) to authenticated;

-- ============ 8. live updates ============
-- the app doesn't listen to membership changes, and "someone left" events can't be limited to the people in that chat
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_members') then
    alter publication supabase_realtime drop table public.app_members; end if;
end $$;

commit;
