-- Spott (Gym Public project) : update 7 : free and Pro, and coaches inviting clients.
-- Paste into the SQL editor of the GYM PUBLIC project (ref uxxdikfpazjgdipadblt). NOT the couple app's project.
-- Needs update 6 first. Safe to run more than once. Everything happens or nothing does.
-- Running this changes nothing for anybody: Pro starts SWITCHED OFF, and while it is off everyone has everything.
--   To start it:     select app_pro_switch(true);     everyone already on Spott gets their free days from that moment
--   To stop it:      select app_pro_switch(false);    everyone has everything again
--   To give Pro:     select app_give_pro('their_username', 30);     30 days, added to what they have
--   To change a limit, for example 30 free messages a day:     update app_pro_config set free_msgs = 30;
-- Prices are not in here: they come from app_prereg_config (update 6).
begin;
do $$ begin
  if to_regprocedure('public.app_checkout(uuid,text,text,uuid)') is null then raise exception 'Run supabase-public-update-6.sql first. Nothing was changed.'; end if;
end $$;

-- ============ 1. settings, and who has Pro ============
create table if not exists public.app_pro_config (
  one         boolean primary key default true check (one),   -- there is only ever one row
  is_on       boolean not null default false,
  started_at  timestamptz,                                    -- the first time it was switched on
  trial_days  int not null default 7 check (trial_days >= 0),
  free_msgs   int not null default 20 check (free_msgs >= 0), -- 1-on-1 messages a free account can send in a day
  free_weeks  int not null default 4 check (free_weeks > 0),  -- weeks of history a free account sees
  free_photos int not null default 1 check (free_photos >= 0) -- progress photos a free account can add in a month
);
insert into public.app_pro_config (one) values (true) on conflict do nothing;
create table if not exists public.app_pro (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  paid_until timestamptz,
  plan       text not null default '' check (plan in ('', 'lifter', 'lifter_coached', 'trainer', 'gift')),
  view_as    text check (view_as in ('free', 'trial', 'pro'))  -- only for people in app_admins: see Spott the way they'd see it
);
create table if not exists public.app_msg_days (user_id uuid primary key references auth.users(id) on delete cascade, day date not null, n int not null); -- one row a person: today's count
alter table public.app_pro_config enable row level security; alter table public.app_pro enable row level security; alter table public.app_msg_days enable row level security;
revoke all on public.app_pro_config, public.app_pro, public.app_msg_days from public, anon, authenticated;

create or replace function public.app_jm_day() returns date language sql stable set search_path = public as $$ select (now() at time zone 'America/Jamaica')::date; $$;
-- the owner's "see it as" choice; nobody else's row counts, whatever is in it
create or replace function public.app_pro_view(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select p.view_as from public.app_pro p join public.app_admins a on a.user_id = p.user_id where p.user_id = u; $$;
-- when someone's free days end: counted from signing up, or from the day Pro started if they were here before. A coach's start again on the day they're approved.
create or replace function public.app_trial_end(u uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select greatest(a.created_at, c.started_at, (select k.decided_at from public.app_coaches k where k.user_id = u and k.status = 'approved')) + make_interval(days => c.trial_days)
  from auth.users a cross join public.app_pro_config c where a.id = u; $$;
create or replace function public.app_has_pro(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.app_pro_view(u) is not null then public.app_pro_view(u) <> 'free'
    when not coalesce((select is_on from public.app_pro_config), false) then true
    else coalesce((select paid_until > now() from public.app_pro where user_id = u), false) or coalesce(public.app_trial_end(u) > now(), false) end; $$;

create or replace function public.app_i_have_pro() returns boolean language sql stable security definer set search_path = public as $$ select public.app_has_pro(auth.uid()); $$; -- for policies: people may only ask about themselves

-- everything the app needs to know about me. "on" is false while Pro is switched off, and then nothing else is said, prices included.
create or replace function public.app_pro_mine() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); v text; c public.app_pro_config; k public.app_prereg_config; p public.app_pro; t timestamptz; adm boolean;
begin
  if me is null then return '{"on": false}'::jsonb; end if;
  select * into c from public.app_pro_config; adm := exists (select 1 from public.app_admins where user_id = me); v := public.app_pro_view(me);
  if not c.is_on and v is null then return jsonb_build_object('on', false, 'admin', adm); end if;
  select * into k from public.app_prereg_config; select * into p from public.app_pro where user_id = me;
  t := case v when 'trial' then now() + interval '5 days' when 'free' then now() - interval '1 minute' else public.app_trial_end(me) end;
  return jsonb_build_object('on', true, 'admin', adm, 'live', c.is_on, 'view', v, 'pro', public.app_has_pro(me),
    'paid_until', case when v = 'pro' then now() + interval '30 days' when v is null then p.paid_until end, 'plan', p.plan, 'trial_end', t, 'days', c.trial_days, 'now', now(),
    'msgs', c.free_msgs, 'weeks', c.free_weeks, 'photos', c.free_photos, 'sent', coalesce((select n from public.app_msg_days where user_id = me and day = public.app_jm_day()), 0),
    'price', jsonb_build_object('lifter', k.price_lifter, 'coached', k.price_coached, 'trainer', k.price_trainer, 'currency', k.currency));
end $$;

-- for the owner
create or replace function public.app_pro_try(v text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  insert into public.app_pro (user_id, view_as) values (auth.uid(), v) on conflict (user_id) do update set view_as = excluded.view_as;
end $$;
create or replace function public.app_pro_switch(turn_on boolean) returns text
language sql security definer set search_path = public as $$
  update public.app_pro_config set is_on = turn_on, started_at = case when turn_on then coalesce(started_at, now()) else started_at end
    returning case when is_on then 'Pro is ON. Free days are counted from ' || to_char(started_at, 'DD Mon YYYY') else 'Pro is OFF. Everyone has everything.' end; $$;
create or replace function public.app_give_pro(username text, days int) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid; e timestamptz;
begin
  select p.id into u from public.app_profiles p where p.username = lower(trim(leading '@' from trim(app_give_pro.username)));
  if u is null then raise exception 'Nobody on Spott is called %', app_give_pro.username; end if;
  insert into public.app_pro as p (user_id, paid_until, plan) values (u, now() + make_interval(days => app_give_pro.days), 'gift')
    on conflict (user_id) do update set paid_until = greatest(p.paid_until, now()) + make_interval(days => app_give_pro.days), plan = case when p.plan = '' or p.paid_until < now() then 'gift' else p.plan end
    returning p.paid_until into e;
  return app_give_pro.username || ' has Pro until ' || to_char(e, 'DD Mon YYYY');
end $$;

-- ============ 2. messages: 20 a day to friends when free, groups and coach chats with Pro ============
create or replace function public.app_pro_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare used int; k text;
begin
  if public.app_has_pro(new.sender) then return new; end if;
  select kind into k from public.app_convs where id = new.conv_id;
  if k is distinct from 'dm' then raise exception 'needs pro'; end if;
  -- a message that isn't sent after all undoes this line too, so it never costs one
  insert into public.app_msg_days as d (user_id, day, n) values (new.sender, public.app_jm_day(), 1)
    on conflict (user_id) do update set n = case when d.day = excluded.day then d.n + 1 else 1 end, day = excluded.day returning d.n into used;
  if used > (select free_msgs from public.app_pro_config) then raise exception 'daily limit'; end if;
  return new;
end $$;
drop trigger if exists app_msg_pro on public.app_messages;
create trigger app_msg_pro before insert on public.app_messages for each row execute function public.app_pro_message();
-- your own chats with friends always stay readable
create or replace function public.app_can_read(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.app_member(c, auth.uid()) and (exists (select 1 from public.app_convs where id = c and kind = 'dm') or public.app_has_pro(auth.uid())); $$;
drop policy if exists ms_read on public.app_messages;
create policy ms_read on public.app_messages for select to authenticated using (public.app_can_read(conv_id) and not public.app_i_blocked(sender));

-- a free account can be added to a group and can leave it, but can't start one, add people, make links or join by link
create or replace function public.app_need_pro() returns void
language plpgsql stable security definer set search_path = public as $$ begin if not public.app_has_pro(auth.uid()) then raise exception 'needs pro'; end if; end $$;
create or replace function public.app_new_group(title text, people uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid; p uuid;
begin
  if me is null then raise exception 'sign in'; end if;
  perform public.app_need_pro();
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
  perform public.app_need_pro();
  if (select kind from public.app_convs where id = c) <> 'group' then raise exception 'not a group'; end if;
  if (select count(*) from public.app_members where conv_id = c) >= 100 then raise exception 'group full'; end if;
  insert into public.app_members (conv_id, user_id) values (c, p) on conflict do nothing;
end $$;
create or replace function public.app_group_link(c uuid, fresh boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  if not public.app_member(c, auth.uid()) then raise exception 'not allowed'; end if;
  perform public.app_need_pro();
  select invite into tok from public.app_convs where id = c and kind = 'group';
  if not found then raise exception 'not a group'; end if;
  if tok is null or fresh then
    tok := replace(gen_random_uuid()::text, '-', '');
    update public.app_convs set invite = tok where id = c;
  end if;
  return tok;
end $$;
create or replace function public.app_group_join(tok text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid;
begin
  if me is null then raise exception 'sign in'; end if;
  if tok is null or tok !~ '^[0-9a-f]{32}$' then raise exception 'bad link'; end if;
  select id into c from public.app_convs where invite = tok and kind = 'group';
  if c is null then raise exception 'bad link'; end if;
  if exists (select 1 from public.app_members where conv_id = c and user_id = me) then return c; end if;
  perform public.app_need_pro();
  if (select count(*) from public.app_members where conv_id = c) >= 100 then raise exception 'group full'; end if;
  insert into public.app_members (conv_id, user_id) values (c, me) on conflict do nothing;
  return c;
end $$;

-- ============ 3. coaching: both sides need Pro ============
-- The link stays when somebody's Pro ends, it just stops counting: no reading, editing or messages, and it all comes back with Pro. The client keeps the last plan.
create or replace function public.app_trains(t uuid, c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() in (t, c) and exists (select 1 from public.app_trainers where status = 'accepted' and trainer = t and client = c) and public.app_has_pro(t) and public.app_has_pro(c); $$;
create or replace function public.app_client_state(c uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('logs', coalesce(s.data->'logs', '{}'::jsonb),
                            'photos', case when t.photos = 'yes' then coalesce(s.data->'photos', '{}'::jsonb) else '{}'::jsonb end)
  from public.app_trainers t join public.app_state s on s.user_id = t.client
  where t.trainer = auth.uid() and t.client = c and t.status = 'accepted' and public.app_trains(auth.uid(), c); $$;
drop policy if exists "app photos trainer" on storage.objects;
create policy "app photos trainer" on storage.objects for select to authenticated
  using (bucket_id = 'app-photos' and exists (select 1 from public.app_trainers t
    where t.status = 'accepted' and t.photos = 'yes' and t.trainer = auth.uid() and t.client::text = (storage.foldername(name))[1] and public.app_trains(t.trainer, t.client)));
create or replace function public.app_photos_ask(c uuid) returns void
language sql security definer set search_path = public as $$
  update public.app_trainers set photos = 'asked' where trainer = auth.uid() and client = c and status = 'accepted' and photos = 'no' and public.app_trains(auth.uid(), c); $$;
-- which of my coaching links count right now: the app greys out the others
create or replace function public.app_my_links() returns table (id bigint, live boolean)
language sql stable security definer set search_path = public as $$
  select t.id, public.app_trains(t.trainer, t.client) from public.app_trainers t where t.status = 'accepted' and auth.uid() in (t.client, t.trainer); $$;

-- starting a challenge needs Pro; joining one, and ending one, doesn't
drop policy if exists nt_send on public.app_notes;
create policy nt_send on public.app_notes for insert to authenticated with check (
  from_id = auth.uid() and body = '' and (kind = 'challenge' or data = '{}'::jsonb) and (
    (kind in ('nudge', 'hype') and public.app_linked(auth.uid(), user_id))
    or (kind = 'challenge' and public.app_linked(auth.uid(), user_id) and (data->'off' = 'true'::jsonb or public.app_i_have_pro()))
    or (kind in ('routine', 'trainer_ok', 'photos') and public.app_trains(auth.uid(), user_id))));

-- ============ 4. coach invites ============
-- 'pending'  the client asked, the coach hasn't answered
-- 'invited'  the coach has said yes, the client hasn't answered yet or still needs Pro
-- 'accepted' connected
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'app_trainers_status_check' and pg_get_constraintdef(oid) like '%invited%') then
    alter table public.app_trainers drop constraint if exists app_trainers_status_check;
    alter table public.app_trainers add constraint app_trainers_status_check check (status in ('pending', 'invited', 'accepted'));
  end if;
end $$;
alter table public.app_trainers add column if not exists wanted boolean not null default false; -- the client said yes to this coach: connect them as soon as they have Pro, at the lower price
create table if not exists public.app_coach_links (user_id uuid primary key references auth.users(id) on delete cascade, tok text not null unique); -- each coach's invite link
alter table public.app_coach_links enable row level security;
revoke all on public.app_coach_links from public, anon, authenticated;

create or replace function public.app_guard_trainer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now(); new.photos := 'no'; new.wanted := false;
  if new.status = 'pending' and (select count(*) from public.app_trainers where client = new.client and status = 'pending') >= 5 then raise exception 'too many requests waiting'; end if;
  return new;
end $$;
-- who may move a link from one step to the next. The coach answers a request; only the client answers an invite.
create or replace function public.app_rules_accept() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = old.status then return new; end if;
  if new.status <> 'accepted' or old.status = 'accepted' then raise exception 'not allowed'; end if;
  if not public.app_coach_ok(new.trainer) then raise exception 'coach not approved'; end if;
  if old.status = 'invited' and auth.uid() = new.trainer then raise exception 'waiting for them'; end if;
  if not public.app_has_pro(new.trainer) then raise exception 'coach needs pro'; end if;
  if not public.app_has_pro(new.client) then
    if old.status = 'invited' then raise exception 'needs pro'; end if;
    new.status := 'invited'; new.wanted := true; -- they asked for this coach themselves, so Pro is all that's missing
    insert into public.app_notes (user_id, from_id, kind) values (new.client, new.trainer, 'coach_inv');
  end if;
  return new;
end $$;

create or replace function public.app_coach_can() returns text -- why I can't invite people, or empty when I can
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null or not public.app_is_trainer(auth.uid()) or public.app_suspended(auth.uid()) then 'no'
              when not public.app_coach_ok(auth.uid()) then 'approve' when not public.app_has_pro(auth.uid()) then 'pro' else '' end; $$;
create or replace function public.app_coach_invite(u text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); why text := public.app_coach_can(); p public.app_profiles; r public.app_trainers;
begin
  if why <> '' then return jsonb_build_object('error', why); end if;
  if not public.app_limit('coach:inv:' || me, 30, 1440) then return jsonb_build_object('error', 'slow'); end if;
  select * into p from public.app_profiles where username = lower(trim(u)) and id <> me and not public.app_blocked(me, id) and not public.app_suspended(id);
  if not found then return jsonb_build_object('error', 'none'); end if;
  if p.role = 'trainer' then return jsonb_build_object('error', 'coach'); end if;
  select * into r from public.app_trainers where trainer = me and client = p.id for update;
  if r.status = 'accepted' then return jsonb_build_object('error', 'have'); end if;
  if r.status = 'invited' then return jsonb_build_object('error', 'sent'); end if;
  if r.status = 'pending' then update public.app_trainers set status = 'accepted' where id = r.id returning * into r; -- they had already asked
    return jsonb_build_object('ok', r.status, 'name', p.display_name); end if;
  insert into public.app_trainers (client, trainer, status) values (p.id, me, 'invited');
  insert into public.app_notes (user_id, from_id, kind) values (p.id, me, 'coach_inv');
  return jsonb_build_object('ok', 'invited', 'name', p.display_name);
end $$;
-- one link per coach, for people who aren't on Spott yet
create or replace function public.app_coach_link(fresh boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare why text := public.app_coach_can(); t text;
begin
  if why <> '' then return jsonb_build_object('error', why); end if;
  insert into public.app_coach_links as l (user_id, tok) values (auth.uid(), replace(gen_random_uuid()::text, '-', ''))
    on conflict (user_id) do update set tok = case when app_coach_link.fresh then excluded.tok else l.tok end returning l.tok into t;
  return jsonb_build_object('tok', t);
end $$;
-- opening a coach's link leaves an invite from them, the same as being invited by username
create or replace function public.app_coach_open(tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t uuid; r public.app_trainers;
begin
  if me is null then raise exception 'sign in'; end if;
  if tok is null or tok !~ '^[0-9a-f]{32}$' or not public.app_limit('coach:open:' || me, 30, 60) then return jsonb_build_object('error', 'bad'); end if;
  select l.user_id into t from public.app_coach_links l where l.tok = app_coach_open.tok and public.app_coach_ok(l.user_id);
  if t is null or public.app_blocked(me, t) or public.app_suspended(t) or public.app_suspended(me) or not public.app_has_pro(t) then return jsonb_build_object('error', 'bad'); end if;
  if t = me then return jsonb_build_object('error', 'self'); end if;
  if public.app_is_trainer(me) then return jsonb_build_object('error', 'coach'); end if;
  select * into r from public.app_trainers where trainer = t and client = me for update;
  if r.status = 'accepted' then return jsonb_build_object('error', 'have'); end if;
  if r.id is null then insert into public.app_trainers (client, trainer, status) values (me, t, 'invited') returning * into r;
  elsif r.status = 'pending' then delete from public.app_trainers where id = r.id; insert into public.app_trainers (client, trainer, status) values (me, t, 'invited') returning * into r; end if;
  return jsonb_build_object('ok', r.id, 'coach', t);
end $$;
-- the client says yes: connected straight away with Pro, otherwise remembered as the coach they want, and connected when the payment arrives
create or replace function public.app_coach_yes(link bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r public.app_trainers;
begin
  select * into r from public.app_trainers where id = link and client = me and status = 'invited' for update;
  if not found then return jsonb_build_object('error', 'gone'); end if;
  if exists (select 1 from public.app_trainers where client = me and status = 'accepted') then return jsonb_build_object('error', 'have'); end if;
  if not public.app_coach_ok(r.trainer) or not public.app_has_pro(r.trainer) then return jsonb_build_object('error', 'coach'); end if;
  update public.app_trainers set wanted = (id = link) where client = me and wanted is distinct from (id = link);
  if not public.app_has_pro(me) then return jsonb_build_object('error', 'pro'); end if;
  update public.app_trainers set status = 'accepted', wanted = false where id = link;
  insert into public.app_notes (user_id, from_id, kind) values (r.trainer, me, 'client_new');
  return jsonb_build_object('ok', true);
end $$;
-- changed their mind: Pro without the coach, at the normal price. The invite stays.
create or replace function public.app_coach_unwant() returns void
language sql security definer set search_path = public as $$ update public.app_trainers set wanted = false where client = auth.uid() and wanted; $$;

-- ============ 5. checkout (server only, for the payment step later) ============
-- The same function as in update 6, plus: the coached price also counts for a coach they said yes to, and a payment that arrives gives a month of Pro and connects that coach.
create or replace function public.app_checkout(p_user uuid, p_act text, p_period text default 'monthly', p_pay uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.app_prereg_config; who public.app_profiles; e public.app_entitlements; r public.app_prereg; p public.app_payments; v_plan text; v_price int; v_pct int := 0; old uuid; first_use boolean := true; w public.app_trainers;
begin
  select * into who from public.app_profiles where id = p_user for update; -- one checkout at a time for each account
  if p_act = 'start' then
    if who.id is null then raise exception 'no such account'; end if;
    if p_period = 'yearly' then return jsonb_build_object('period', 'yearly', 'pct', 0); end if;
    if p_period is distinct from 'monthly' then raise exception 'bad period'; end if;
    select * into c from public.app_prereg_config;
    v_plan := case when who.role = 'trainer' then 'trainer' when exists (select 1 from public.app_trainers where client = p_user and (status = 'accepted' or (status = 'invited' and wanted and public.app_coach_ok(trainer)))) then 'lifter_coached' else 'lifter' end;
    v_price := case v_plan when 'trainer' then c.price_trainer when 'lifter_coached' then c.price_coached else c.price_lifter end;
    update public.app_payments set status = 'failed', done_at = now() where user_id = p_user and status = 'started' returning id into old;
    select * into e from public.app_entitlements where user_id = p_user;
    if found then
      select * into r from public.app_prereg where id = e.prereg_id for update;
      if r.used_at is null and not exists (select 1 from public.app_payments where user_id = p_user and status = 'paid') then v_pct := public.app_prereg_pct(public.app_prereg_friends(r.id)); end if;
    end if;
    insert into public.app_payments (user_id, plan, price, pct, amount, currency, prereg_id) values (p_user, v_plan, v_price, v_pct, round(v_price * (100 - v_pct) / 100.0), c.currency, case when v_pct > 0 then r.id end) returning * into p;
    if r.used_at is null then update public.app_entitlements set locked_pct = case when v_pct > 0 then v_pct end, locked_pay = case when v_pct > 0 then p.id end where user_id = p_user; end if;
    return jsonb_build_object('pay', p.id, 'plan', p.plan, 'period', 'monthly', 'price', p.price, 'pct', p.pct, 'amount', p.amount, 'currency', p.currency, 'replaced', old);
  end if;
  select * into p from public.app_payments where id = p_pay and user_id is not distinct from p_user for update;
  if not found then raise exception 'no such payment'; end if;
  if p_act = 'paid' then
    if p.status = 'paid' then return jsonb_build_object('ok', true, 'status', 'paid'); end if; -- payment companies often say it twice
    update public.app_payments set status = 'paid', done_at = now() where id = p.id;       -- also one that was replaced or had failed: the money did arrive
    update public.app_payments set status = 'failed', done_at = now() where user_id = p_user and status = 'started';
    if p.prereg_id is not null then
      update public.app_prereg set used_at = now() where id = p.prereg_id and used_at is null; first_use := found;
      if first_use then update public.app_entitlements set locked_pct = p.pct, locked_pay = p.id where prereg_id = p.prereg_id; end if;
    end if;
    if who.id is not null then
      insert into public.app_pro as x (user_id, paid_until, plan) values (p_user, now() + interval '1 month', p.plan)
        on conflict (user_id) do update set paid_until = greatest(x.paid_until, now()) + interval '1 month', plan = excluded.plan;
      select * into w from public.app_trainers where client = p_user and status = 'invited' and wanted for update;
      if w.id is not null and not exists (select 1 from public.app_trainers where client = p_user and status = 'accepted') and public.app_coach_ok(w.trainer) and public.app_has_pro(w.trainer) and public.app_has_pro(p_user) then
        update public.app_trainers set status = 'accepted', wanted = false where id = w.id;
        insert into public.app_notes (user_id, from_id, kind) values (w.trainer, p_user, 'client_new'), (p_user, w.trainer, 'trainer_ok');
      end if;
    end if;
    return jsonb_build_object('ok', true, 'status', 'paid', 'repeat', not first_use); -- repeat: this code had already been used on another payment, so look into a refund
  elsif p_act = 'failed' then
    if p.status = 'paid' then return jsonb_build_object('ok', false, 'status', 'paid'); end if;
    update public.app_payments set status = 'failed', done_at = coalesce(done_at, now()) where id = p.id;
    update public.app_entitlements set locked_pct = null, locked_pay = null where locked_pay = p.id;
    return jsonb_build_object('ok', true, 'status', 'failed');
  end if;
  raise exception 'bad action';
end $$;

-- ============ 6. who may call the functions ============
do $$ declare f text; begin
  -- nobody: used inside other functions, or run by the owner in this editor
  foreach f in array array['app_jm_day()', 'app_pro_view(uuid)', 'app_trial_end(uuid)', 'app_has_pro(uuid)', 'app_pro_switch(boolean)', 'app_give_pro(text,int)', 'app_pro_message()', 'app_need_pro()', 'app_coach_can()',
    'app_guard_trainer()', 'app_rules_accept()', 'app_checkout(uuid,text,text,uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); end loop;
  grant execute on function public.app_checkout(uuid, text, text, uuid) to service_role;
  foreach f in array array['app_i_have_pro()', 'app_pro_mine()', 'app_pro_try(text)', 'app_can_read(uuid)', 'app_my_links()', 'app_coach_invite(text)', 'app_coach_link(boolean)', 'app_coach_open(text)', 'app_coach_yes(bigint)', 'app_coach_unwant()',
    'app_trains(uuid,uuid)', 'app_client_state(uuid)', 'app_photos_ask(uuid)', 'app_new_group(text,uuid[])', 'app_group_add(uuid,uuid)', 'app_group_link(uuid,boolean)', 'app_group_join(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f); end loop;
end $$;

commit;
