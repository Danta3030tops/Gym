"""Spott (public/): blocking, reporting, coach approval, the admin card and deleting an account.
Run: python3 -m http.server 8765 (repo root), then python3 dev/tests/smoke-safety.py. Uses mock-public.js, no real database."""
import os, json, time, uuid, datetime
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); mock = open(os.path.join(here, 'mock-public.js')).read(); URL = 'http://127.0.0.1:8765/public/index.html'
now = datetime.datetime.now(datetime.timezone.utc); iso = lambda m: (now - datetime.timedelta(minutes=m)).isoformat().replace('+00:00', 'Z')
I = {n: str(uuid.uuid5(uuid.NAMESPACE_DNS, n)) for n in ['ann', 'bob', 'cat', 'own', 'grp', 'dm']}
prof = lambda n, role='user': dict(id=I[n], username=n + '_1', display_name=n.title(), role=role, color='#0a84ff', bio='', avatar='', created_at=iso(9999))
day = lambda: dict(d='Mon', title='Full body', wd=1, slots=[dict(sets=3, reps='8-12', rest=90, opts=[dict(n='Goblet squat', pat='squat', cues=['x'])])])
DB = dict(users=[dict(id=I[n], email=n + '@x.test', password='longenough1', meta={}) for n in ['ann', 'bob', 'cat', 'own']], seq=100, t=dict(
    app_profiles=[prof('ann'), prof('bob'), prof('cat', 'trainer'), prof('own')], app_admins=[dict(user_id=I['own'])],
    app_routines=[dict(user_id=I[n], routine=[day()], updated_at=iso(500), updated_by=I[n], note='') for n in ['ann', 'bob', 'cat', 'own']],
    app_friends=[dict(id=1, requester=I['ann'], addressee=I['bob'], status='accepted', created_at=iso(900))],
    app_trainers=[dict(id=2, client=I['ann'], trainer=I['cat'], status='pending', photos='no', created_at=iso(800))],
    app_convs=[dict(id=I['grp'], kind='group', title='Crew', created_by=I['ann'], created_at=iso(700), last_at=iso(5), last_text='<b>rude</b> words', invite=None), dict(id=I['dm'], kind='dm', title='', created_by=I['ann'], created_at=iso(700), last_at=iso(6), last_text='hey')],
    app_members=[dict(id=10 + i, conv_id=I[c], user_id=I[u], last_read=iso(1)) for i, (c, u) in enumerate([('grp', 'ann'), ('grp', 'bob'), ('grp', 'own'), ('dm', 'ann'), ('dm', 'bob')])],
    app_messages=[dict(id=21, conv_id=I['grp'], sender=I['own'], body='morning', created_at=iso(9)), dict(id=22, conv_id=I['grp'], sender=I['bob'], body='<b>rude</b> words', created_at=iso(5)), dict(id=23, conv_id=I['dm'], sender=I['bob'], body='hey', created_at=iso(6))]))
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); ctx.add_init_script(mock); ctx.route('**/@supabase/**', lambda r: r.abort())
    def serve(route):  # see smoke-public.py
        for _ in range(5):
            try: return route.fulfill(response=route.fetch())
            except Exception: time.sleep(0.2)
        route.abort()
    ctx.route('http://127.0.0.1:8765/**', serve); A = ctx.new_page(); errs = []
    A.on('pageerror', lambda e: errs.append(str(e))); A.on('console', lambda m: errs.append(m.text) if 'Content Security Policy' in m.text and 'mock.supabase.co' not in m.text else None)
    def until(c, msg='condition not met', timeout=8000):
        t = 0
        while t < timeout:
            try:
                if (A.evaluate(c) if isinstance(c, str) else c()): return
            except Exception: pass
            A.wait_for_timeout(60); t += 60
        raise AssertionError(msg + '\n' + A.inner_text('body')[:900])
    has = lambda sel, txt, msg='': until(lambda: txt in A.inner_text(sel), msg or f'{sel} should say "{txt}"')
    T = lambda t: json.loads(A.evaluate("localStorage.getItem('mockp.db')"))['t'].get(t, [])
    shot = lambda n: os.environ.get('SHOTS') and (A.wait_for_timeout(600), A.screenshot(path=os.path.join(os.environ['SHOTS'], n + '.png')))
    def signin(n):
        until(lambda: A.is_visible('#auEmail')); A.fill('#auEmail', n + '@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); until("!document.body.classList.contains('out') && !!ME", 'signed in as ' + n); until('SF.ready' if not A.evaluate('!!window.__no5') else 'true', 'safety loaded')
    def out(): A.evaluate("closeSheet(); showTab('more')"); A.click('#signOut'); until(lambda: A.is_visible('#auth.show'))
    tab = lambda t: A.evaluate(f"showTab('{t}')")
    seg = lambda k: (tab('friends'), A.click(f'[data-frseg="{k}"]'))
    step = lambda s: print('ok  ', s)
    A.goto(URL); A.evaluate("d => { localStorage.clear(); localStorage.setItem('mockp.db', JSON.stringify(d)); }", DB)
    # before the database update: nothing new shows, nothing breaks
    A.evaluate("localStorage.setItem('no5', '1')"); ctx.add_init_script("if (localStorage.getItem('no5')) window.__no5 = true"); A.reload(); signin('ann'); tab('more'); until(lambda: A.is_visible('#signOut'))
    assert not A.locator('#sfCard').count(); seg('people'); A.click('[data-frview]'); until(lambda: A.is_visible('[data-frrm]')); assert not A.locator('#sheetin [data-sfperson]').count(); out(); A.evaluate("localStorage.removeItem('no5')"); A.reload(); step('works before the database update')
    # report a message in a group, then block the sender
    signin('ann'); seg('chats'); A.click(f'[data-chopen="{I["grp"]}"]'); has('#chList', '<b>rude</b> words'); A.click('[data-chmsg="22"]'); until(lambda: A.is_visible('[data-sfreportmsg]')); shot('s1-message'); A.click('[data-sfreportmsg]')
    has('#sheetin', 'The message is sent along'); A.click('[data-sfwhy="hate"]'); A.fill('#sfNote', 'not ok'); shot('s2-report'); A.click('[data-sfsend]'); has('#sheetin', 'We’ll look at it'); r = T('app_reports')[0]
    assert (r['msg_id'], r['why'], r['note'], r['about']) == (22, 'hate', 'not ok', I['bob']), r; step('report a message')
    A.click('[data-sfblockyes]'); until(lambda: 'rude' not in A.inner_text('#chList') and 'morning' in A.inner_text('#chList'), 'blocked person’s messages go'); assert not T('app_friends'); A.click('[data-chback]')
    until(lambda: A.locator('.cvrow').count() == 1 and 'rude' not in A.inner_text('#chConvs') and 'Tap to see messages' in A.inner_text('#chConvs'), 'their chat and the preview go'); step('block from the report')
    seg('people'); A.click('[data-frnew]'); A.fill('#frUser', 'bob_1'); A.click('[data-fradd]'); has('#frMsg', 'You blocked @bob_1'); A.evaluate('closeSheet()'); A.evaluate("onChatMsg({ id: 99, conv_id: CH.convs[0].id, sender: '%s', body: 'psst' })" % I['bob']); assert 'psst' not in A.inner_text('#toast')
    tab('more'); until(lambda: A.is_visible('#sfCard')); assert A.inner_text('[data-sfblocks]') == '1' and not A.locator('#sfAdmin').count(); A.click('[data-sfblocks]'); has('#sheetin', '@bob_1'); shot('s3-blocked'); A.click('[data-sfunblock]'); until(lambda: not T('app_blocks')); has('[data-sfblocks]', 'None'); step('blocked list and unblock')
    out()
    # a coach has to be approved
    signin('cat'); tab('clients'); has('#trApply', 'Get approved to coach'); A.click('[data-trok]'); has('#toast', 'once you’re approved'); assert T('app_trainers')[0]['status'] == 'pending'
    A.click('[data-trapply]'); A.click('[data-trapplysend]'); has('#caMsg', 'Add a sentence'); A.fill('#caGym', 'Iron <i>House</i>'); A.fill('#caAbout', 'Ten years with beginners'); shot('s4-apply'); A.click('[data-trapplysend]'); has('#trApply', 'Waiting for approval'); step('coach asks for approval'); out()
    # the admin card
    signin('own'); until(lambda: A.evaluate('NT.rows.length') == 2); seg('people'); has('#frNotes', 'Someone sent a report'); has('#frNotes', 'waiting for your approval'); tab('more'); has('#sfAdmin', '@cat_1 wants to coach'); has('#sfAdmin', 'Iron <i>House</i>'); has('#sfAdmin', '<b>rude</b> words'); has('#sfAdmin', 'Reported by @ann_1')
    A.evaluate("document.querySelector('#sfAdmin').scrollIntoView()"); shot('s5-admin'); A.click('[data-sfcoach^="yes"]'); until(lambda: T('app_coaches')[0]['status'] == 'approved'); until(lambda: '@cat_1' not in A.inner_text('#sfAdmin')); step('admin approves a coach')
    A.click('[data-sfact^="suspend"]'); has('#sfAdmin', 'Tap again to suspend'); assert not T('mock_banned'); A.click('[data-sfact^="suspend"]'); has('#sfAdmin', 'Suspended'); has('#sfAdmin', '@bob_1'); A.click('[data-sflift]'); until(lambda: not T('mock_banned')); has('#sfAdmin', 'Nothing waiting'); step('suspend needs two taps and can be lifted'); out()
    signin('cat'); tab('clients'); until(lambda: not A.locator('#trApply').count()); seg('people'); has('#frNotes', 'You’re approved to coach'); tab('clients'); A.click('[data-trok]'); until(lambda: T('app_trainers')[0]['status'] == 'accepted'); step('approved coach accepts the client'); out()
    # delete my account
    signin('ann'); tab('coach'); has('#trCard', 'Cat'); tab('more'); A.click('[data-sfdel]'); shot('s6-delete'); A.click('[data-sfdelyes]'); has('#sfMsg', 'Type your password'); A.fill('#sfPass', 'wrong-one'); A.click('[data-sfdelyes]'); has('#sfMsg', 'isn’t right'); assert any(u['id'] == I['ann'] for u in T('app_profiles'))
    A.evaluate("window.__mockFiles = ['a.jpg', 'b.jpg']"); A.fill('#sfPass', 'longenough1'); A.click('[data-sfdelyes]'); has('#auErr', 'Your account has been deleted'); shot('s7-gone')
    assert not any(u['id'] == I['ann'] for u in T('app_profiles')) and not T('app_trainers') and A.evaluate("window.__mockFiles.length") == 0
    left = A.evaluate("id => Object.keys(localStorage).filter(k => k.startsWith('gymp.') && k.includes(id))", I['ann']); assert not left, left; step('delete account: password, files, data, phone')
    A.fill('#auEmail', 'ann@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); has('#auErr', 'Wrong email or password'); assert not errs, errs
    # the notice on the old address once Spott has its own (config.js movedTo): signed out, then signed in
    ctx.add_init_script("window.GYM_PUBLIC_CONFIG.movedTo = 'https://spott.example/'"); A.goto(URL + '?g=' + 'a' * 32); until(lambda: A.is_visible('#sheetin a[href]'), 'moved notice shows signed out', 12000)
    assert A.evaluate("document.querySelector('#sheetin a').href") == 'https://spott.example/?g=' + 'a' * 32; top = "(() => { const r = document.querySelector('#sheetin a').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#sheetin a') !== null; })()"; until(top, 'the notice is in front, not behind the sign-in screen'); shot('s8-moved'); step('moved notice')
    assert not errs, errs
    print('OK safety'); b.close()
