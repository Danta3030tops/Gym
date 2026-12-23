"""Spott (public/): entering a preregister code in onboarding and Settings, and the owner's preregister list. The codes come from the real database functions (prereg-server.mjs).
Run: python3 -m http.server 8765 (repo root), then python3 dev/tests/smoke-prereg-app.py <a folder where "npm i @electric-sql/pglite" was run>
SHOTS=<folder> saves pictures, MODE=dark for dark mode."""
import os, re, sys, csv, json, uuid, time, datetime, subprocess, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); PORT = 8791; API = f'http://127.0.0.1:{PORT}'; URL = 'http://127.0.0.1:8765/public/index.html'; mock = open(os.path.join(here, 'mock-public.js')).read()
srv = subprocess.Popen(['node', os.path.join(here, 'prereg-server.mjs'), sys.argv[1] if len(sys.argv) > 1 else '.', str(PORT)], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
def post(path, body=None): return json.loads(urllib.request.urlopen(urllib.request.Request(API + path, json.dumps(body or {}).encode(), {'Content-Type': 'application/json'})).read())
sql = lambda q, *p: post('/_sql', dict(q=q, p=list(p))); n_ = [0]
def join(email, ref='', role='lifter', ip=None, dev=None):
    n_[0] += 1; ip = ip or f'10.0.0.{n_[0]}'; dev = dev or f'phone-{n_[0]}'; q = lambda f, *a: list(sql(f, *a)[0].values())[0]
    t = q('select app_prereg_start($1,$2,true,$3,$4,$5)', email, role, ref, ip, dev)['t']; q('select app_prereg_confirm($1,$2,$3,false)', t, ip, dev); return sql('select code, ref_t from app_prereg where email = $1', email)[0]
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'); day = dict(d='Mon', title='Full body', wd=1, slots=[dict(sets=3, reps='8-12', rest=90, opts=[dict(n='Goblet squat', pat='squat', cues=['x'])])])
try:
    assert srv.stdout.readline().startswith('ready'), 'the test server did not start'; sql("update app_prereg_config set site = 'https://spott.test/preregister'")
    own = sql("select id from auth.users where email = 'own@x.test'")[0]['id']; I = dict(own=own, ann=str(uuid.uuid4()), bob=str(uuid.uuid4()))
    prof = lambda n: dict(id=I[n], username=n + '_1', display_name=n.title(), role='user', color='#ff9f0a', bio='', avatar='', created_at=now)
    DB = dict(users=[dict(id=I[n], email=n + '@x.test', password='longenough1', meta={}) for n in I], seq=100, t=dict(app_profiles=[prof(n) for n in I], app_admins=[dict(user_id=own)], app_routines=[dict(user_id=I[n], routine=[day], updated_at=now, updated_by=I[n], note='') for n in I]))
    p1 = join('presale@gmail.com'); other = join('someone@x.test'); f1 = join('f1@x.test', p1['ref_t'])
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, service_workers='block', reduced_motion='reduce', color_scheme=os.environ.get('MODE', 'light')); ctx.set_default_timeout(6000); ctx.add_init_script(mock); ctx.route('**/@supabase/**', lambda r: r.abort())
        ctx.add_init_script("if(!localStorage.getItem('gymp.appearance'))for(const k of ['gymp.appearance','gym.appearance'])localStorage.setItem(k,'auto')")
        def rpc(fn, args, uid):
            if not sql('select 1 from auth.users where id = $1', uid): sql('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)', uid, uid + '@acc.test', dict(username='u' + uid[:8], display_name='x', role='user'))
            return json.dumps(post('/_rpc', dict(fn=fn, args=json.loads(args), uid=uid)))
        ctx.expose_function('__preRpc', rpc); A = ctx.new_page(); errs = []
        A.on('pageerror', lambda e: errs.append(str(e))); A.on('console', lambda m: errs.append(m.text) if 'Content Security Policy' in m.text and 'mock.supabase.co' not in m.text else None)
        def until(c, msg='condition not met', timeout=8000):
            t = 0
            while t < timeout:
                try:
                    if (A.evaluate(c) if isinstance(c, str) else c()): return
                except Exception: pass
                A.wait_for_timeout(60); t += 60
            raise AssertionError(msg + '\n' + A.inner_text('body')[:900])
        has = lambda sel, txt: until(lambda: txt in A.inner_text(sel), f'{sel} should say "{txt}"'); shot = lambda n: os.environ.get('SHOTS') and (A.wait_for_timeout(650), A.screenshot(path=os.path.join(os.environ['SHOTS'], n + '.png')))
        def signin(n): until(lambda: A.is_visible('#auEmail')); A.fill('#auEmail', n + '@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); until("!document.body.classList.contains('out') && !!ME && PR.ready", 'signed in as ' + n); A.evaluate("showTab('more')")
        def out(): A.evaluate("closeSheet(); showTab('more')"); A.click('#signOut'); until(lambda: A.is_visible('#auth.show'))
        def enter(e, c): A.fill('#prEmail', e); A.fill('#prCode', ''); A.type('#prCode', c); A.click('[data-prsend]')
        A.goto(URL); A.evaluate("d => localStorage.setItem('mockp.db', JSON.stringify(d))", DB); A.goto(URL)
        # Settings: wrong email, wrong code, then the right pair, typed without dashes
        signin('ann'); has('#prRow', 'Have a preregister code?'); assert not A.query_selector('#prAdm'), 'only admins see the list'; A.eval_on_selector('#prRow', 'e => e.scrollIntoView({block:"center"})'); shot('app-1-settings'); A.click('#prRow button'); has('#sheet', 'Preregister code')
        A.click('[data-prsend]'); has('#prMsg', 'Type the email'); enter('someone@x.test', p1['code']); has('#prMsg', 'don’t match'); same = A.inner_text('#prMsg'); shot('app-2-wrong'); enter('presale@gmail.com', 'SPOTT-AAAA-AAAA'); until(lambda: A.inner_text('#prMsg') == same); enter('nobody@x.test', p1['code']); until(lambda: A.inner_text('#prMsg') == same, 'the same words for a wrong email and a wrong code')
        enter('Pre.Sale+gym@gmail.com', p1['code'].replace('-', '').lower()); has('#sheet', '30% off your first month'); has('#sheet', 'One more friend takes you to 40%'); shot('app-3-saved'); A.click('[data-sheetclose]'); has('#prRow', '30% off'); A.wait_for_timeout(600)
        A.reload(); until('PR.ready && !!ME'); A.evaluate("showTab('more')"); has('#prRow', '30% off'); A.click('#prRow button'); has('#sheet', 'any monthly plan'); out()
        # somebody else tries the same code, then their own
        signin('bob'); A.click('#prRow button'); enter('presale@gmail.com', p1['code']); has('#prMsg', 'already been used'); enter('someone@x.test', other['code']); has('#sheet', '20% off your first month'); out()
        # onboarding, for a new account
        A.click('text=Create an account') if A.query_selector('text=Create an account') else A.evaluate("showAuth('up')"); until(lambda: A.is_visible('#auUser')); f2 = join('f2@x.test', other['ref_t']); f3 = join('f3@x.test', other['ref_t'], ip='10.0.0.2', dev='phone-2')
        A.fill('#auUser', 'newbie_1'); A.fill('#auEmail', 'new@x.test'); A.fill('#auPass', 'longenough1'); [A.fill(s, 'longenough1') for s in ['#auPass2'] if A.query_selector(s)]; A.wait_for_timeout(500); A.click('#auGo'); until(lambda: A.is_visible('#prOb')); shot('app-4-onboarding')
        A.fill('#obName', 'New Person'); A.click('#prOb'); enter('f2@x.test', f2['code']); has('#sheet', '20% off'); shot('app-5-onb-saved'); A.click('[data-sheetclose]'); has('#prOb', '20% off your first month is saved'); assert A.input_value('#obName') == 'New Person', 'what they typed is still there'; A.wait_for_timeout(600); A.click('[data-obnext]'); until(lambda: 'coach' in A.inner_text('#obStep')); assert not A.query_selector('#prOb'); A.reload(); until(lambda: A.is_visible('#auth.show') or A.is_visible('#onb.show'))
        A.evaluate("sb.auth.signOut()"); A.goto(URL)
        # the owner's list
        signin('own'); A.evaluate("document.getElementById('prAdm') ? 1 : renderMore()"); until(lambda: A.query_selector('#prAdm')); A.click('#prAdm button'); has('#sheet', 'No launch date set'); has('#sheet', 'Signed up'); t = A.inner_text('#sheet'); assert re.search(r'Signed up\s+5\b', t) and re.search(r'Used their code in the app\s+3\b', t) and re.search(r'Friends referred\s+3\b', t), t
        has('#sheet', 'To check'); has('#sheet', 'f3@x.test'); has('#sheet', 'someone@x.test'); shot('app-6-admin'); A.click('[data-prtop="0"]'); has('#sheet', 'f2@x.test'); A.evaluate("document.querySelector('[data-prtop]').scrollIntoView()"); shot('app-7-admin-top')
        A.click('.pv [data-prref^=remove]'); has('.pv', 'Tap again to remove'); A.click('.pv [data-prref^=remove]'); until(lambda: 'To check' not in A.inner_text('#sheet'), 'gone from the list to check'); assert sql("select (app_prereg_view(id)->>'pct')::int p from app_prereg where email = 'someone@x.test'")[0]['p'] == 30, 'removing a fake friend lowers the percent'
        has('#sheet', 'Removed'); A.click('[data-prref^=restore]'); until(lambda: 'Put back' not in A.inner_text('#sheet')); assert sql("select (app_prereg_view(id)->>'pct')::int p from app_prereg where email = 'someone@x.test'")[0]['p'] == 40
        with A.expect_download() as dl: A.click('[data-prcsv]')
        r = list(csv.DictReader(open(dl.value.path()))); assert len(r) == 5 and {x['email'] for x in r} >= {'presale@gmail.com', 'f3@x.test'} and all(re.fullmatch(r'https://spott\.test/preregister/unsubscribe/#t=[0-9a-f]{32}', x['unsubscribe']) for x in r), r
        A.evaluate('closeSheet()'); out()
        # a person who isn't an admin can't call the admin functions
        signin('ann'); assert 'not allowed' in A.evaluate("sb.rpc('app_admin_prereg').then(r => r.error.message)") and 'not allowed' in A.evaluate("sb.rpc('app_admin_prereg_csv').then(r => r.error.message)"); out()
        # after the codes run out nobody is offered the box, and before the SQL has been run nothing shows
        sql("update app_prereg_config set launch_date = now()::date - 40"); I['zed'] = str(uuid.uuid4()); A.evaluate("([u,p,r]) => { const d = JSON.parse(localStorage.getItem('mockp.db')); d.users.push(u); d.t.app_profiles.push(p); d.t.app_routines.push(r); localStorage.setItem('mockp.db', JSON.stringify(d)); }", [dict(id=I['zed'], email='zed@x.test', password='longenough1', meta={}), prof('zed'), dict(user_id=I['zed'], routine=[day], updated_at=now, updated_by=I['zed'], note='')])
        signin('zed'); A.wait_for_timeout(200); assert not A.query_selector('#prRow'); out(); signin('ann'); has('#prRow', '30% off'); A.evaluate("window.__preRpc = null; PR.ready = false; PR.mine = null; renderMore()"); A.evaluate('loadPrereg()'); A.wait_for_timeout(200); assert not A.query_selector('#prRow')
        assert not errs, errs; b.close(); print('preregister codes in the app: OK')
finally: srv.terminate()
