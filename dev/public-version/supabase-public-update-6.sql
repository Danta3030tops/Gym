-- Spott (Gym Public project) : update 6 : preregister codes, referrals and the discount on the first month.
-- Paste into the SQL editor of the GYM PUBLIC project (ref uxxdikfpazjgdipadblt). NOT the couple app's project.
-- BEFORE YOU RUN IT: fill in the four lines marked with an arrow in part 1 (your prices and discount steps).
-- Change them in the SQL editor only, not in this file: the repository is public.
-- Needs update 5 first. Safe to run more than once (it keeps the settings and everyone who has registered).
-- Everything happens or nothing does: if any line fails, no change is kept.
-- The other half is the edge function "preregister". The steps for both are in dev/public-version/PREREGISTER.md.
begin;
do $$ begin
  if to_regprocedure('public.app_is_admin()') is null or to_regprocedure('public.app_limit(text,integer,integer)') is null then
    raise exception 'Run supabase-public-update-5.sql first. Nothing was changed.'; end if;
end $$;

-- ============ 1. settings: the one place for prices, discount steps and expiry ============
create table if not exists public.app_prereg_config (
  one           boolean primary key default true check (one),        -- there is only ever one row
  price_lifter  int not null check (price_lifter > 0),               -- a month, in whole dollars
  price_coached int not null check (price_coached > 0),              -- a lifter who has a coach on Spott
  price_trainer int not null check (price_trainer > 0),
  currency      text not null default 'JMD',
  steps         int[] not null check (cardinality(steps) > 0 and 0 <= all (steps) and 100 >= all (steps)), -- percent off with 0 friends, 1 friend, 2 friends...; the last one is the maximum
  expire_days   int not null default 30 check (expire_days > 0),     -- codes can be redeemed until this many days after launch_date
  launch_date   date,                                                -- empty: codes don't expire yet
  site          text not null default '' check (site = '' or site ~ '^https?://[^\s?#]+[^/\s?#]$'), -- the preregister page's address, no slash at the end; empty: nobody can register yet
  salt          text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')  -- for scrambling internet addresses
);
alter table public.app_prereg_config enable row level security;
revoke all on public.app_prereg_config from public, anon, authenticated;
do $$
declare
  lifter  text := 'LIFTER-PRICE-HERE';             -- ← a lifter's monthly price, numbers only
  coached text := 'LIFTER-WITH-COACH-PRICE-HERE';  -- ← a lifter with a coach
  trainer text := 'TRAINER-PRICE-HERE';            -- ← a trainer
  steps   text := 'DISCOUNT-STEPS-HERE';           -- ← percent off for 0 friends, 1 friend, 2 or more, for example 10, 20, 30
begin
  if exists (select 1 from public.app_prereg_config) then return; end if; -- run before: keep what's saved
  if lifter !~ '^\d{1,7}$' or coached !~ '^\d{1,7}$' or trainer !~ '^\d{1,7}$' or steps !~ '^\s*\d{1,3}(\s*,\s*\d{1,3})*\s*$' then
    raise exception 'Fill in the four lines marked with an arrow in part 1 first. Nothing was changed.'; end if;
  insert into public.app_prereg_config (price_lifter, price_coached, price_trainer, steps) values (lifter::int, coached::int, trainer::int, regexp_split_to_array(btrim(steps), '\s*,\s*')::int[]);
end $$;
-- To change something later, run a line like one of these:
--   update app_prereg_config set site = 'https://your-domain/preregister';
--   update app_prereg_config set launch_date = '2027-02-01';

-- ============ 2. small helpers ============
-- random letters and numbers without 0 O 1 I L. gen_random_uuid() is the database's secure generator; bytes 6 and 8 are partly fixed, so they're skipped,
-- and bytes of 248 and up are thrown away so every character is equally likely.
create or replace function public.app_prereg_rand(n int) returns text
language plpgsql volatile security definer set search_path = public as $$
declare abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; o text := ''; b bytea; i int;
begin
  while length(o) < n loop
    b := uuid_send(gen_random_uuid());
    foreach i in array array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15] loop
      if length(o) < n and get_byte(b, i) < 248 then o := o || substr(abc, get_byte(b, i) % 31 + 1, 1); end if;
    end loop;
  end loop;
  return o;
end $$;
-- one mailbox, one key: small letters, no +tag, and for Gmail no dots
create or replace function public.app_prereg_key(e text) returns text
language sql immutable security definer set search_path = public as $$
  select case when d in ('gmail.com', 'googlemail.com') then replace(l, '.', '') || '@gmail.com' else l || '@' || d end
  from (select split_part(split_part(x, '@', 1), '+', 1) as l, split_part(x, '@', 2) as d from (select lower(btrim(e, E' \t\r\n')) as x) a) b; $$;
-- internet addresses and phones are only kept as a short fingerprint that can't be turned back
create or replace function public.app_prereg_hash(x text) returns text
language sql stable security definer set search_path = public as $$
  select case when coalesce(btrim(x), '') <> '' then left(encode(sha256(convert_to(salt || '|' || btrim(x), 'utf8')), 'hex'), 20) end from public.app_prereg_config; $$;
create or replace function public.app_prereg_expired() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((now() at time zone 'America/Jamaica')::date > launch_date + expire_days, false) from public.app_prereg_config; $$;
create or replace function public.app_prereg_pct(friends int) returns int
language sql stable security definer set search_path = public as $$ select steps[least(greatest(friends, 0), cardinality(steps) - 1) + 1] from public.app_prereg_config; $$;

-- ============ 3. who has registered ============
create table if not exists public.app_prereg (
  id             uuid primary key default gen_random_uuid(),
  email          text not null,                      -- where their emails go
  email_key      text not null unique,               -- the same mailbox always gives the same key, so one code each
  role           text not null check (role in ('lifter', 'coach')),
  news           boolean not null default false,     -- ticked "send me launch news"
  code           text unique check (code ~ '^SPOTT-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$'),
  confirm_t      text not null unique default replace(gen_random_uuid()::text, '-', ''), -- private links, only ever sent to their own email
  status_t       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  unsub_t        text not null unique default replace(gen_random_uuid()::text, '-', ''),
  ref_t          text unique,                        -- goes in the link they share; has nothing to do with the code
  referred_by    uuid references public.app_prereg(id) on delete set null,
  ref_checked_at timestamptz,                        -- you looked at a flagged referral and kept it
  ref_removed_at timestamptz,                        -- you removed it as fake: it no longer counts
  ips            text[] not null default '{}',       -- fingerprints, see app_prereg_hash
  devs           text[] not null default '{}',
  created_at     timestamptz not null default now(),
  confirmed_at   timestamptz,
  redeemed_by    uuid unique references auth.users(id) on delete set null, -- deleting the account empties this...
  redeemed_at    timestamptz,                        -- ...but this stays, so the code can't be used again
  used_at        timestamptz,                        -- the discounted payment went through
  check (referred_by <> id), check ((code is null) = (confirmed_at is null)), check ((ref_t is null) = (confirmed_at is null)),
  check (redeemed_at is null or confirmed_at is not null), check (redeemed_by is null or redeemed_at is not null), check (used_at is null or redeemed_at is not null)
);
create index if not exists app_prereg_by on public.app_prereg (referred_by) where referred_by is not null;
alter table public.app_prereg enable row level security;
revoke all on public.app_prereg from public, anon, authenticated;

-- the discount saved on an account
create table if not exists public.app_entitlements (
  user_id    uuid primary key references auth.users(id) on delete cascade,            -- one code per account
  prereg_id  uuid not null unique references public.app_prereg(id) on delete cascade, -- one account per code
  granted_at timestamptz not null default now(),
  locked_pct int,                                    -- set when the first payment starts, emptied again if it fails
  locked_pay uuid
);
alter table public.app_entitlements enable row level security;
revoke all on public.app_entitlements from public, anon, authenticated;

create table if not exists public.app_payments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete set null,
  plan       text not null check (plan in ('lifter', 'lifter_coached', 'trainer')),
  price      int not null,                           -- the full monthly price
  pct        int not null default 0 check (pct between 0 and 100),
  amount     int not null,                           -- what they pay
  currency   text not null,
  prereg_id  uuid references public.app_prereg(id) on delete set null, -- the code that gave the discount
  status     text not null default 'started' check (status in ('started', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  done_at    timestamptz
);
create unique index if not exists app_payments_open on public.app_payments (user_id) where status = 'started';
create index if not exists app_payments_user on public.app_payments (user_id);
alter table public.app_payments enable row level security;
revoke all on public.app_payments from public, anon, authenticated;

create or replace function public.app_prereg_friends(p uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.app_prereg where referred_by = p and confirmed_at is not null and ref_removed_at is null; $$;
-- where someone stands: percent, friends, and how many more friends to the next step
create or replace function public.app_prereg_view(p uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n int := public.app_prereg_friends(p); st int[]; pct int; lock int; i int; r public.app_prereg;
begin
  select steps into st from public.app_prereg_config; select * into r from public.app_prereg where id = p; select locked_pct into lock from public.app_entitlements where prereg_id = p;
  pct := coalesce(lock, public.app_prereg_pct(n)); i := n;
  while lock is null and i < cardinality(st) - 1 and st[i + 1] <= pct loop i := i + 1; end loop;
  return jsonb_build_object('pct', pct, 'friends', n, 'steps', to_jsonb(st), 'locked', lock is not null, 'redeemed', r.redeemed_at is not null, 'used', r.used_at is not null,
    'need', case when lock is null and st[i + 1] > pct then i - n end, 'next', case when lock is null and st[i + 1] > pct then st[i + 1] end);
end $$;

-- ============ 4. registering (called by the edge function only) ============
create or replace function public.app_prereg_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('steps', to_jsonb(steps), 'open', site <> '' and not public.app_prereg_expired(), 'closed', public.app_prereg_expired(), 'days', expire_days) from public.app_prereg_config; $$;

-- Says which email to send: 'confirm' (the link), 'code' (already confirmed: the same code again) or 'none' (that address has had 3 in the last hour).
-- The page is told the same thing every time.
create or replace function public.app_prereg_start(p_email text, p_role text, p_news boolean, p_ref text, p_ip text, p_dev text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, ''), E' \t\r\n')); k text := public.app_prereg_key(e); ip text := public.app_prereg_hash(p_ip); dev text := public.app_prereg_hash(left(p_dev, 80)); r public.app_prereg; by_id uuid; c public.app_prereg_config;
begin
  select * into c from public.app_prereg_config;
  if public.app_prereg_expired() then return jsonb_build_object('error', 'closed'); end if;
  if c.site = '' then return jsonb_build_object('error', 'soon'); end if;
  if length(e) > 254 or e !~ '^[^\s@<>"'',;:\\()\[\]]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$' or left(k, 1) = '@' then return jsonb_build_object('error', 'email'); end if;
  if p_role is null or p_role not in ('lifter', 'coach') then return jsonb_build_object('error', 'role'); end if;
  if not public.app_limit('pre:from:' || coalesce(ip, 'none'), 20, 60) then return jsonb_build_object('error', 'slow'); end if;
  insert into public.app_prereg (email, email_key, role, news) values (e, k, p_role, coalesce(p_news, false)) on conflict (email_key) do nothing;
  select * into r from public.app_prereg where email_key = k for update;
  if r.confirmed_at is null then -- after confirming, nobody who types this email in can change anything
    if r.referred_by is null and coalesce(p_ref, '') <> '' then select id into by_id from public.app_prereg where ref_t = upper(btrim(p_ref)) and id <> r.id; end if; -- the first link counts
    update public.app_prereg set role = p_role, news = coalesce(p_news, false), referred_by = coalesce(referred_by, by_id),
      ips = case when ip is null or ip = any (ips) or cardinality(ips) >= 6 then ips else ips || ip end, devs = case when dev is null or dev = any (devs) or cardinality(devs) >= 6 then devs else devs || dev end
      where id = r.id returning * into r;
  end if;
  if not public.app_limit('pre:mail:' || r.id, 3, 60) then return jsonb_build_object('send', 'none'); end if;
  if r.confirmed_at is null then return jsonb_build_object('send', 'confirm', 'to', r.email, 'site', c.site, 't', r.confirm_t, 'id', r.id); end if;
  return jsonb_build_object('send', 'code', 'to', r.email, 'site', c.site, 'code', r.code, 'status', r.status_t, 'id', r.id) || public.app_prereg_view(r.id);
end $$;

-- the Confirm button. Makes the code the first time; after that it only says where the status page is (p_again: send the same code once more).
create or replace function public.app_prereg_confirm(p_t text, p_ip text, p_dev text, p_again boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.app_prereg; b public.app_prereg; ip text := public.app_prereg_hash(p_ip); dev text := public.app_prereg_hash(left(p_dev, 80)); s text; tries int := 0; n int; up jsonb; fresh boolean := false;
begin
  select site into s from public.app_prereg_config;
  select * into r from public.app_prereg where confirm_t = coalesce(p_t, '') for update;
  if not found then return jsonb_build_object('error', 'link'); end if;
  if r.confirmed_at is null then
    if public.app_prereg_expired() then return jsonb_build_object('error', 'closed'); end if;
    loop begin -- a code or link somebody already has: pick another
      update public.app_prereg set code = 'SPOTT-' || public.app_prereg_rand(4) || '-' || public.app_prereg_rand(4), ref_t = public.app_prereg_rand(10), confirmed_at = now(),
        ips = case when ip is null or ip = any (ips) then ips else ips || ip end, devs = case when dev is null or dev = any (devs) then devs else devs || dev end
        where id = r.id returning * into r;
      exit;
    exception when unique_violation then tries := tries + 1; if tries >= 20 then raise; end if; end; end loop;
    fresh := true;
    if r.referred_by is not null then -- the friend who sent them: one at a time, so two friends confirming together are both counted
      select * into b from public.app_prereg where id = r.referred_by for update;
      n := public.app_prereg_friends(b.id);
      if b.used_at is null and public.app_prereg_pct(n) > public.app_prereg_pct(n - 1) and not exists (select 1 from public.app_entitlements where prereg_id = b.id and locked_pct is not null) then
        up := jsonb_build_object('to', b.email, 'status', b.status_t, 'id', b.id) || public.app_prereg_view(b.id); end if;
    end if;
  end if;
  return jsonb_build_object('first', fresh, 'send', fresh or (coalesce(p_again, false) and public.app_limit('pre:mail:' || r.id, 3, 60)), 'to', r.email, 'site', s, 'code', r.code, 'status', r.status_t, 'id', r.id, 'up', up) || public.app_prereg_view(r.id);
end $$;

create or replace function public.app_prereg_status(p_t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r public.app_prereg; s text;
begin
  select site into s from public.app_prereg_config; select * into r from public.app_prereg where status_t = coalesce(p_t, '') and confirmed_at is not null;
  if not found then return jsonb_build_object('error', 'link'); end if;
  return jsonb_build_object('share', s || '?ref=' || r.ref_t) || public.app_prereg_view(r.id); -- never the code: this is the page people share from
end $$;
create or replace function public.app_prereg_unsub(p_t text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.app_prereg set news = false where unsub_t = coalesce(p_t, ''); if not found then return jsonb_build_object('error', 'link'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- ============ 5. redeeming in the app ============
-- Answers instead of raising an error: an error would also undo the count of tries.
create or replace function public.app_prereg_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select public.app_prereg_view(prereg_id) || '{"has": true}' from public.app_entitlements where user_id = auth.uid()), '{"has": false}'::jsonb) || jsonb_build_object('closed', public.app_prereg_expired()); $$;
create or replace function public.app_prereg_redeem(p_email text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); h jsonb; ip text; r public.app_prereg; c text := upper(regexp_replace(left(coalesce(p_code, ''), 60), '[^A-Za-z0-9]', '', 'g'));
begin
  if me is null then raise exception 'sign in'; end if;
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then h := null; end;
  ip := public.app_prereg_hash(coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1)));
  if not public.app_limit('pre:try:' || me, 10, 60) then return jsonb_build_object('error', 'slow'); end if;
  if ip is not null and not public.app_limit('pre:tryip:' || ip, 40, 60) then return jsonb_build_object('error', 'slow'); end if;
  if public.app_suspended(me) then return jsonb_build_object('error', 'bad'); end if;
  if exists (select 1 from public.app_entitlements where user_id = me) then return jsonb_build_object('error', 'have'); end if;
  if left(c, 5) = 'SPOTT' then c := substr(c, 6); end if; c := 'SPOTT-' || left(c, 4) || '-' || substr(c, 5);
  select * into r from public.app_prereg where email_key = public.app_prereg_key(left(p_email, 254)) and code = c for update; -- anyone else redeeming this code waits here
  if not found or r.confirmed_at is null then return jsonb_build_object('error', 'bad'); end if; -- the same answer for a wrong email and a wrong code
  if r.redeemed_at is not null then return jsonb_build_object('error', 'used'); end if;
  if public.app_prereg_expired() then return jsonb_build_object('error', 'expired'); end if;
  begin insert into public.app_entitlements (user_id, prereg_id) values (me, r.id); exception when unique_violation then return jsonb_build_object('error', 'have'); end;
  update public.app_prereg set redeemed_by = me, redeemed_at = now() where id = r.id;
  return public.app_prereg_mine();
end $$;

-- ============ 6. for checkout, later (server only) ============
-- One function, three calls, made by the server that talks to the payment company, never by the app:
--   app_checkout(user, 'start')                  works out the plan and price, locks the percent, makes the payment record and returns it
--   app_checkout(user, 'paid',   'monthly', pay) after the money has arrived: the discount is now used up
--   app_checkout(user, 'failed', 'monthly', pay) it didn't go through: the percent is unlocked, and friends count again
-- Starting again replaces an unfinished payment; its id comes back as "replaced", so checkout can cancel it at the payment company.
-- A yearly plan never gets this discount and leaves it untouched for later.
create or replace function public.app_checkout(p_user uuid, p_act text, p_period text default 'monthly', p_pay uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.app_prereg_config; who public.app_profiles; e public.app_entitlements; r public.app_prereg; p public.app_payments; v_plan text; v_price int; v_pct int := 0; old uuid; first_use boolean := true;
begin
  select * into who from public.app_profiles where id = p_user for update; -- one checkout at a time for each account
  if p_act = 'start' then
    if who.id is null then raise exception 'no such account'; end if;
    if p_period = 'yearly' then return jsonb_build_object('period', 'yearly', 'pct', 0); end if;
    if p_period is distinct from 'monthly' then raise exception 'bad period'; end if;
    select * into c from public.app_prereg_config;
    v_plan := case when who.role = 'trainer' then 'trainer' when exists (select 1 from public.app_trainers where client = p_user and status = 'accepted') then 'lifter_coached' else 'lifter' end;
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
    return jsonb_build_object('ok', true, 'status', 'paid', 'repeat', not first_use); -- repeat: this code had already been used on another payment, so look into a refund
  elsif p_act = 'failed' then
    if p.status = 'paid' then return jsonb_build_object('ok', false, 'status', 'paid'); end if;
    update public.app_payments set status = 'failed', done_at = coalesce(done_at, now()) where id = p.id;
    update public.app_entitlements set locked_pct = null, locked_pay = null where locked_pay = p.id;
    return jsonb_build_object('ok', true, 'status', 'failed');
  end if;
  raise exception 'bad action';
end $$;

-- ============ 7. the admin view ============
-- a friend who shares an internet address or a phone with the person who referred them, or with another of that person's friends
create or replace function public.app_prereg_flag(p uuid) returns text
language sql stable security definer set search_path = public as $$
  select nullif(concat_ws(' and ', case when bool_or(f.devs && o.devs) then 'same phone' end, case when bool_or(f.ips && o.ips) then 'same internet' end), '')
  from public.app_prereg f join public.app_prereg o on o.id <> f.id and (o.id = f.referred_by or (o.referred_by = f.referred_by and o.confirmed_at is not null)) where f.id = p and f.referred_by is not null; $$;
create or replace function public.app_admin_prereg() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  return (select jsonb_build_object('total', count(*), 'confirmed', count(confirmed_at), 'redeemed', count(redeemed_at), 'used', count(used_at),
      'lifters', count(*) filter (where role = 'lifter'), 'coaches', count(*) filter (where role = 'coach'), 'news', count(*) filter (where news and confirmed_at is not null),
      'referrals', count(*) filter (where referred_by is not null and confirmed_at is not null and ref_removed_at is null)) from public.app_prereg)
    || (select jsonb_build_object('launch', launch_date, 'expire_days', expire_days, 'open', site <> '') from public.app_prereg_config)
    || jsonb_build_object(
    'flagged', (select coalesce(jsonb_agg(to_jsonb(x) order by x.at), '[]'::jsonb) from (
      select f.id, f.email, b.email as by_email, f.confirmed_at as at, public.app_prereg_flag(f.id) as why from public.app_prereg f join public.app_prereg b on b.id = f.referred_by
      where f.confirmed_at is not null and f.ref_removed_at is null and f.ref_checked_at is null and public.app_prereg_flag(f.id) is not null order by f.confirmed_at limit 100) x),
    'top', (select coalesce(jsonb_agg(to_jsonb(x) order by x.n desc, x.email), '[]'::jsonb) from (
      select b.email, count(*) filter (where f.ref_removed_at is null) as n, (public.app_prereg_view(b.id)->>'pct')::int as pct,
        (jsonb_agg(jsonb_build_object('id', f.id, 'email', f.email, 'at', f.confirmed_at, 'why', public.app_prereg_flag(f.id), 'removed', f.ref_removed_at is not null) order by f.confirmed_at)) as friends
      from public.app_prereg f join public.app_prereg b on b.id = f.referred_by where f.confirmed_at is not null group by b.id order by 2 desc, b.email limit 20) x));
end $$;
-- act: 'keep' (looked at it, it's fine), 'remove' (fake: stops counting) or 'restore'
create or replace function public.app_admin_prereg_ref(p uuid, act text) returns void
language plpgsql security definer set search_path = public as $$
declare f public.app_prereg;
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  if act is null or act not in ('keep', 'remove', 'restore') then raise exception 'bad action'; end if;
  select * into f from public.app_prereg where id = p and referred_by is not null for update; if not found then raise exception 'no such referral'; end if;
  perform 1 from public.app_prereg where id = f.referred_by for update; -- a payment starting right now waits, or is already locked
  update public.app_prereg set ref_checked_at = now(), ref_removed_at = case when act = 'remove' then now() when act = 'restore' then null else ref_removed_at end where id = p;
end $$;
-- everyone, for the CSV file. "unsubscribe" is filled in for people who want launch news: put it in every launch news email.
create or replace function public.app_admin_prereg_csv() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.app_is_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.registered), '[]'::jsonb) from (
    select r.email, r.role, r.news, r.created_at as registered, r.confirmed_at as confirmed, coalesce(r.code, '') as code, case when r.confirmed_at is not null then (public.app_prereg_view(r.id)->>'pct')::int end as percent,
      public.app_prereg_friends(r.id) as friends, coalesce(b.email, '') as referred_by, r.ref_removed_at is not null as referral_removed, coalesce(public.app_prereg_flag(r.id), '') as flag, r.redeemed_at as redeemed, r.used_at as used,
      case when r.news and r.confirmed_at is not null then c.site || '/unsubscribe/#t=' || r.unsub_t else '' end as unsubscribe
    from public.app_prereg r cross join public.app_prereg_config c left join public.app_prereg b on b.id = r.referred_by) x);
end $$;

-- ============ 8. who may call the functions ============
do $$ declare f text; begin
  foreach f in array array['app_prereg_rand(int)', 'app_prereg_key(text)', 'app_prereg_hash(text)', 'app_prereg_expired()', 'app_prereg_pct(int)', 'app_prereg_friends(uuid)', 'app_prereg_view(uuid)', 'app_prereg_flag(uuid)',
    'app_prereg_info()', 'app_prereg_start(text,text,boolean,text,text,text)', 'app_prereg_confirm(text,text,text,boolean)', 'app_prereg_status(text)', 'app_prereg_unsub(text)', 'app_checkout(uuid,text,text,uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); end loop;
  foreach f in array array['app_prereg_info()', 'app_prereg_start(text,text,boolean,text,text,text)', 'app_prereg_confirm(text,text,text,boolean)', 'app_prereg_status(text)', 'app_prereg_unsub(text)', 'app_checkout(uuid,text,text,uuid)'] loop
    execute format('grant execute on function public.%s to service_role', f); end loop;
  foreach f in array array['app_prereg_mine()', 'app_prereg_redeem(text,text)', 'app_admin_prereg()', 'app_admin_prereg_ref(uuid,text)', 'app_admin_prereg_csv()'] loop
    execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f); end loop;
end $$;

commit;
