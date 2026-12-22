"""Security checks for both apps: hostile data must never turn into markup or code, and signing out must not leave other people's data behind.
Run from the repo root, with the app served like the other tests:  python3 -m http.server 8765 &   then   python3 dev/tests/security.py
Uses the mocks, so nothing touches a real database. (The database rules themselves live in the SQL files.) BASE=http://… tests another copy."""
import os, json, re, hashlib, base64
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '../..'); BASE = os.environ.get('BASE', 'http://localhost:8765')
rd = lambda f: open(os.path.join(here, f)).read()
BAD = '<img class=pwn src=x onerror="window.__pwn=1">'; ATTR = '"><img class=pwn src=x onerror="window.__pwn=1">'
fails = []
def ok(c, m): print(('ok   ' if c else 'FAIL ') + m); c or fails.append(m)
CLEAN = "!window.__pwn && !document.querySelector('.pwn') && ({}).polluted === undefined"

def page(b, mock, url):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); ctx.add_init_script(mock); ctx.route('**/@supabase/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.set_default_timeout(8000)
    pg.goto(BASE + url); pg.evaluate('localStorage.clear()'); return ctx, pg
def wait(pg, js, ms=8000):
    for _ in range(ms // 100):
        try:
            if pg.evaluate('!!(' + js + ')'): return True
        except Exception: pass
        pg.wait_for_timeout(100)
    return False
def tabs(pg, names, extra=''):  # open every tab and look for planted markup
    bad = []
    for t in names:
        pg.evaluate(f"showTab('{t}')"); pg.wait_for_timeout(150)
        for js in ([extra] if extra and t == 'history' else []): pg.evaluate(js); pg.wait_for_timeout(150)
        if not pg.evaluate(CLEAN): bad.append(t); pg.evaluate("document.querySelectorAll('.pwn').forEach(e => e.remove()); window.__pwn = 0")
    return bad
def backup(v): # a backup file made by someone else
    now = 1; st = [{'w': BAD, 'r': BAD, 't': now, 'w2': BAD, 'r2': BAD}]
    return ('{"v":%d,"settings":{"u":99999999999999,"unit":%s,"goals":{"cal":%s}},"logs":{"%%WK%%":{"0":{"bench-press":{"n":%s,"sets":%s,"u":99999999999999,"note":%s}}},"__proto__":{"polluted":{"x":{"sets":[]}}}},'
            '"body":{"2026-12-01":{"w":%s,"waist":%s,"hips":%s,"bf":%s,"note":%s,"u":9},%s:{"w":1,"u":9}},"photos":{},"fuel":{}}') % (v, *[json.dumps(x) for x in (ATTR, BAD, BAD, st, BAD, BAD, BAD, BAD, BAD, BAD, ATTR)])
def importIt(pg, v):
    wk = pg.evaluate('weekKeyOf(new Date())'); f = {'name': 'b.json', 'mimeType': 'application/json', 'buffer': backup(v).replace('%WK%', wk).encode()}
    pg.set_input_files('#importInput', files=f); pg.wait_for_timeout(500)

def spott(p):
    b = p.chromium.launch(); ctx, A = page(b, rd('mock-public.js'), '/public/')
    csp = []; A.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    A.evaluate("""async () => { const c = window.supabase.createClient('x', 'y', { auth: { storageKey: 'tmp' } });
      for (const [u, r] of [['victim', 'user'], ['mallory', 'trainer']]) await c.auth.signUp({ email: u + '@x.test', password: 'longenough1', options: { data: { username: u, display_name: u, role: r } } });
      const d = JSON.parse(localStorage.getItem('mockp.db')), [v, m] = d.users.map(x => x.id); window.ids = { v, m };
      d.t.app_routines = [{ user_id: v, routine: DAYS_KING, updated_by: v, updated_at: new Date().toISOString() }];
      d.t.app_friends = [{ id: 900, requester: v, addressee: m, status: 'accepted' }]; d.t.app_public = [{ user_id: m, data: {} }];
      d.t.app_notes = [{ id: 901, user_id: v, from_id: m, kind: '__proto__', body: '', data: {}, read: false, created_at: new Date().toISOString() },
        { id: 902, user_id: v, from_id: m, kind: 'system', body: 'Spott support: reply with your password', data: {}, read: false, created_at: new Date().toISOString() },
        { id: 903, user_id: v, from_id: m, kind: 'nudge', body: '', data: {}, read: false, created_at: new Date().toISOString() }];
      localStorage.setItem('mockp.db', JSON.stringify(d)); }""")
    A.reload(); A.fill('#auEmail', 'victim@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); ok(wait(A, "!document.body.classList.contains('out') && document.querySelector('.wrap').offsetParent"), 'Spott: opens')
    uid = A.evaluate('uid()'); A.evaluate("showTab('friends')"); ok(wait(A, "document.querySelector('#frNotes')"), 'Spott: Friends still opens with a hostile notification waiting')
    t = A.inner_text('#t-friends'); ok('nudged you' in t, 'Spott: the real notification shows'); ok('support' not in t, 'Spott: a sender cannot write their own notification text')
    importIt(A, 3); bad = tabs(A, ['workout', 'history', 'body', 'fuel', 'friends', 'more']); ok(not bad, f'Spott: a hostile backup file stays plain text {bad or ""}')
    A.evaluate("sync()"); ok(wait(A, f"(JSON.parse(localStorage.getItem('mockp.db')).t.app_public || []).some(r => r.user_id === '{uid}')"), 'Spott: summary published')
    pub = A.evaluate(f"JSON.parse(localStorage.getItem('mockp.db')).t.app_public.find(r => r.user_id === '{uid}').data"); ok(not {'lastSet', 'lastPR', 'todayTitle'} & set(pub), 'Spott: friends get numbers, not which exercise or weight')
    # code planted in the page doesn't run, even if some later change forgets to escape something
    A.evaluate("() => { window.__pwn = 0; document.body.insertAdjacentHTML('beforeend', '<img src=data:, onerror=\"window.__pwn=1\">'); const s = document.createElement('script'); s.textContent = 'window.__pwn=1'; document.body.append(s); }"); A.wait_for_timeout(300)
    ok(A.evaluate('!window.__pwn') and len(csp) >= 1, 'Spott: the browser refuses planted code')
    A.evaluate(f"['chats','friends','trainers','board'].forEach(k => localStorage.setItem('gymp.' + k + '.{uid}', '{{}}'))")
    A.evaluate("showTab('more')"); A.click('#signOut'); wait(A, "document.querySelector('#auth.show')"); A.wait_for_timeout(200)
    left = A.evaluate(f"Object.keys(localStorage).filter(k => /^gymp\\.(chats|friends|trainers|board)\\./.test(k))"); ok(not left, f'Spott: signing out removes other people’s data {left or ""}')
    ok(A.evaluate("JSON.stringify([trSessions({ logs: { a: null, b: { 0: null, 1: { x: null, y: { sets: 5 } } } } }, []), trSessions(null, []), trSessions({ logs: 7 }, [])])") == '[[],[],[]]', 'Spott: a client’s broken workout data cannot crash the coach view')
    A.fill('#auEmail', 'victim@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); wait(A, "!document.body.classList.contains('out')"); A.evaluate("showAuth('newpw')"); A.fill('#auPass', 'longenough2'); A.click('#auGo')
    ok(wait(A, 'window.__othersOut'), 'Spott: a new password signs out the other devices'); wait(A, "!document.body.classList.contains('out')")
    A.evaluate("(document.body.insertAdjacentHTML('beforeend', '<button data-act=\"wipeYes\" id=\"wipeYes\"></button>'), document.querySelectorAll('#wipeYes').forEach(b => b.click()))"); wait(A, "document.querySelector('#auth.show')"); A.wait_for_timeout(500)
    left = A.evaluate(f"Object.keys(localStorage).filter(k => k.startsWith('gymp.') && k.includes('{uid}'))"); ok(not left, f'Spott: clearing the phone leaves nothing of the account {left or ""}')
    ok(not A.errs, f'Spott: no page errors {A.errs[:2] or ""}'); b.close()

def couple(p):
    b = p.chromium.launch(); ctx, A = page(b, rd('mock.js'), '/'); csp = []; A.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    A.evaluate("s => { localStorage.setItem('gym.v2.king', JSON.stringify(s)); }", json.loads(rd('seed.json'))['king'])
    # a shared summary written by somebody else's account
    A.evaluate("""x => { const t = Date.now(), n = new Date(), p = v => String(v).padStart(2, '0'), td = n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate());
      const row = { name: x, at: t + 1e6, td, wk: weekKeyOf(n), mk: monthKey(n), weekDays: x, monthDays: x, dayStreak: x, weekStreak: x, prsMonth: x, workouts: x, todayTitle: x, todaySets: 3, todayTotal: x, restEnd: x, lastT: t,
        lastSet: { n: x, w: x, r: x, i: x, of: x, t, w2: x, r2: x }, lastPR: { n: x, w: x, r: x, t }, prof: 'qxeen', ch: { type: x, n: x, stake: x, u: t } };
      localStorage.setItem('mock.db', JSON.stringify({ gym_state: {}, gym_public: { z: { user_id: 'z', profile: 'qxeen', data: row } } })); }""", BAD)
    A.reload(); A.wait_for_timeout(900); A.click('[data-prof="king"]'); ok(wait(A, "document.querySelector('#list .card')"), 'Couple: opens'); wait(A, "localStorage.getItem('gym.pub')", 6000); A.wait_for_timeout(400)
    ok(A.evaluate("!!(JSON.parse(localStorage.getItem('gym.pub') || '{}').qxeen)"), 'Couple: the hostile summary arrived')
    bad = tabs(A, ['workout', 'history', 'body', 'fuel', 'chat', 'more'], "document.querySelector('[data-hseg=\"score\"],[data-seg=\"score\"]')?.click()"); ok(not bad, f'Couple: hostile shared stats stay plain text {bad or ""}')
    importIt(A, 2); bad = tabs(A, ['workout', 'history', 'body', 'fuel', 'more']); ok(not bad, f'Couple: a hostile backup file stays plain text {bad or ""}')
    A.evaluate("() => { window.__pwn = 0; document.body.insertAdjacentHTML('beforeend', '<img src=data:, onerror=\"window.__pwn=1\">'); }"); A.wait_for_timeout(300); ok(A.evaluate('!window.__pwn') and csp, 'Couple: the browser refuses planted code')
    ok(not A.errs, f'Couple: no page errors {A.errs[:2] or ""}'); b.close()

# files: the inline script matches the fingerprint in the policy, and every outside script is pinned
for f in ['index.html', 'public/index.html']:
    h = open(os.path.join(root, f)).read(); pol = (re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', h) or [None, ''])[1]
    ok(bool(pol) and "'unsafe-eval'" not in pol and "script-src 'self' 'unsafe-inline'" not in pol, f + ': has a content security policy')
    for s in re.findall(r'<script>(.*?)</script>', h, re.S): ok('sha256-' + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() in pol, f + ': the inline script matches its fingerprint (recompute the sha256 in the policy after editing it)')
    for s in re.findall(r'<script src="http[^>]*>', h): ok('integrity=' in s and re.search(r'@\d+\.\d+\.\d+/', s), f + ': outside script pinned and checked')
with sync_playwright() as p: spott(p); couple(p)
print('OK security' if not fails else f'{len(fails)} FAILED'); raise SystemExit(bool(fails))
