/* Free and Pro, the daily message count and coach invites: supabase-public-update-7.sql tested on a real Postgres engine, no network.
   Run: node dev/tests/db-pro.mjs <a folder where "npm i @electric-sql/pglite" was run>        V=1 prints every check */
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), D = path.join(here, '../public-version/'), req = createRequire(path.join(path.resolve(process.argv[2] || '.'), 'x.js'));
const { PGlite } = await import(req.resolve('@electric-sql/pglite')), { pgcrypto } = await import(req.resolve('@electric-sql/pglite/contrib/pgcrypto'));
const sql = n => fs.readFileSync(D + 'supabase-public-' + n + '.sql', 'utf8');
const fill = s => s.replace('LIFTER-PRICE-HERE', '1000').replace('LIFTER-WITH-COACH-PRICE-HERE', '650').replace('TRAINER-PRICE-HERE', '4000').replace('DISCOUNT-STEPS-HERE', '20, 30, 40'); // made-up prices
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; if (!c || process.env.V) console.log((c ? 'ok    ' : 'FAIL  ') + m, c ? '' : JSON.stringify(x) ?? ''); };
const db = new PGlite({ extensions: { pgcrypto } }), one = async (q, p) => Object.values((await db.query(q, p)).rows[0] || {})[0], rows = async (q, p) => (await db.query(q, p)).rows;
await db.exec(fs.readFileSync(path.join(here, 'db-base.sql'), 'utf8')); for (const n of ['schema', 'update-1', 'update-2', 'update-3', 'update-4']) await db.exec(sql(n));
const user = (n, role = 'user', days = 30) => one("insert into auth.users(email, raw_user_meta_data, created_at) values ($1, $2, now() - make_interval(days => $3)) returning id", [n + '@acc.test', { username: n, display_name: n, role }, days]);
const own = await user('owner_1'); await db.exec(sql('update-5').replace('OWNER-USERNAME-HERE', 'owner_1'));
let e = await db.exec(sql('update-7')).then(() => '', x => x.message); await db.exec('rollback'); ok(/update-6/.test(e), 'needs update 6 first', e);
await db.exec(fill(sql('update-6')));

/* as(user, sql, params): one statement as that person. Everything not undone, so tests can build on each other */
const as = async (u, q, p = [], role = 'authenticated') => { await db.query("select set_config('request.uid',$1,false)", [u || '']); await db.exec('set role ' + role);
  try { return (await db.query(q, p)).rows; } catch (x) { return { err: x.message }; } finally { await db.exec('reset role'); await db.query("select set_config('request.uid','',false)"); } };
const fn = async (u, q, p) => { const r = await as(u, 'select ' + q + ' as v', p); return r.err ? r : r[0].v; };
const friends = async (a, b) => { await db.query("insert into app_friends(requester, addressee, status) values ($1,$2,'accepted')", [a, b]); };
const say = (u, c, body = 'hi') => as(u, 'insert into app_messages(conv_id, sender, body) values ($1,$2,$3) returning id', [c, u, body]);
const bad = (r, re) => !!(r && r.err && re.test(r.err)), pro = u => one('select app_has_pro($1)', [u]), trial = d => db.query("update app_pro_config set started_at = now() - make_interval(days => $1)", [d]);

const ann = await user('ann'), ben = await user('ben'), cat = await user('cat'), max = await user('max', 'trainer'), new1 = await user('newbie', 'user', 0);
await friends(ann, ben); await friends(ann, cat); await friends(ben, cat);
await db.query("insert into app_coaches(user_id, status, decided_at) values ($1,'approved', now() - interval '20 days')", [max]);
// ---- before the script: a group, a coach link, state from the live app
const grp = await fn(ann, "app_new_group('Crew', $1)", [[ben, cat]]);
await as(ben, "insert into app_trainers(client, trainer, status) values ($1,$2,'pending')", [ben, max]); await as(max, "update app_trainers set status = 'accepted' where client = $1", [ben]);
await as(ben, "insert into app_state(user_id, data) values ($1, $2)", [ben, { logs: { '2026-12-21': { 0: {} } }, body: { secret: 1 } }]); await as(ben, 'insert into app_routines(user_id, routine, updated_by) values ($1, $2, $1)', [ben, '[]']);

// ---- running it changes nothing
await db.exec(sql('update-7')); await db.exec(sql('update-7')); ok(true, 'runs, and runs again');
ok((await rows('select * from app_pro_config')).length === 1 && await one('select is_on from app_pro_config') === false, 'starts switched off');
for (const [u, n] of [[ann, 'ann'], [max, 'the coach'], [new1, 'the new one']]) ok(await pro(u) === true, 'switched off: ' + n + ' has everything');
let m = await fn(ann, 'app_pro_mine()'); ok(m.on === false && !('price' in m), 'switched off: the app is told nothing, prices included', m);
ok((await say(ben, grp)).length === 1, 'switched off: group messages work'); ok((await fn(max, 'app_client_state($1)', [ben])).logs, 'switched off: the coach sees the client');
const dmBen = await fn(ann, 'app_open_chat($1)', [ben]), dmCat = await fn(ann, 'app_open_chat($1)', [cat]), dmMax = await fn(ben, 'app_open_chat($1)', [max]);
for (let i = 0; i < 25; i++) await say(ann, dmBen, 'm' + i); ok(await one('select count(*)::int from app_messages where conv_id = $1', [dmBen]) === 25, 'switched off: no message limit'); ok(await one('select count(*)::int from app_msg_days') === 0, 'and nothing is counted');
for (const f of ["app_pro_switch(true)", "app_give_pro('ann', 30)", `app_has_pro('${ann}')`, `app_trial_end('${ann}')`, `app_checkout('${ann}', 'start')`, 'app_coach_can()', 'app_need_pro()']) ok(bad(await fn(ann, f), /permission denied/), 'people can’t call ' + f.split('(')[0], await fn(ann, f));
for (const t of ['app_pro', 'app_pro_config', 'app_msg_days', 'app_coach_links']) { ok(bad(await as(ann, 'select * from ' + t), /permission denied/), 'nobody can read ' + t); ok(bad(await as(ann, `update ${t} set ${t === 'app_pro' ? "paid_until = now()" : t === 'app_pro_config' ? 'is_on = false' : t === 'app_msg_days' ? 'n = 0' : "tok = ''"}`), /permission denied/), 'or change it'); }
ok(bad(await as('', 'select app_pro_mine()', [], 'anon'), /permission denied/), 'signed out: nothing');

// ---- switching it on: seven days for everyone
ok(/ON/.test(await one('select app_pro_switch(true)')), 'switched on'); const st0 = await one('select started_at from app_pro_config');
for (const u of [ann, ben, max, new1]) ok(await pro(u) === true, 'day 1: everyone has Pro'); m = await fn(ann, 'app_pro_mine()');
ok(m.on && m.pro && m.live && !m.paid_until && Math.abs(new Date(m.trial_end) - Date.now() - 7 * 864e5) < 6e4, 'their seven days start now', m); ok(m.price.lifter === 1000 && m.price.coached === 650 && m.price.trainer === 4000 && m.msgs === 20 && m.weeks === 4 && m.photos === 1, 'prices and limits come from the settings', m);
await one('select app_pro_switch(false)'); await one('select app_pro_switch(true)'); ok(+await one('select started_at from app_pro_config') === +st0, 'off and on again doesn’t start new free days');
await trial(8); ok(await pro(ann) === false && await pro(ben) === false, 'after seven days: free'); ok(await pro(new1) === true, 'someone who joined today still has theirs');
ok(await pro(max) === false, 'a coach approved long ago: free'); await db.query("update app_coaches set decided_at = now() - interval '2 days' where user_id = $1", [max]); ok(await pro(max) === true, 'a coach approved two days ago still has five days'); await db.query("update app_coaches set decided_at = now() - interval '20 days' where user_id = $1", [max]);

// ---- messages
m = await fn(ann, 'app_pro_mine()'); ok(m.pro === false && m.sent === 0, 'free, none sent today', m); let r;
for (let i = 0; i < 12; i++) r = await say(ann, dmBen, 'x' + i); for (let i = 0; i < 8; i++) r = await say(ann, dmCat, 'y' + i); ok(r.length === 1, '20 messages over two friends', r); ok((await fn(ann, 'app_pro_mine()')).sent === 20, 'counted');
r = await say(ann, dmCat, 'one more'); ok(bad(r, /daily limit/), 'the 21st isn’t sent', r); ok((await fn(ann, 'app_pro_mine()')).sent === 20, 'and doesn’t count');
await as(ann, 'delete from app_messages where sender = $1', [ann]); ok(bad(await say(ann, dmBen), /daily limit/), 'deleting messages doesn’t give any back'); ok((await say(ben, dmBen, 'hello ann')).length === 1, 'others can still write to them'); ok((await as(ann, 'select * from app_messages where conv_id = $1', [dmBen])).some(x => x.body === 'hello ann'), 'and they can read it');
ok(bad(await say(ann, dmMax), /policy|needs pro/), 'someone else’s chat stays closed'); await db.exec("update app_msg_days set day = day - 1"); ok((await say(ann, dmBen, 'next day')).length === 1 && (await fn(ann, 'app_pro_mine()')).sent === 1, 'the count starts again the next day');
await db.exec('update app_pro_config set free_msgs = 1'); ok(bad(await say(ann, dmBen), /daily limit/), 'the limit can be changed'); await db.exec('update app_pro_config set free_msgs = 20');
ok(await one("select app_jm_day() = (now() at time zone 'America/Jamaica')::date"), 'the day is Jamaica’s');

// ---- groups
ok(bad(await say(ann, grp), /needs pro/), 'free: can’t write in a group'); ok((await as(ann, 'select * from app_messages where conv_id = $1', [grp])).length === 0, 'free: can’t read a group'); ok((await as(ann, 'select * from app_convs where id = $1', [grp])).length === 1, 'but still sees it’s there');
ok(bad(await fn(ann, "app_new_group('X', $1)", [[ben]]), /needs pro/), 'free: can’t start a group'); ok(bad(await fn(ann, 'app_group_link($1)', [grp]), /needs pro/), 'free: no invite link'); ok(bad(await fn(ann, 'app_group_add($1,$2)', [grp, cat]), /needs pro/), 'free: can’t add people');
await one("select app_give_pro('@Ben', 30)"); ok(await pro(ben) === true, 'given Pro by the owner'); ok((await say(ben, grp, 'pro talk')).length === 1 && (await as(ben, 'select * from app_messages where conv_id = $1', [grp])).length === 2, 'Pro: groups work'); const tok = await fn(ben, 'app_group_link($1)', [grp]); ok(/^[0-9a-f]{32}$/.test(tok), 'Pro: invite link', tok);
const dee = await user('dee'); ok(bad(await fn(dee, 'app_group_join($1)', [tok]), /needs pro/), 'free: can’t join a group by link'); ok((await as(dee, 'select * from app_group_peek($1)', [tok])).length === 1, 'but sees which group it is'); ok(await fn(ann, 'app_group_join($1)', [tok]) === grp, 'already in it: opens as before');
await friends(ben, dee); ok(!(await fn(ben, 'app_group_add($1,$2)', [grp, dee]))?.err, 'Pro: can add a free friend'); ok((await as(dee, 'delete from app_members where conv_id = $1 and user_id = $2 returning 1', [grp, dee])).length === 1, 'free: can always leave');

// ---- challenges
const note = (u, to, kind, data = {}) => as(u, "insert into app_notes(user_id, from_id, kind, body, data) values ($1,$2,$3,'',$4)", [to, u, kind, data]);
r = await note(ann, ben, 'challenge', { type: 'days' }); ok(bad(r, /policy/), 'free: can’t start a challenge', r); r = await note(ann, ben, 'challenge', { off: true }); ok(!r.err, 'free: can end one', r); ok(!(await note(ann, ben, 'nudge')).err, 'free: nudges work'); ok(!(await note(ben, ann, 'challenge', { type: 'days' })).err, 'Pro: can start one with a free friend'); ok(bad(await note(ann, ben, 'challenge', { off: 'true' }), /policy/), 'no way round it');

// ---- the coach link stops counting when either side has no Pro
const links = u => as(u, 'select * from app_my_links()'); ok(await fn(max, 'app_client_state($1)', [ben]) === undefined || (await as(max, 'select app_client_state($1) v', [ben])).every(x => x.v === null), 'coach without Pro: sees nothing'); ok((await links(ben))[0].live === false, 'and the app is told the link is asleep');
ok(bad(await say(ben, dmMax), /policy|needs/), 'no coach chat'); await one("select app_give_pro('max', 30)"); r = await fn(max, 'app_client_state($1)', [ben]); ok(r.logs && !JSON.stringify(r).includes('secret'), 'both with Pro: works again, body stats still private', r); ok((await links(ben))[0].live && (await links(max))[0].live, 'the link is awake');
ok((await as(max, "update app_routines set routine = '[1]', updated_by = $1 where user_id = $2 returning 1", [max, ben])).length === 1, 'the coach can edit the plan'); ok((await say(ben, dmMax)).length === 1, 'and they can chat');
await db.query('update app_pro set paid_until = now() - interval \'1 second\' where user_id = $1', [ben]); ok((await as(max, "update app_routines set routine = '[2]', updated_by = $1 where user_id = $2 returning 1", [max, ben])).length === 0, 'client’s Pro ended: the coach can’t edit'); ok(JSON.stringify((await as(ben, 'select routine from app_routines where user_id = $1', [ben]))[0].routine) === '[1]', 'the client keeps the last plan');
ok((await as(max, 'select * from app_routines where user_id = $1', [ben])).length === 0 && bad(await say(max, dmMax), /policy/), 'or read it, or write to them'); ok((await as(ben, 'select * from app_messages where conv_id = $1', [dmMax])).length === 0, 'the coach chat is locked for the client'); ok((await as(ben, 'delete from app_trainers where client = $1 returning 1', [ben])).length === 1, 'leaving a coach is always possible');

// ---- coach invites
const inv = (u, n) => fn(u, 'app_coach_invite($1)', [n]), rowOf = async c => (await rows('select * from app_trainers where client = $1 and trainer = $2', [c, max]))[0], yes = async c => fn(c, 'app_coach_yes($1)', [(await rowOf(c)).id]);
const pam = await user('pam', 'trainer', 0); ok((await inv(pam, 'ann')).error === 'approve', 'a coach who isn’t approved can’t invite'); ok((await inv(ann, 'ben')).error === 'no', 'neither can a lifter'); ok(bad(await as(max, "insert into app_trainers(client, trainer, status) values ($1,$2,'invited')", [ann, max]), /policy/), 'and not by writing to the table');
ok((await inv(max, 'nobody')).error === 'none' && (await inv(max, 'max')).error === 'none' && (await inv(max, 'pam')).error === 'coach', 'unknown names, yourself, other coaches'); r = await inv(max, ' ANN '); ok(r.ok === 'invited' && r.name === 'ann', 'invited', r); ok((await inv(max, 'ann')).error === 'sent', 'not twice');
ok((await as(ann, "select kind from app_notes where kind = 'coach_inv'")).length === 1, 'the lifter is told'); ok((await as(ann, 'select * from app_trainers'))[0].status === 'invited' && (await as(ann, "select username from app_profiles where id = $1", [max]))[0].username === 'max', 'and sees who it is'); ok(await fn(max, 'app_client_state($1)', [ann]) == null || !(await fn(max, 'app_client_state($1)', [ann])), 'the coach sees nothing yet');
ok(bad(await as(max, "update app_trainers set status = 'accepted' where client = $1", [ann]), /waiting for them/), 'the coach can’t answer for them'); r = await yes(ann); ok(r.error === 'pro' && (await rowOf(ann)).wanted && (await rowOf(ann)).status === 'invited', 'free: remembered, waiting for Pro', r);
ok(bad(await as(ann, "update app_trainers set status = 'accepted' where client = $1", [ann]), /./) || (await rowOf(ann)).status === 'invited', 'no way round it'); const srv = (q, p) => as('', 'select ' + q + ' v', p, 'service_role').then(x => x.err ? x : x[0].v);
let p1 = await srv("app_checkout($1,'start')", [ann]); ok(p1.plan === 'lifter_coached' && p1.price === 650, 'the lower price with that coach', p1); await fn(ann, 'app_coach_unwant()'); p1 = await srv("app_checkout($1,'start')", [ann]); ok(p1.plan === 'lifter' && p1.price === 1000, 'Pro without the coach: the normal price', p1);
await yes(ann); p1 = await srv("app_checkout($1,'start')", [ann]); r = await srv("app_checkout($1,'paid','monthly',$2)", [ann, p1.pay]); ok(r.ok && (await rowOf(ann)).status === 'accepted' && await pro(ann), 'paid: Pro, and connected straight away', r); const until = await one('select paid_until from app_pro where user_id = $1', [ann]); await srv("app_checkout($1,'paid','monthly',$2)", [ann, p1.pay]); ok(+await one('select paid_until from app_pro where user_id = $1', [ann]) === +until, 'the same payment twice gives one month');
ok((await as(max, "select kind from app_notes where kind = 'client_new'")).length === 1, 'the coach is told'); ok((await inv(max, 'ann')).error === 'have', 'already a client'); p1 = await srv("app_checkout($1,'start')", [ann]); ok(p1.price === 650, 'next month: still the lower price'); await srv("app_checkout($1,'paid','monthly',$2)", [ann, p1.pay]); ok(new Date(await one('select paid_until from app_pro where user_id = $1', [ann])) - until > 27 * 864e5, 'and a second month is added on');
await inv(max, 'cat'); p1 = await srv("app_checkout($1,'start')", [cat]); ok(p1.price === 1000, 'an invite nobody answered changes no price'); await srv("app_checkout($1,'paid','monthly',$2)", [cat, p1.pay]); ok((await rowOf(cat)).status === 'invited', 'and paying doesn’t connect that coach'); r = await yes(cat); ok(r.ok && (await rowOf(cat)).status === 'accepted', 'Pro: yes connects straight away', r);
await inv(max, 'newbie'); r = await yes(new1); ok(r.ok, 'in the free days: straight away', r); ok((await inv(max, 'dee')).ok === 'invited' && (await as(dee, 'delete from app_trainers where client = $1 returning 1', [dee])).length === 1, 'an invite can be declined');
// the lifter asks first
await as(dee, "insert into app_trainers(client, trainer, status) values ($1,$2,'pending')", [dee, max]); await as(max, "update app_trainers set status = 'accepted' where client = $1", [dee]); r = await rowOf(dee); ok(r.status === 'invited' && r.wanted, 'free lifter asked, coach accepts: waits for Pro, coach already chosen', r); ok((await as(dee, "select kind from app_notes where kind = 'coach_inv'")).length === 2, 'and they’re told');
ok((await as(dee, 'delete from app_trainers where client = $1 returning 1', [dee])).length === 1, 'and can still back out');
// the link
let l = await fn(max, 'app_coach_link()'); ok(/^[0-9a-f]{32}$/.test(l.tok) && (await fn(max, 'app_coach_link()')).tok === l.tok, 'one link, the same each time', l); const l2 = await fn(max, 'app_coach_link(true)'); ok(l2.tok !== l.tok && (await fn(dee, 'app_coach_open($1)', [l.tok])).error === 'bad', 'a new link stops the old one');
r = await fn(dee, 'app_coach_open($1)', [l2.tok]); ok(r.ok && r.coach === max && (await rowOf(dee)).status === 'invited' && !(await rowOf(dee)).wanted, 'opening it leaves an invite, nothing more', r); ok((await fn(dee, 'app_coach_open($1)', [l2.tok])).ok === r.ok, 'opening it again: the same invite'); ok((await fn(max, 'app_coach_open($1)', [l2.tok])).error === 'self' && (await fn(pam, 'app_coach_open($1)', [l2.tok])).error === 'coach' && (await fn(dee, "app_coach_open('x')")).error === 'bad', 'not for the coach, other coaches or a wrong link');
await fn(dee, 'app_block($1)', [max]); ok((await fn(dee, 'app_coach_open($1)', [l2.tok])).error === 'bad' && (await inv(max, 'dee')).error === 'none', 'blocked: no invites either way'); const two = await user('coach2', 'trainer'); await db.query("insert into app_coaches(user_id, status, decided_at) values ($1,'approved', now())", [two]); await fn(two, "app_coach_invite('ann')"); r = await fn(ann, 'app_coach_yes($1)', [await one('select id from app_trainers where trainer = $1', [two])]); ok(r.error === 'have', 'one coach at a time', r);
await db.query("update app_pro set paid_until = now() where user_id = $1", [max]); ok((await inv(max, 'dee')).error === 'pro', 'a coach whose Pro ended can’t invite'); await db.query("update app_limits set n = 30 where k = $1", ['coach:inv:' + two]); ok((await inv(two, 'cat')).error === 'slow', '30 invites a day');

// ---- the owner's preview
ok(bad(await fn(ann, "app_pro_try('pro')"), /not allowed/), 'only the owner can try it out'); await db.query("insert into app_pro(user_id, view_as) values ($1, 'pro') on conflict (user_id) do update set view_as = 'pro', paid_until = null", [ben]); ok(await pro(ben) === false, 'and it only works on the owner’s own account');
await one('select app_pro_switch(false)'); m = await fn(own, 'app_pro_mine()'); ok(m.on === false && m.admin === true, 'switched off: the owner sees nothing different', m); await fn(own, "app_pro_try('free')"); m = await fn(own, 'app_pro_mine()'); ok(m.on && !m.pro && !m.live && m.price.lifter === 1000 && await pro(own) === false, 'as free', m); await fn(own, "app_pro_try('trial')"); m = await fn(own, 'app_pro_mine()'); ok(m.pro && !m.paid_until && new Date(m.trial_end) > new Date(), 'as in the free days', m); await fn(own, "app_pro_try('pro')"); m = await fn(own, 'app_pro_mine()'); ok(m.pro && m.paid_until, 'as Pro', m); await fn(own, 'app_pro_try(null)'); ok((await fn(own, 'app_pro_mine()')).on === false && await pro(own), 'and back to normal'); ok(await pro(ann) && await pro(dee), 'nobody else noticed');
ok((await say(ann, grp)).length === 1, 'switched off again: groups work for everyone');
await as(own, 'select 1'); await db.query('delete from auth.users where id = $1', [ann]); ok(await one('select count(*)::int from app_pro where user_id = $1', [ann]) === 0, 'deleting an account takes its Pro row too');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
