// Supabase Edge Function "login": sign in with a username and password. (Emails go straight to Supabase, not through here.)
// The username → email lookup happens here on the server, so nobody's email is ever sent to a browser.
// Deploy in the Gym Public project: Edge Functions → Deploy a new function → Via Editor → name it "login" → paste this file.
// In the function's settings turn OFF "Verify JWT" (the app calls it before anyone is signed in).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided to every function automatically.
// Password tries are counted in app_limits (supabase-public-update-4.sql), per 15 minutes: 10 for one username from one place, 100 from one place in all,
// and 60 per username from places it has never signed in from. A place you have signed in from in the last 60 days (app_places, supabase-public-update-5.sql)
// skips that last limit, so a stranger guessing at your username can't lock you out at home or at your gym.
// Keep only ONE copy of this function deployed: a second copy under another name would be a way around the limit.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const BAD = { error: 'Invalid login credentials' }; // same answer for "no such user" and "wrong password": never reveal which

// the address is only kept as a short fingerprint made with the server's own secret, so it can't be turned back into an address
const short = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') + '|' + s)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
// have you signed in from here before? (before update 5 has been run: no)
const place = async (admin: any, k: string, remember: boolean) => { const { data, error } = await admin.rpc('app_place', { k, remember }); if (error) console.error('app_place', error.message); return !error && data === true; };
// one more try for k: still within the limit? (before update 4 has been run there is no counter, so everyone is let through as before)
const allowed = async (admin: any, k: string, lim: number, mins: number) => { const { data, error } = await admin.rpc('app_limit', { k, lim, mins }); if (error) console.error('app_limit', error.message); return error ? true : data !== false; };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let login = '', password = '';
  try { const b = await req.json(); login = String(b.login ?? '').trim().toLowerCase(); password = String(b.password ?? ''); } catch { return json(BAD, 400); }
  if (!login || !password || login.length > 254 || password.length > 200) return json(BAD, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  if (!/^[a-z0-9_.]{3,20}$/.test(login)) return json(BAD, 400);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: prof } = await admin.from('app_profiles').select('id').eq('username', login).maybeSingle();
  if (!prof) return json(BAD, 400);
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  const here = await short(ip), from = 'login:' + login + ':' + here, all = 'login:' + login;
  if (!await allowed(admin, from, 10, 15) || !await allowed(admin, 'from:' + here, 100, 15) || (!await place(admin, from, false) && !await allowed(admin, all, 60, 15))) return json({ error: 'Too many tries. Wait 15 minutes, or sign in with your email.' }, 429);
  const { data: u } = await admin.auth.admin.getUserById(prof.id);
  if (!u?.user?.email) return json(BAD, 400);
  const email = u.user.email;
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !data.session) return json({ error: /not confirmed/i.test(error?.message ?? '') ? 'Email not confirmed' : /banned/i.test(error?.message ?? '') ? 'User is banned' : BAD.error }, 400);
  await admin.from('app_limits').delete().in('k', [from, all]); // signed in: the count starts again
  await place(admin, from, true);
  return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
});
