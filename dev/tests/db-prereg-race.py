"""Preregister codes with several people at the same moment, on a full Postgres (PGlite in db-prereg.mjs has only one connection).
Run: python3 dev/tests/db-prereg-race.py <the bin folder of any Postgres 15 or newer: initdb, postgres, psql>
Starts its own database in a temporary folder, on a socket only (no network port), and removes it afterwards. Prices are made up."""
import os, sys, json, shutil, subprocess, tempfile, time
from concurrent.futures import ThreadPoolExecutor
here = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(here, '../public-version/'); B = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else sys.exit(__doc__)
T = tempfile.mkdtemp(prefix='pre', dir='/tmp'); env = {**os.environ, 'PGHOST': T, 'PGUSER': 'postgres', 'PGDATABASE': 'postgres', 'LC_ALL': 'C'}; bad = []; pg = None
def ok(c, what, x=''): print('ok   ' if c else 'FAIL ', what, '' if c else x); c or bad.append(what)
def psql(q, stop=True):
    r = subprocess.run([B + '/psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'], input=q, capture_output=True, text=True, env=env)
    if r.returncode and stop: raise SystemExit(r.stderr[:900])
    return r.stdout.strip() if not r.returncode else 'ERR ' + r.stderr.strip()
last = lambda s: s.splitlines()[-1] if s else ''
sql = lambda n: open(D + f'supabase-public-{n}.sql').read()
def srv(q): return f"set role service_role; {q}"
def as_(uid, q): return f"select set_config('request.uid','{uid}',false); set role authenticated; {q}"
def together(*qs): # each in its own connection, all let go at the same instant
    at = time.time() + .7; hold = f"select pg_sleep(greatest(0, {at} - extract(epoch from clock_timestamp())));\n"
    with ThreadPoolExecutor(len(qs)) as ex: return [last(x) for x in ex.map(lambda q: psql(hold + q, False), qs)]
J = lambda s: json.loads(s) if s.startswith('{') else dict(error=s)
try:
    subprocess.run([B + '/initdb', '-D', T + '/d', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8'], check=True, capture_output=True, env=env)
    pg = subprocess.Popen([B + '/postgres', '-D', T + '/d', '-k', T, '-c', 'listen_addresses=', '-c', 'max_connections=60', '-c', 'fsync=off'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
    for _ in range(80):
        if not psql('select 1', False).startswith('ERR'): break
        time.sleep(.1)
    user = lambda n: last(psql(f"insert into auth.users(email,raw_user_meta_data) values ('{n}@acc.test', '{{\"username\":\"{n}\",\"display_name\":\"{n}\",\"role\":\"user\"}}') returning id"))
    psql(open(os.path.join(here, 'db-base.sql')).read()); [psql(sql(n)) for n in ['schema', 'update-1', 'update-2', 'update-3', 'update-4']]; user('owner_1'); psql(sql('update-5').replace('OWNER-USERNAME-HERE', 'owner_1'))
    psql(sql('update-6').replace('LIFTER-PRICE-HERE', '1000').replace('LIFTER-WITH-COACH-PRICE-HERE', '599').replace('TRAINER-PRICE-HERE', '4000').replace('DISCOUNT-STEPS-HERE', '20, 30, 40')); psql("update app_prereg_config set site = 'https://spott.test/preregister'")
    n = [0]
    def start(email, ref=''): n[0] += 1; return J(last(psql(srv(f"select app_prereg_start('{email}','lifter',false,'{ref}','10.0.{n[0] // 250}.{n[0] % 250}','p{n[0]}')"))))['t']
    conf = lambda t, i=0: srv(f"select app_prereg_confirm('{t}','10.9.0.{i}','c{i}{t[:6]}',false)")
    def join(email, ref=''): psql(conf(start(email, ref), n[0])); return last(psql(f"select code from app_prereg where email='{email}'"))
    ref = lambda e: last(psql(f"select ref_t from app_prereg where email='{e}'")); view = lambda e: J(last(psql(f"select app_prereg_view(id) from app_prereg where email='{e}'")))
    # one code, many accounts, the same instant
    code = join('a@x.test'); us = [user(f'racer_{i}') for i in range(12)]; r = [J(x) for x in together(*[as_(u, f"select app_prereg_redeem('a@x.test','{code}')") for u in us])]
    ok(sum(1 for x in r if x.get('has')) == 1 and sum(1 for x in r if x.get('error') == 'used') == 11, '12 accounts redeem one code at once: one gets it, 11 are told it is used', r); ok(psql('select count(*) from app_entitlements') == '1', 'one discount saved')
    # one account, several codes
    cs = [(f'm{i}@x.test', join(f'm{i}@x.test')) for i in range(6)]; u = user('greedy'); r = [J(x) for x in together(*[as_(u, f"select app_prereg_redeem('{e}','{c}')") for e, c in cs])]
    ok(sum(1 for x in r if x.get('has')) == 1 and sum(1 for x in r if x.get('error') == 'have') == 5, 'one account redeems 6 codes at once: one is saved', r); ok(psql("select count(*) from app_prereg where email like 'm%' and redeemed_at is not null") == '1', 'the other codes are still unused')
    # friends confirming together
    join('host@x.test'); h = ref('host@x.test'); ts = [start(f'fr{i}@x.test', h) for i in range(2)]; r = [J(x) for x in together(*[conf(t, i) for i, t in enumerate(ts)])]; ups = sorted(x['up']['pct'] for x in r if x.get('up'))
    ok(view('host@x.test')['pct'] == 40 and view('host@x.test')['friends'] == 2, '2 friends confirm at once: 40%', view('host@x.test')); ok(ups == [30, 40], 'one email says 30, the other 40', ups)
    # the same link pressed many times at once
    t = start('dbl@x.test', h); r = [J(x) for x in together(*[conf(t, i) for i in range(8)])]; ok(sum(1 for x in r if x.get('first')) == 1 and len({x.get('code') for x in r}) == 1, 'Confirm pressed 8 times at once: one code, sent once', r); ok(view('host@x.test')['friends'] == 3, 'and counted once')
    # the same email signing up many times at once
    r = together(*[srv(f"select app_prereg_start('same@x.test','lifter',false,'','10.7.0.{i}','s{i}')") for i in range(8)]); ok(psql("select count(*) from app_prereg where email='same@x.test'") == '1' and not any(x.startswith('ERR') for x in r), 'one email signs up 8 times at once: one row, no errors', r)
    # checkout
    code = join('pay@x.test'); u = user('payer_1'); psql(as_(u, f"select app_prereg_redeem('pay@x.test','{code}')")); r = [J(x) for x in together(*[srv(f"select app_checkout('{u}','start','monthly',null)") for _ in range(6)])]
    ok(psql(f"select count(*) from app_payments where user_id='{u}' and status='started'") == '1', '6 checkouts started at once: one open payment', r); pay = last(psql(f"select id from app_payments where user_id='{u}' and status='started'"))
    r = together(*[srv(f"select app_checkout('{u}','paid','monthly','{pay}')") for _ in range(5)]); ok(psql("select count(*) from app_prereg where email='pay@x.test' and used_at is not null") == '1' and psql(f"select count(*) from app_payments where user_id='{u}' and status='paid'") == '1', 'the payment company reports it paid 5 times at once: used once', r)
    # a friend confirms while the first payment starts: the percent on the payment is the one that's locked, whichever came first
    for k in range(5):
        c2 = join(f'lk{k}@x.test'); u = user(f'lock_{k}'); psql(as_(u, f"select app_prereg_redeem('lk{k}@x.test','{c2}')")); t = start(f'lkf{k}@x.test', ref(f'lk{k}@x.test')); r = together(srv(f"select app_checkout('{u}','start','monthly',null)"), conf(t, k)); a, b = psql(f"select p.pct || ' ' || e.locked_pct from app_payments p join app_entitlements e on e.user_id = p.user_id where p.user_id='{u}'").split(); v = view(f'lk{k}@x.test')
        if not (a == b == str(v['pct']) and a in ('20', '30') and not any(x.startswith('ERR') for x in r)): ok(False, 'friend confirms while paying', [a, b, v, r]); break
    else: ok(True, 'a friend confirms while the first payment starts, 5 times: the payment and the page agree')
finally:
    if pg: pg.terminate(); pg.wait()
    shutil.rmtree(T, ignore_errors=True)
print('FAILED: ' + ', '.join(bad) if bad else 'same-moment tests: OK'); sys.exit(bool(bad))
