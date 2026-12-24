-- Stand-ins for what Supabase provides (sign-in tables, storage, roles), so Spott's database scripts can be tested on a plain Postgres.
-- Used by db-prereg.mjs and db-pro.mjs. A signed-in person is set_config('request.uid', their id) plus "set role authenticated".
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage; create schema if not exists extensions;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', banned_until timestamptz, created_at timestamptz default now());
create table auth.sessions(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, created_at timestamptz default now());
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id', nullif(current_setting('request.sid', true),'')) $$;
create schema realtime; create table realtime.messages(id bigint generated always as identity, topic text, extension text, payload jsonb); alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true),'') $$;
grant usage on schema realtime to authenticated; grant all on realtime.messages to authenticated; grant execute on function realtime.topic() to authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true),'')::uuid $$;
create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique(bucket_id,name));
create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$;
alter table storage.objects enable row level security;
create publication supabase_realtime;
grant usage on schema public, auth, storage to anon, authenticated, service_role; grant execute on all functions in schema auth, storage to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role; alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
insert into storage.buckets(id, name) values ('app-photos', 'app-photos'), ('app-avatars', 'app-avatars');
