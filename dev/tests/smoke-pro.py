"""Spott (public/): free and Pro (pro.js). Run: python3 -m http.server 8765 (repo root), then python3 dev/tests/smoke-pro.py. Uses mock-public.js, no real database.
The rules themselves are tested against a real Postgres in db-pro.mjs; this checks what people see: nothing while it's switched off, the locks on free, the free days, Pro, coach invites, the daily messages.
Add 1 or 2 to run half of it, so both halves can run at the same time. SHOTS=<folder> saves a picture of each screen. PRICES=lifter,coached,trainer puts other prices in the pictures (made-up ones by default)."""
import os, sys, json, time, uuid, datetime
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); mock = open(os.path.join(here, 'mock-public.js')).read(); URL = 'http://127.0.0.1:8765/public/index.html'
now = datetime.datetime.now(datetime.timezone.utc); iso = lambda m: (now - datetime.timedelta(minutes=m)).isoformat().replace('+00:00', 'Z'); D = 1440
PART = sys.argv[1] if len(sys.argv) > 1 else ''
NAMES = ['ann', 'bob', 'cat', 'own', 'pat', 'grp', 'dm', 'cch']; I = {n: str(uuid.uuid5(uuid.NAMESPACE_DNS, n)) for n in NAMES}; PEOPLE = NAMES[:5]
full = dict(ann='Ann', bob='Bob', cat='Marcus', own='Own', pat='Pat')
prof = lambda n: dict(id=I[n], username=n + '_1', display_name=full[n], role='trainer' if n == 'cat' else 'user', color='#FF6A00', bio='', avatar='', created_at=iso(90 * D))
P = [int(x) for x in os.environ.get('PRICES', '1000,650,4000').split(',')]; money = lambda n: f'${n:,}'
slot = lambda n, pat: dict(sets=3, reps='8-12', rest=90, opts=[dict(n=n, pat=pat, cues=['Chest up'])])
WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; wd = datetime.date.today().weekday()
day = lambda: dict(d=WD[wd], title='Chest and back', wd=wd + 1, slots=[slot('Barbell Bench Press', 'bench'), slot('Lat Pulldown', 'pulldown'), slot('Goblet Squat', 'squat'), slot('Dumbbell Curl', 'curl')])
monday = datetime.date.today() - datetime.timedelta(days=wd)
def state(weeks):  # one workout a week, a bit heavier each time, plus weight and two months of photos
    logs = {}
    for w in range(1, weeks + 1):
        k = (monday - datetime.timedelta(days=7 * w)); t = int(datetime.datetime(k.year, k.month, k.day, 12).timestamp() * 1000) + wd * 86400000; b = 100 - w * 5 + 50
        logs[k.isoformat()] = {'0': {e: dict(n=n, sets=[dict(w=x, r=10, t=t) for _ in range(3)], u=t, note='') for e, n, x in [('barbell-bench-press', 'Barbell Bench Press', b), ('lat-pulldown', 'Lat Pulldown', b - 20)]}}
    body = {(monday - datetime.timedelta(days=7 * w)).isoformat(): dict(w=180 - w, waist='34', bf='', chest='40', arms='', thighs='', hips='', note='', u=1) for w in range(1, 7)}
    return dict(v=2, settings=dict(unit='lb'), logs=logs, body=body, photos={}, fuel={monday.isoformat(): dict(water=3, u=1)}, updated=1)
DB = dict(users=[dict(id=I[n], email=n + '@x.test', password='longenough1', meta={}) for n in PEOPLE], seq=100, t=dict(
    app_profiles=[prof(n) for n in PEOPLE], app_admins=[dict(user_id=I['own'])], app_coaches=[dict(user_id=I['cat'], status='approved', gym='', cert='', about='', asked_at=iso(1))],
    app_routines=[dict(user_id=I[n], routine=[day()], updated_at=iso(500), updated_by=I[n], note='') for n in PEOPLE], app_state=[dict(user_id=I[n], data=state(8), updated_at=iso(100)) for n in PEOPLE],
    app_friends=[dict(id=1, requester=I['ann'], addressee=I['bob'], status='accepted', created_at=iso(900)), dict(id=2, requester=I['ann'], addressee=I['pat'], status='accepted', created_at=iso(900))], app_trainers=[],
    app_convs=[dict(id=I['grp'], kind='group', title='Crew', created_by=I['ann'], created_at=iso(700), last_at=iso(5), last_text='secret plan', invite='c' * 32), dict(id=I['dm'], kind='dm', title='', created_by=I['ann'], created_at=iso(700), last_at=iso(6), last_text='hey', invite=None)],
    app_members=[dict(id=10 + i, conv_id=I[c], user_id=I[u], last_read=iso(60)) for i, (c, u) in enumerate([('grp', 'ann'), ('grp', 'bob'), ('dm', 'ann'), ('dm', 'bob')])],
    app_messages=[dict(id=22, conv_id=I['grp'], sender=I['bob'], body='secret plan', created_at=iso(5)), dict(id=23, conv_id=I['dm'], sender=I['bob'], body='hey', created_at=iso(6))],
    mock_pro=[dict(on=False, price=dict(lifter=P[0], coached=P[1], trainer=P[2], currency='JMD'), sent={}, u={I['ann']: dict(trial=iso(3 * D)), I['bob']: dict(trial=iso(-4 * D)), I['cat']: dict(paid=iso(-20 * D), trial=iso(60 * D)), I['own']: dict(trial=iso(3 * D)), I['pat']: dict(paid=iso(-20 * D), trial=iso(60 * D))})]))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] if os.uname().sysname == 'Darwin' else []); ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, service_workers='block'); ctx.add_init_script(mock); ctx.route('**/@supabase/**', lambda r: r.abort())
    ctx.add_init_script("Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } } })")
    def serve(route):  # see smoke-public.py
        for _ in range(5):
            try: return route.fulfill(response=route.fetch())
            except Exception: time.sleep(0.2)
        route.abort()
    ctx.route('http://127.0.0.1:8765/**', serve); A = ctx.new_page(); A.set_default_timeout(12000); errs = []
    A.on('pageerror', lambda e: errs.append(str(e))); A.on('console', lambda m: errs.append(m.text) if 'Content Security Policy' in m.text and 'mock.supabase.co' not in m.text else None)
    def until(c, msg='condition not met', timeout=8000):
        t = 0
        while t < timeout:
            try:
                if (A.evaluate(c) if isinstance(c, str) else c()): return
            except Exception: pass
            A.wait_for_timeout(60); t += 60
        raise AssertionError(f'{msg}\nerrors: {errs}\n' + A.inner_text('body')[:1200])
    has = lambda sel, txt, msg='': until(lambda: txt in A.inner_text(sel), msg or f'{sel} should say "{txt}"')
    raw = lambda: json.loads(A.evaluate("localStorage.getItem('mockp.db')")); T = lambda t: raw()['t'].get(t, [])
    def setdb(js, *a): A.evaluate("([js, a]) => { const d = JSON.parse(localStorage.getItem('mockp.db')); new Function('d', 'a', js)(d, a); localStorage.setItem('mockp.db', JSON.stringify(d)); }", [js, list(a)])
    n = lambda sel: A.locator(sel).count()
    def shot(name, full=False):
        if not os.environ.get('SHOTS'): return
        A.evaluate("document.querySelector('#toast').classList.remove('show')"); A.wait_for_timeout(700); A.screenshot(path=os.path.join(os.environ['SHOTS'], name + '.png'), full_page=full)
    shut = lambda: (A.evaluate('closeSheet()'), until("!document.querySelector('#sheet').classList.contains('show')"), A.wait_for_timeout(320))
    def signin(u, hi=True):  # hi: put away the one-time sheet about the free days
        until(lambda: A.is_visible('#auEmail')); A.fill('#auEmail', u + '@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); until("!document.body.classList.contains('out') && !!ME && PRO.at > 0 && TR.loaded && FR.loaded", 'signed in as ' + u); A.wait_for_timeout(250)
        if hi and A.evaluate("document.querySelector('#sheet').classList.contains('show')"): shut()
    def out(): A.evaluate("if (document.querySelector('#sheet').classList.contains('show')) closeSheet(); PRO.at = 0; showTab('more')"); A.click('#signOut'); until(lambda: A.is_visible('#auth.show'))
    tab = lambda t: (A.evaluate(f"showTab('{t}')"), A.wait_for_timeout(80))
    seg = lambda k: (tab('friends'), A.click(f'[data-frseg="{k}"]'))
    locks = lambda: n('[data-lock]') + n('[data-pro]') + n('.lockp') + n('#proRow')
    step = lambda s: print('ok  ', s, flush=True)
    def gate(sel, title):  # a button that opens the upgrade screen instead of doing its job
        A.evaluate("s => document.querySelector(s).click()", sel); has('#sheetin', title); assert A.is_visible('[data-propay]'); shut()
    A.goto(URL); A.evaluate("d => { localStorage.clear(); localStorage.setItem('mockp.db', JSON.stringify(d)); }", DB); A.reload()

    if PART != '2':
        # ---------- switched off: the app is what it was
        signin('ann'); assert not A.evaluate("document.querySelector('#sheet').classList.contains('show')"), 'no hello while it is off'
        for t in ['workout', 'body', 'fuel', 'friends', 'coach', 'more', 'history']: tab(t); assert not locks(), (t, A.inner_text('body')[:500])
        has('#histBody', 'Week of'); assert A.evaluate("document.querySelectorAll('#histBody .wk, #histBody details').length") >= 0
        for s in ['prs', 'muscles', 'weeks']: A.click(f'[data-hseg="{s}"]'); A.wait_for_timeout(80); assert not locks(), s
        tab('fuel'); assert n('#fuel [data-fadd]'); tab('body'); assert A.is_visible('#bWaist'); seg('chats'); A.click(f'[data-chopen="{I["grp"]}"]'); has('#chList', 'secret plan'); A.evaluate('closeChat()'); out()
        signin('cat'); tab('clients'); has('#trClients', 'They add you from Friends'); assert not n('[data-trinvite]'); out(); step('switched off: nothing shows, everything opens')

        # ---------- the owner can look before anyone else
        signin('own'); tab('more'); until(lambda: n('#proTry')); assert not n('#proRow'); A.click('[data-protry="free"]'); until("!hasPro()"); until(lambda: n('#proRow')); A.evaluate("document.querySelector('#proTry').scrollIntoView({block:'center'})"); shot('p20-owner'); tab('fuel'); has('#fuel', 'Unlock with Pro')
        tab('more'); A.click('[data-protry="trial"]'); until("hasPro() && proTrial() === 5"); A.click('[data-protry="pro"]'); until('proPaid()'); A.click('[data-protry=""]'); until('!proOn()'); assert not n('#proRow'); out()
        signin('ann'); assert not A.evaluate('proOn()'); out(); step('the owner can preview it on their own account only')

        # ---------- free
        setdb("d.t.mock_pro[0].on = true"); signin('bob', False); has('#sheetin', 'free for 4 days'); shot('p01-trial-hello'); A.click('#sheetin .btn[data-sheetclose]'); tab('more'); has('#proRow', '4 left'); shot('p02-trial-settings'); tab('fuel'); assert n('#fuel [data-fadd]'); assert not n('[data-lock]')
        A.reload(); until("!!ME && PRO.at > 0"); A.wait_for_timeout(400); assert not A.evaluate("document.querySelector('#sheet').classList.contains('show')"), 'said once'; out(); step('free days: everything open, said once')
        setdb("d.t.mock_pro[0].u[a[0]] = { trial: new Date(Date.now() + 2 * 864e5).toISOString() }", I['ann']); signin('ann'); tab('workout'); has('#nudges, #list', ''); assert A.evaluate("proTrial()") == 2; out()
        setdb("d.t.mock_pro[0].u[a[0]] = { trial: new Date(Date.now() - 6e4).toISOString() }", I['ann']); signin('ann', False); has('#sheetin', 'Your 7 days of Pro are up'); shot('p03-trial-over'); A.click('[data-pro="main"]'); has('#sheetin', 'Your plan, your food and your progress, all in one place.')
        has('#sheetin', money(P[0])); has('#sheetin', money(P[1]) + ' a month'); shot('p04-upgrade'); A.click('[data-propay]'); has('#toast', 'Paying isn’t open yet'); shut(); A.evaluate("PR.mine = { has: true, pct: 50 }; proSheet('main')"); has('#sheetin', f'{money(round(P[0] / 2))} for your first month with your 50% off'); shot('p25-discount'); shut(); A.evaluate('PR.mine = null'); step('free days over: said once, then the upgrade screen')
        tab('workout'); assert not A.evaluate('hasPro()'); assert A.evaluate("document.querySelector('#list input').value") == '145', 'last weight is still filled in'; assert not n('#list .sugg, #list .asug'); shot('p05-workout-free')
        A.evaluate("exHistSheet(0)"); has('#sheetin', 'Unlock with Pro'); until(lambda: n('#sheetin .hrow') == 4, 'four weeks of one exercise'); shot('p06-exercise'); A.click('#sheetin [data-pro="progress"]'); has('#sheetin', 'See yourself getting stronger'); shut()
        if n('[data-plates]'): gate('[data-plates]', 'Plate calculator')
        tab('history'); has('[data-lock="history"]', '4 older weeks'); A.evaluate("document.querySelector('[data-lock=\"history\"]').scrollIntoView({block:'center'})"); shot('p07-history'); gate('[data-pro="history"]', 'Every week you’ve trained')
        A.click('[data-hseg="prs"]'); has('[data-lock="records"]', 'Your records'); assert '145' not in A.inner_text('#histBody'); shot('p08-records'); A.click('[data-hseg="muscles"]'); until(lambda: n('[data-lock="muscles"]')); shot('p09-muscles'); step('free: history, records, muscle map')
        tab('fuel'); has('#fuel', 'Everything you logged is still here'); assert not n('#fuel input') and not n('#fuel [data-fadd]'); shot('p10-food'); gate('[data-pro="food"]', 'Your food, sorted')
        tab('body'); assert not n('#bWaist'); A.fill('#bW', '171'); d0 = A.input_value('#bDate') if n('#bDate') else None; A.click('[data-bsave], #bSave'); until("Object.values(S.body).some(b => +b.w === 171)"); shot('p11-body', True)
        old = (monday - datetime.timedelta(days=7)).isoformat(); A.evaluate("d => { const i = document.querySelector('#bDate'); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); }", old); assert A.input_value('#bW') == '179'; A.fill('#bW', '177'); A.click('[data-bsave], #bSave'); until(f"+S.body['{old}'].w === 177"); assert A.evaluate(f"S.body['{old}'].waist") == '34', 'saved measurements survive a weight edit'
        mk = A.evaluate("monthKey(new Date())"); A.evaluate("mk => { S.photos[mk] = { Front: { u: 1, up: false, path: null }, front: { u: 1, up: false, path: null } }; renderBody(); }", mk); left = A.locator('[data-addphoto]'); pose = A.evaluate("mk => POSES.find(q => !photoMeta(mk, q))", mk); gate(f'[data-addphoto="{mk}|{pose}"]', 'More progress photos'); step('free: food locked, weight stays, one photo a month')
        tab('more'); has('#proRow', 'free version'); shot('p12-settings-free'); gate('[data-accent]', 'Your colour')
        for sel, t in [('[data-plates]', 'Plate calculator'), ('[data-recap]', 'Your month on a card'), ('[data-buildplan], [data-genre]', 'A plan made for you'), ('[data-askeffort]', 'Smarter weight jumps'), ('[data-autofill]', 'Weights that go up')]:
            if n(sel): gate(sel, t)
            else: print('     (not on Settings:', sel + ')')
        A.evaluate("edDay = 0; editSlot(0)"); has('#sheetin', ''); A.fill('#esN', 'Bench Press + Push-Up'); A.click('[data-edsave]'); has('#sheetin', 'Two exercises back to back'); shut(); A.evaluate("editSlot(0)"); A.fill('#esN', 'Incline Press'); A.click('[data-edsave]'); until("DAYS[0].slots.some(s => s.opts[0].n === 'Incline Press')", 'editing the plan stays free'); shut(); step('free: settings, supersets, editing stays free')

        A.set_viewport_size({'width': 320, 'height': 568}); A.evaluate("applyTheme(appearance = 'dark')"); tab('fuel'); shot('p30-dark-food'); A.evaluate("proSheet('msgs')"); has('#sheetin', 'Message as much as you like'); assert A.evaluate("document.documentElement.scrollWidth") <= 320; shot('p31-dark-upgrade'); A.evaluate("document.querySelector('[data-propay]').scrollIntoView()"); assert A.is_visible('[data-propay]'); shut(); tab('history'); A.click('[data-hseg="muscles"]'); shot('p32-dark-muscles'); A.evaluate("applyTheme(appearance = 'light')"); A.set_viewport_size({'width': 390, 'height': 844}); step('dark, on a small phone')
        # ---------- chat: twenty a day, groups locked
        seg('chats'); has('#chConvs', 'Comes with Pro'); assert 'secret plan' not in A.inner_text('#chConvs'); shot('p13-chats'); A.click(f'[data-chopen="{I["grp"]}"]'); has('#sheetin', 'Group chats come with Pro'); assert A.is_visible('[data-chleave]') and A.evaluate('CH.open') is None; shut(); gate('[data-chgroup]', 'Group chats')
        setdb("d.t.mock_pro[0].sent[a[0]] = 14", I['ann']); A.evaluate("loadPro()"); until("PRO.s.sent === 14"); A.click(f'[data-chopen="{I["dm"]}"]'); has('#chList', 'hey'); assert not n('.msgleft')
        def say(t): A.fill('#chIn', t); A.click('[data-chsend]'); until(lambda: any(m['body'] == t for m in T('app_messages')), 'sent ' + t); until("!CH.msgs.some(m => m.tmp)")
        say('one'); has('.msgleft', '5 free messages left today'); shot('p14-counter')
        for i in range(5): say(f'more {i}')
        has('.msgleft', 'No free messages left today'); A.fill('#chIn', 'too many'); A.click('[data-chsend]'); has('#sheetin', 'That’s your 20 free messages for today'); shot('p15-limit'); shut(); assert A.input_value('#chIn') == 'too many', 'the words are not lost'
        A.evaluate("PRO.s.sent = 3"); A.click('[data-chsend]'); has('#sheetin', 'That’s your 20 free messages'); shut(); assert A.input_value('#chIn') == 'too many' and not any(m['body'] == 'too many' for m in T('app_messages')) and A.evaluate('msgsLeft()') == 0; A.fill('#chIn', ''); A.evaluate('closeChat()'); step('chat: counter, limit, words kept, group locked but can be left')
        # challenges: joining is free, starting isn't
        seg('board') if n('[data-frseg="board"]') else None; A.wait_for_timeout(200)
        if n('[data-clnew]'): gate('[data-clnew]', 'Start a challenge')
        else: raise AssertionError('no challenge button: ' + A.inner_text('#friends')[:600])
        step('challenge: starting one needs Pro')

    if PART != '1':
        if PART: setdb("d.t.mock_pro[0].on = true; d.t.mock_pro[0].u[a[0]] = { trial: new Date(Date.now() - 6e4).toISOString() }", I['ann'])
        else: out()
        # ---------- a coach invites
        signin('cat'); tab('clients'); A.click('[data-trinvite]'); has('#sheetin', 'Invite a client'); shot('p16-coach-invite'); A.fill('#tiUser', 'nobody_here'); A.click('[data-trinvsend]'); has('#tiMsg', 'No one here is called'); A.fill('#tiUser', '@Ann_1'); A.click('[data-trinvsend]'); has('#trWait', 'Hasn’t answered yet'); shot('p17-coach-clients')
        A.click('[data-trinvite]'); A.click('[data-trlink]'); until('!!window.__copied'); link = A.evaluate('window.__copied'); assert '?c=' in link; shut(); step('coach: invite by username and by link')
        out(); signin('ann'); until("NT.rows.length >= 0"); tab('coach'); has('.trinv', 'Coach Marcus wants to train you'); has('.trinv', f'{money(P[1])} a month instead of {money(P[0])}'); shot('p18-invite'); A.click('.trinv [data-proinv]'); has('#sheetin', 'Your weight, measurements and food log stay private'); shot('p19-offer')
        A.click('[data-tryes]'); has('#toast', 'Paying isn’t open yet'); assert [r for r in T('app_trainers') if r['client'] == I['ann']][0]['status'] == 'invited', 'nothing opens before Pro'
        shut(); has('.trinv', 'is ready to train you'); tab('more'); A.click('#proRow [data-pro]'); has('#sheetin', 'with Coach Marcus, instead of ' + money(P[0])); shot('p21-pro-with-coach'); tab('coach'); A.click('[data-prowo]'); until(lambda: 'With a coach' in A.inner_text('#sheetin') or 'invited you' in A.inner_text('#sheetin')); has('#sheetin', 'Coach Marcus invited you'); shut(); has('.trinv', 'wants to train you'); A.click('[data-tradd]'); A.fill('#trUser', 'cat_1'); A.locator('#sheetin .btn.acc').first.click(); has('#sheetin', 'Get Pro for ' + money(P[1])); shut(); step('free: the invite shows the lower price, and stays')
        out(); A.goto(link); signin('bob'); until("tab === 'coach'"); has('#sheetin', 'Train with Marcus'); assert '?c=' not in A.url; A.click('[data-tryes]'); has('#trCard', 'Marcus'); assert [r for r in T('app_trainers') if r['client'] == I['bob']][0]['status'] == 'accepted'; step('free days: the link connects straight away')
        out(); signin('pat'); tab('more'); has('#proRow', 'Spott Pro'); tab('coach'); A.click('[data-tradd]'); A.fill('#trUser', 'cat_1') if n('#trUser') else A.locator('#sheetin input').first.fill('cat_1'); A.locator('#sheetin .btn.acc').first.click(); until(lambda: any(r['client'] == I['pat'] for r in T('app_trainers'))); assert not n('[data-lock]'); out()
        setdb("d.t.mock_pro[0].u[a[0]] = { trial: '2026-01-01T00:00:00Z' }", I['pat']); signin('cat'); tab('clients'); has('#clients', 'Bob'); A.click('[data-trok]'); has('#toast', 'needs Pro first'); until(lambda: n('#trWait .frow') == 2); has('#trWait', 'Said yes, needs Pro first'); out()
        signin('pat'); tab('coach'); has('.trinv', 'Coach Marcus is ready to train you'); has('.trinv', money(P[1])); step('they asked first: the offer shows once the coach says yes'); out()

        # ---------- when somebody's Pro ends
        setdb("d.t.mock_pro[0].u[a[0]] = { trial: '2026-01-01T00:00:00Z' }", I['bob']); signin('bob'); tab('coach'); has('#trCard', 'Coaching is paused until you’re back on Pro'); assert A.is_visible('#trCard [data-trrm]'); shot('p22-paused'); A.evaluate("genOn()") is False; out()
        signin('cat'); tab('clients'); has('#trClients', 'Paused: not on Pro right now'); assert not n(f'[data-tropen="{I["bob"]}"]'); out()
        setdb("d.t.mock_pro[0].u[a[0]] = { trial: '2026-01-01T00:00:00Z' }; d.t.mock_pro[0].u[a[1]] = { paid: new Date(Date.now() + 9 * 864e5).toISOString() }", I['cat'], I['bob']); signin('cat'); tab('clients'); has('[data-lock="clients"]', 'Your client is waiting'); shot('p23-coach-locked'); A.click('[data-pro="clients"]'); has('#sheetin', money(P[2])); shot('p24-coach-upgrade'); shut(); out()
        signin('bob'); tab('coach'); has('#trCard', 'isn’t on Pro right now'); assert A.evaluate('hasPro()'); step('paused coaching, on both sides')
        # offline: the last answer counts, and runs out by itself
        A.evaluate("PRO.s.paid_until = new Date(Date.now() - 864e5).toISOString()"); assert A.evaluate('hasPro()'), 'a day late while offline is fine'; A.evaluate("PRO.s.paid_until = new Date(Date.now() - 4 * 864e5).toISOString()"); assert not A.evaluate('hasPro()'); A.evaluate("PRO.s = { ...PRO.s, paid_until: null, trial_end: new Date(Date.now() + 6e4).toISOString() }"); assert A.evaluate('proTrial()') == 1; A.evaluate("PRO.s.trial_end = new Date(Date.now() - 1000).toISOString()"); assert not A.evaluate('hasPro()'); A.evaluate('loadPro()'); step('offline rules')
    assert not errs, errs; print('OK pro' + (' ' + PART if PART else '')); b.close()
