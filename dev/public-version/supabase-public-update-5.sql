-- Spott (Gym Public project) : update 5 : blocking, reporting, word filter, deleting your account, coach approval.
-- Paste into the SQL editor of the GYM PUBLIC project (ref uxxdikfpazjgdipadblt). NOT the couple app's project.
-- BEFORE YOU RUN IT: put your own Spott username in the line marked with an arrow in part 1. That account gets the "Spott admin" card
-- (approve coaches, read reports). Change it in the SQL editor only, not in this file: the repository is public.
-- Needs update 4 first. Safe to run more than once. If update 4 is ever run again, run this one again after it.
-- Everything happens or nothing does: if any line fails, no change is kept.
begin;
do $$ begin
  if to_regprocedure('public.app_limit(text,integer,integer)') is null then raise exception 'Run supabase-public-update-4.sql first. Nothing was changed.'; end if;
end $$;

-- ============ 1. who runs Spott ============
create table if not exists public.app_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from public, anon, authenticated;
do $$
declare owner_name text := 'OWNER-USERNAME-HERE'; o uuid; -- ← your Spott username
begin
  select id into o from public.app_profiles where username = lower(trim(both ' @' from owner_name));
  if o is null then raise exception 'No Spott account has that username. Nothing was changed.'; end if;
  insert into public.app_admins (user_id) values (o) on conflict do nothing;
end $$;
create or replace function public.app_is_admin() returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from public.app_admins where user_id = auth.uid()); $$;
create or replace function public.app_suspended(u uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from auth.users where id = u and banned_until > now()); $$;

-- ============ 2. blocking ============
create table if not exists public.app_blocks (
  blocker    uuid not null references auth.users(id) on delete cascade,
  blocked    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked), check (blocker <> blocked)
);
create index if not exists app_blocks_blocked on public.app_blocks (blocked);
alter table public.app_blocks enable row level security;
revoke all on public.app_blocks from public, anon, authenticated;

-- blocked in either direction (only used inside other functions, so nobody can find out who has blocked them)
create or replace function public.app_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a)); $$;
create or replace function public.app_i_blocked(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_blocks where blocker = auth.uid() and blocked = p); $$;
create or replace function public.app_my_blocks() returns setof public.app_profiles
language sql stable security definer set search_path = public as $$
  select p.* from public.app_blocks b join public.app_profiles p on p.id = b.blocked where b.blocker = auth.uid() order by p.username; $$;
-- blocking also ends the friendship and the coach link, both ways
create or replace function public.app_block(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or p is null or p = me then raise exception 'not allowed'; end if;
  if (select count(*) from public.app_blocks where blocker = me) >= 500 then raise exception 'too many blocked people'; end if;
  insert into public.app_blocks (blocker, blocked) values (me, p) on conflict do nothing;
  delete from public.app_friends where (requester = me and addressee = p) or (requester = p and addressee = me);
  delete from public.app_trainers where (client = me and trainer = p) or (client = p and trainer = me);
  delete from public.app_notes where (user_id = me and from_id = p) or (user_id = p and from_id = me);
end $$;
create or replace function public.app_unblock(p uuid) returns void
language sql security definer set search_path = public as $$ delete from public.app_blocks where blocker = auth.uid() and blocked = p; $$;

-- neither of you can look the other up, or see the other's profile
create or replace function public.app_can_see(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (p = auth.uid() or (not public.app_blocked(auth.uid(), p) and (
    exists (select 1 from public.app_friends where (requester = auth.uid() and addressee = p) or (addressee = auth.uid() and requester = p))
    or exists (select 1 from public.app_trainers where (client = auth.uid() and trainer = p) or (trainer = auth.uid() and client = p))
    or exists (select 1 from public.app_members a join public.app_members b on b.conv_id = a.conv_id where a.user_id = auth.uid() and b.user_id = p)))); $$;
create or replace function public.app_find_user(u text) returns setof public.app_profiles
language sql stable security definer set search_path = public as $$
  select * from public.app_profiles where auth.uid() is not null and username = lower(trim(u)) and not public.app_blocked(auth.uid(), id); $$;
-- in a group you're both in, you no longer get their messages
drop policy if exists ms_read on public.app_messages;
create policy ms_read on public.app_messages for select to authenticated using (public.app_member(conv_id, auth.uid()) and not public.app_i_blocked(sender));
-- no new friend or coach requests between you
create or replace function public.app_rules_link() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid := (case when tg_table_name = 'app_friends' then to_jsonb(new)->>'requester' else to_jsonb(new)->>'client' end)::uuid;
        b uuid := (case when tg_table_name = 'app_friends' then to_jsonb(new)->>'addressee' else to_jsonb(new)->>'trainer' end)::uuid;
begin
  if public.app_blocked(a, b) or public.app_suspended(a) then raise exception 'not available'; end if;
  return new;
end $$;
drop trigger if exists app_friend_rules on public.app_friends;
create trigger app_friend_rules before insert on public.app_friends for each row execute function public.app_rules_link();
drop trigger if exists app_trainer_rules on public.app_trainers;
create trigger app_trainer_rules before insert on public.app_trainers for each row execute function public.app_rules_link();

-- ============ 3. word filter ============
-- Slurs and "kill yourself" are starred out everywhere; ordinary swearing only in names. To add a word (lower case), run for example:
--   insert into app_words (word, everywhere) values ('theword', true);
create table if not exists public.app_words (word text primary key, everywhere boolean not null default true);
alter table public.app_words enable row level security;
revoke all on public.app_words from public, anon, authenticated;
insert into public.app_words (word, everywhere) select unnest(string_to_array(convert_from(decode('bmlnZ2VyIG5pZ2dlcnMgZmFnZ290IGZhZ2dvdHMga2lrZSBraWtlcyBzcGljIHNwaWNzIHdldGJhY2sgd2V0YmFja3MgZ29vayBnb29rcyByYWdoZWFkIHJhZ2hlYWRzIHRvd2VsaGVhZCB0b3dlbGhlYWRzIHNhbmRuaWdnZXIgYmF0dHltYW4gYmF0dHlib3kgYmF0dHlid295IGNoaWNoaW1hbiBreXM=', 'base64'), 'utf8'), ' ')), true on conflict do nothing;
insert into public.app_words (word, everywhere) select unnest(string_to_array(convert_from(decode('ZnVjayBmdWNrZXIgZnVja2luZyBtb3RoZXJmdWNrZXIgY3VudCBiaXRjaCB3aG9yZSBzbHV0IG5pZ2dhIGNvY2sgcHVzc3kgcGVuaXMgcmFwZSByYXBpc3QgaGl0bGVyIG5hemkgY2hpbmsgY29vbiByZXRhcmQgdHJhbm55IHBha2kgcG9ybiBidW1ib2NsYWF0IGJvbWJvY2xhYXQgYnVtYmFjbGFhdCBibG9vZGNsYWF0IHB1c3N5Y2xhYXQ=', 'base64'), 'utf8'), ' ')), false on conflict do nothing;
-- one word: also catches 0 for o, 3 for e, stretched letters and a plural s
create or replace function public.app_word_bad(w text, in_name boolean) returns boolean
language sql stable security definer set search_path = public as $$
  with n as (select translate(lower(w), '013457@$!', 'oieastasi') as x),
       f as (select x from n union select regexp_replace(x, '(.)\1{2,}', '\1\1', 'g') from n union select regexp_replace(x, '(.)\1{2,}', '\1', 'g') from n)
  select exists (select 1 from f join public.app_words b on (b.everywhere or in_name)
    and (f.x = b.word or f.x = b.word || 's' or (in_name and b.everywhere and length(b.word) >= 6 and position(b.word in f.x) > 0))); $$;
create or replace function public.app_mask(t text, in_name boolean) returns text
language plpgsql stable security definer set search_path = public as $$
declare w text; o text := t;
begin
  if t is null or t = '' then return t; end if;
  for w in select distinct rtrim(m[1], '!') from regexp_matches(left(t, 5000), '([[:alnum:]@$!]+)', 'g') m loop
    if w <> '' and public.app_word_bad(w, in_name) then o := replace(o, w, left(w, 1) || repeat('*', least(length(w) - 1, 8))); end if;
  end loop;
  return o;
end $$;
create or replace function public.app_name_bad(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.app_mask(translate(lower(u), '_.', '  '), true) <> translate(lower(u), '_.', '  ') or public.app_word_bad(translate(lower(u), '_.', ''), true); $$;
create or replace function public.app_username_free(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(u) ~ '^[a-z0-9_.]{3,20}$' and not exists (select 1 from public.app_profiles where username = lower(u)) and not public.app_name_bad(u); $$;
create or replace function public.app_rules_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and public.app_name_bad(new.username) then raise exception 'username not allowed'; end if;
  new.display_name := public.app_mask(new.display_name, true); new.bio := public.app_mask(new.bio, true);
  return new;
end $$;
drop trigger if exists app_profile_rules on public.app_profiles;
create trigger app_profile_rules before insert or update of display_name, bio on public.app_profiles for each row execute function public.app_rules_profile();
create or replace function public.app_rules_group() returns trigger
language plpgsql security definer set search_path = public as $$ begin new.title := public.app_mask(new.title, true); return new; end $$;
drop trigger if exists app_group_rules on public.app_convs;
create trigger app_group_rules before insert or update of title on public.app_convs for each row execute function public.app_rules_group();
create or replace function public.app_rules_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.app_suspended(new.sender) then raise exception 'not available'; end if;
  new.body := public.app_mask(new.body, false); return new;
end $$;
drop trigger if exists app_msg_rules on public.app_messages;
create trigger app_msg_rules before insert on public.app_messages for each row execute function public.app_rules_message();

-- ============ 4. reporting ============
create table if not exists public.app_reports (
  id         bigint generated always as identity primary key,
  reporter   uuid references auth.users(id) on delete set null,
  about      uuid not null references auth.users(id) on delete cascade,
  msg_id     bigint,                       -- the message it's about, if it is about one
  said       text not null default '',     -- what that message said when it was reported
  why        text not null check (why in ('harassment', 'hate', 'sexual', 'threat', 'spam', 'other')),
  note       text not null default '' check (char_length(note) <= 500),
  status     text not null default 'open' check (status in ('open', 'done')),
  outcome    text not null default '',
  created_at timestamptz not null default now(),
  done_at    timestamptz
);
create index if not exists app_reports_open on public.app_reports (id) where status = 'open';
alter table public.app_reports enable row level security;
revoke all on public.app_reports from public, anon, authenticated;
-- tells everyone who runs Spott that something is waiting
create or replace function public.app_tell_admins(k text) returns void
language sql security definer set search_path = public as $$
  insert into public.app_notes (user_id, from_id, kind) select a.user_id, a.user_id, k from public.app_admins a
    where not exists (select 1 from public.app_notes n where n.user_id = a.user_id and n.kind = k and not n.read); $$;
create or replace function public.app_report(p uuid, msg bigint, why text, note text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text := '';
begin
  if me is null or p is null or p = me or not (public.app_can_see(p) or public.app_i_blocked(p)) then raise exception 'not allowed'; end if;
  if (select count(*) from public.app_reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 20 then raise exception 'too many reports today'; end if;
  if msg is not null then
    select coalesce(m.body, '') into t from public.app_messages m where m.id = msg and m.sender = p and public.app_member(m.conv_id, me);
    if not found then raise exception 'not allowed'; end if;
  end if;
  insert into public.app_reports (reporter, about, msg_id, said, why, note) values (me, p, msg, t, app_report.why, left(coalesce(app_report.note, ''), 500));
  perform public.app_tell_admins('report');
end $$;

-- ============ 5. coach approval ============
create table if not exists public.app_coaches (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  gym        text not null default '' check (char_length(gym) <= 100),
  cert       text not null default '' check (char_length(cert) <= 200),
  about      text not null default '' check (char_length(about) <= 600),
  asked_at   timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.app_coaches enable row level security;
revoke all on public.app_coaches from public, anon, authenticated;
grant select on public.app_coaches to authenticated;
drop policy if exists co_read on public.app_coaches;
create policy co_read on public.app_coaches for select to authenticated using (user_id = auth.uid());
-- coaches who already have clients keep them, and count as approved
insert into public.app_coaches (user_id, status, decided_at) select distinct trainer, 'approved', now() from public.app_trainers where status = 'accepted' on conflict do nothing;
create or replace function public.app_coach_ok(u uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from public.app_coaches where user_id = u and status = 'approved'); $$;
create or replace function public.app_coach_apply(gym text, cert text, about text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.app_is_trainer(me) then raise exception 'not allowed'; end if;
  if public.app_coach_ok(me) then return; end if;
  if char_length(trim(coalesce(app_coach_apply.about, ''))) < 10 then raise exception 'tell us more'; end if;
  insert into public.app_coaches as c (user_id, gym, cert, about) values (me, left(trim(coalesce(app_coach_apply.gym, '')), 100), left(trim(coalesce(app_coach_apply.cert, '')), 200), left(trim(app_coach_apply.about), 600))
    on conflict on constraint app_coaches_pkey do update set status = 'pending', gym = excluded.gym, cert = excluded.cert, about = excluded.about, asked_at = now(), decided_at = null;
  perform public.app_tell_admins('coach_ask');
end $$;
-- a coach who hasn't been approved can't accept clients
create or replace function public.app_rules_accept() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status <> 'accepted' and not public.app_coach_ok(new.trainer) then raise exception 'coach not approved'; end if;
  return new;
end $$;
drop trigger if exists app_trainer_accept on public.app_trainers;
create trigger app_trainer_accept before update on public.app_trainers for each row execute function public.app_rules_accept();

-- ============ 6. the admin card ============
create or replace function public.app_admin_inbox() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'reports', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]'::jsonb) from (
      select r.id, r.why, r.note, r.said, r.msg_id, r.created_at, r.about, a.username as name, b.username as by_name
      from public.app_reports r join public.app_profiles a on a.id = r.about left join public.app_profiles b on b.id = r.reporter where r.status = 'open' order by r.id limit 50) x),
    'coaches', (select coalesce(jsonb_agg(to_jsonb(x) order by x.asked_at), '[]'::jsonb) from (
      select c.user_id, c.gym, c.cert, c.about, c.asked_at, p.username as name from public.app_coaches c join public.app_profiles p on p.id = c.user_id where c.status = 'pending' order by c.asked_at limit 50) x),
    'suspended', (select coalesce(jsonb_agg(to_jsonb(x) order by x.name), '[]'::jsonb) from (
      select p.id, p.username as name from auth.users u join public.app_profiles p on p.id = u.id where u.banned_until > now() limit 100) x));
end $$;
create or replace function public.app_admin_coach(p uuid, ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  update public.app_coaches set status = case when ok then 'approved' else 'declined' end, decided_at = now() where user_id = p;
  if not found then raise exception 'no such coach'; end if;
  insert into public.app_notes (user_id, from_id, kind) values (p, p, case when ok then 'coach_ok' else 'coach_no' end); -- from the coach's own account, so it doesn't show who decided
end $$;
-- suspending signs them out everywhere and stops them signing in; it can be lifted again
create or replace function public.app_admin_suspend(p uuid, stop boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.app_is_admin() or exists (select 1 from public.app_admins where user_id = p) then raise exception 'not allowed'; end if;
  update auth.users set banned_until = case when stop then now() + interval '100 years' end where id = p;
  if stop then delete from auth.sessions where user_id = p; end if;
end $$;
-- act: 'none' (nothing wrong), 'delete' (remove the message), 'photo' (remove their profile picture), 'suspend'
create or replace function public.app_admin_report(r bigint, act text) returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  if act is null or act not in ('none', 'delete', 'photo', 'suspend') then raise exception 'bad action'; end if;
  select * into x from public.app_reports where id = r; if not found then raise exception 'no such report'; end if;
  if act = 'delete' then delete from public.app_messages where id = x.msg_id and sender = x.about;
  elsif act = 'photo' then update public.app_profiles set avatar = '' where id = x.about;
  elsif act = 'suspend' then perform public.app_admin_suspend(x.about, true); end if;
  update public.app_reports set status = 'done', outcome = act, done_at = now() where id = r or (act = 'suspend' and about = x.about and status = 'open');
end $$;

-- ============ 7. deleting your account ============
-- The app asks for the password again first (that makes a new sign-in, which is what "in the last 10 minutes" checks) and removes the files.
create or replace function public.app_delete_me() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in'; end if;
  if not exists (select 1 from auth.sessions s where s.id = nullif(auth.jwt()->>'session_id', '')::uuid and s.user_id = me and s.created_at > now() - interval '10 minutes')
    then raise exception 'sign in again first'; end if;
  if exists (select 1 from storage.objects o where o.bucket_id in ('app-photos', 'app-avatars') and o.name like me::text || '/%') then raise exception 'files left'; end if;
  -- private chats go for both people; groups stay for the others, and go if nobody is left
  delete from public.app_convs v where exists (select 1 from public.app_members m where m.conv_id = v.id and m.user_id = me)
    and (v.kind <> 'group' or not exists (select 1 from public.app_members m where m.conv_id = v.id and m.user_id <> me));
  delete from auth.users where id = me; -- everything else is tied to this row and goes with it
end $$;

-- ============ 8. places you normally sign in from (used only by the login function) ============
create table if not exists public.app_places (k text primary key, at timestamptz not null default now());
alter table public.app_places enable row level security;
revoke all on public.app_places from public, anon, authenticated;
grant select, insert, update, delete on public.app_places to service_role;
create or replace function public.app_place(k text, remember boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.app_places a where a.at < now() - interval '60 days';
  if remember then insert into public.app_places as a (k, at) values (app_place.k, now()) on conflict on constraint app_places_pkey do update set at = now(); return true; end if;
  return exists (select 1 from public.app_places a where a.k = app_place.k);
end $$;

-- ============ 9. who may call the functions ============
do $$ declare f text; begin
  foreach f in array array['app_suspended(uuid)', 'app_blocked(uuid,uuid)', 'app_word_bad(text,boolean)', 'app_mask(text,boolean)', 'app_name_bad(text)', 'app_tell_admins(text)', 'app_coach_ok(uuid)', 'app_place(text,boolean)',
    'app_rules_link()', 'app_rules_profile()', 'app_rules_group()', 'app_rules_message()', 'app_rules_accept()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); end loop;
  foreach f in array array['app_is_admin()', 'app_i_blocked(uuid)', 'app_my_blocks()', 'app_block(uuid)', 'app_unblock(uuid)', 'app_report(uuid,bigint,text,text)', 'app_coach_apply(text,text,text)', 'app_delete_me()',
    'app_admin_inbox()', 'app_admin_coach(uuid,boolean)', 'app_admin_suspend(uuid,boolean)', 'app_admin_report(bigint,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f); end loop;
end $$;
grant execute on function public.app_place(text, boolean) to service_role;

commit;
