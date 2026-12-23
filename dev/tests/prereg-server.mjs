/* The real preregister function (edge-preregister/index.ts) on a real Postgres engine with every Spott database script loaded, for tests. No network: Resend and Turnstile are stand-ins that keep what they're given.
   Run: node dev/tests/prereg-server.mjs <a folder where "npm i @electric-sql/pglite" was run> [port]     (smoke-prereg.py starts it by itself)
   Only for tests: it answers any SQL sent to /_sql, so it listens on this computer only. Prices are made up. */
import { createRequire, stripTypeScriptTypes } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), D = path.join(here, '../public-version/'), req = createRequire(path.join(path.resolve(process.argv[2] || '.'), 'x.js')), PORT = +(process.argv[3] || 8790);
const { PGlite } = await import(req.resolve('@electric-sql/pglite')), { pgcrypto } = await import(req.resolve('@electric-sql/pglite/contrib/pgcrypto'));
const sql = n => fs.readFileSync(D + 'supabase-public-' + n + '.sql', 'utf8'), db = new PGlite({ extensions: { pgcrypto } });
await db.exec(fs.readFileSync(path.join(here, 'db-base.sql'), 'utf8')); for (const n of ['schema', 'update-1', 'update-2', 'update-3', 'update-4']) await db.exec(sql(n));
await db.query('insert into auth.users(email,raw_user_meta_data) values ($1,$2)', ['own@x.test', { username: 'own_1', display_name: 'Own', role: 'user' }]);
await db.exec(sql('update-5').replace('OWNER-USERNAME-HERE', 'own_1')); await db.exec(sql('update-6').replace('LIFTER-PRICE-HERE', '1000').replace('LIFTER-WITH-COACH-PRICE-HERE', '599').replace('TRAINER-PRICE-HERE', '4000').replace('DISCOUNT-STEPS-HERE', '20, 30, 40'));

let queue = Promise.resolve(); const turn = f => { const r = queue.then(f, f); queue = r.catch(() => { }); return r; }; // one thing at a time on the one connection
const as = (role, uid, fn, args) => turn(async () => { // call a function the way Supabase does: as that role, with named arguments
  if (!/^app_[a-z_]+$/.test(fn)) throw new Error('bad name'); const ks = Object.keys(args || {}); await db.query("select set_config('request.uid',$1,false), set_config('request.headers',$2,false)", [uid || '', JSON.stringify({ 'x-forwarded-for': '10.9.9.9' })]); await db.exec('set role ' + role);
  try { return { data: (await db.query(`select ${fn}(${ks.map((k, i) => k + ' => $' + (i + 1)).join(', ')}) r`, ks.map(k => args[k]))).rows[0].r, error: null }; } catch (e) { return { data: null, error: { message: e.message, code: e.code } }; } finally { await db.exec('reset role'); } });
const T = { mails: [], human: true, mail: true, keys: { RESEND_API_KEY: 'k', MAIL_FROM: 'Spott <hello@spott.test>', MAIL_REPLY_TO: 'help@spott.test', TURNSTILE_SECRET_KEY: 't', SUPABASE_URL: 'x', SUPABASE_SERVICE_ROLE_KEY: 'x' } }; let handler = null;
globalThis.Deno = { env: { get: k => T.keys[k] }, serve: f => { handler = f; } };
globalThis.__client = () => ({ rpc: (fn, args) => as('service_role', '', fn, args) });
globalThis.fetch = async (u, o) => { u = String(u);
  if (u.startsWith('https://challenges.cloudflare.com/')) return new Response(JSON.stringify({ success: T.human && o.body.get('response') === 'person' && o.body.get('secret') === 't' }));
  if (u === 'https://api.resend.com/emails') { if (!T.mail) return new Response('{"message":"down"}', { status: 500 }); T.mails.push(JSON.parse(o.body)); return new Response('{"id":"1"}'); }
  throw new Error('no network in tests: ' + u); };
const src = stripTypeScriptTypes(fs.readFileSync(D + 'edge-preregister/index.ts', 'utf8')).replace(/import \{ createClient \}[^\n]*\n/, 'const createClient = globalThis.__client;\n'); await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

http.createServer(async (rq, rs) => {
  const body = await new Promise(r => { let s = ''; rq.on('data', c => { s += c; }); rq.on('end', () => r(s)); }), out = (v, st = 200) => { rs.writeHead(st, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }); rs.end(JSON.stringify(v)); };
  try {
    if (rq.url === '/fn') { const r = await handler(new Request('http://x/', { method: rq.method, headers: { 'x-forwarded-for': rq.headers['x-test-ip'] || '1.2.3.4', 'content-type': 'application/json' }, body: rq.method === 'POST' ? body : undefined })); rs.writeHead(r.status, Object.fromEntries(r.headers)); return rs.end(await r.text()); }
    if (rq.method === 'OPTIONS') return out({}); const j = body ? JSON.parse(body) : {};
    if (rq.url === '/_mails') return out(T.mails); if (rq.url === '/_set') { const { keys, ...more } = j; Object.assign(T, more); Object.assign(T.keys, keys || {}); return out({}); }
    if (rq.url === '/_sql') return out(await turn(async () => (await db.query(j.q, j.p || [])).rows));
    if (rq.url === '/_rpc') return out(await as(j.uid ? 'authenticated' : 'anon', j.uid, j.fn, j.args));
    out({ error: 'no such page' }, 404);
  } catch (e) { out({ error: String(e.message || e) }, 500); }
}).listen(PORT, '127.0.0.1', () => console.log('ready ' + PORT));
