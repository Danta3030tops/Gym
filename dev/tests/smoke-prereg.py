"""Spott's preregister pages, end to end: the real pages, the real signup function and the real database scripts. Emails and Turnstile are stand-ins.
Run: python3 -m http.server 8765 (repo root), then python3 dev/tests/smoke-prereg.py <a folder where "npm i @electric-sql/pglite" was run>
SHOTS=<folder> saves pictures of every screen."""
import os, re, sys, json, subprocess, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); PORT = 8790; API = f'http://127.0.0.1:{PORT}'; SITE = 'http://127.0.0.1:8765/public/preregister'
srv = subprocess.Popen(['node', os.path.join(here, 'prereg-server.mjs'), sys.argv[1] if len(sys.argv) > 1 else '.', str(PORT)], stdout=subprocess.PIPE, text=True)
def post(path, body=None, ip='1.2.3.4'):
    return json.loads(urllib.request.urlopen(urllib.request.Request(API + path, json.dumps(body or {}).encode(), {'Content-Type': 'application/json', 'x-test-ip': ip})).read())
sql = lambda q, *p: post('/_sql', dict(q=q, p=list(p))); mails = lambda to=None: [m for m in post('/_mails') if not to or m['to'] == [to]]; link = lambda m, page: re.search(re.escape(SITE) + '/' + page + r'/#t=[0-9a-f]{32}', m['text'])[0]
errs = []
try:
    assert srv.stdout.readline().startswith('ready'), 'the test server did not start'
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': int(os.environ.get('W', 390)), 'height': 844}, device_scale_factor=2, reduced_motion='no-preference' if not os.environ.get('SHOTS') else 'reduce'); ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='http://127.0.0.1:8765')
        ctx.route('https://uxxdikfpazjgdipadblt.supabase.co/functions/v1/preregister', lambda r: r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json'}, body='{}' if r.request.method == 'OPTIONS' else json.dumps(post('/fn', json.loads(r.request.post_data)))))
        ctx.route('https://challenges.cloudflare.com/**', lambda r: r.fulfill(content_type='text/javascript', body="if(window.turnstile)throw new Error('the name turnstile is taken');window.turnstile={render(s,o){document.querySelector(s).textContent='(person check)';this.o=o;setTimeout(()=>o.callback('person'),50);return 1},reset(){setTimeout(()=>this.o.callback('person'),50)}}"))
        ctx.add_init_script("window.__noKey || (window.SPOTT_PRE = { url: 'https://uxxdikfpazjgdipadblt.supabase.co/functions/v1/preregister', key: 'k', turnstile: 'site' })")
        def tab(c=ctx):
            g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' or 'Content Security Policy' in m.text else None); g.on('response', lambda r: errs.append(f'{r.status} {r.url}') if r.status >= 400 else None); return g
        ctx.set_default_timeout(5000); A = tab()
        def until(c, msg='condition not met', g=None, timeout=6000):
            g = g or A; t = 0
            while t < timeout:
                try:
                    if (g.evaluate(c) if isinstance(c, str) else c()): return
                except Exception: pass
                g.wait_for_timeout(50); t += 50
            raise AssertionError(msg + '\n' + g.inner_text('body')[:700])
        has = lambda txt, g=None: until(lambda: txt in (g or A).inner_text('body'), f'should say "{txt}"', g)
        def shot(n, full=True, g=None):
            if os.environ.get('SHOTS'): (g or A).wait_for_timeout(350); (g or A).evaluate("document.querySelectorAll('img').forEach(i=>i.loading='eager')"); (g or A).wait_for_timeout(250); (g or A).screenshot(path=os.path.join(os.environ['SHOTS'], n + '.png'), full_page=full)
        def wide(g, what): assert g.evaluate('document.documentElement.scrollWidth <= innerWidth'), what + ' scrolls sideways'
        # before it is set up: the page works, the form is closed
        A.goto(SITE + '/'); has('Opening soon'); assert A.is_disabled('#go'); has('20% off your first month'); has('puts more on the bar, up to 40% off.'); shot('1-soon', False)
        sql('update app_prereg_config set site = $1', SITE)
        # the form
        A.goto(SITE + '/'); has('Get my code'); has('person check'); wide(A, 'the page'); assert not A.is_checked('#news'), 'launch news starts unticked'; assert A.is_checked('[value=lifter]'); assert A.inner_text('#steps').split() == '20% Just you 30% 1 friend 40% 2 friends+'.split(), A.inner_text('#steps'); has('30 days after'); shot('2-form')
        A.click('#steps button:nth-child(3)'); until("document.querySelector('#stage img:nth-child(3)').classList.contains('on')", 'three plates a side'); A.fill('#email', 'nope'); A.click('#go'); has('doesn’t look right'); shot('3-error', False); assert not mails()
        A.fill('#email', ' Ann.Lee@gmail.com '); A.check('[value=coach]'); A.click('#go'); has('Check your email'); has('Ann.Lee@gmail.com'); shot('4-sent', False); first = A.inner_text('#box'); m = mails('ann.lee@gmail.com'); assert len(m) == 1 and 'SPOTT-' not in m[0]['text'], m
        assert sql('select role, news, code from app_prereg') == [dict(role='coach', news=False, code=None)]; assert sql('select count(*)::int n from app_prereg_config where launch_date is null')[0]['n'] == 1
        # opening the link (as an email scanner would) does nothing; the button does
        C = link(m[0], 'confirm'); A.goto(C); has('Confirm my email'); A.wait_for_timeout(300); assert sql('select confirmed_at c from app_prereg')[0]['c'] is None and len(mails()) == 1, 'opening the link must not confirm'; shot('5-confirm', False); wide(A, 'confirm')
        A.click('#go'); has('Your code is in your email'); shot('6-confirmed', False); assert not re.search(r'SPOTT-', A.content()), 'the code is only in the email'; m = mails('ann.lee@gmail.com'); code = sql('select code from app_prereg')[0]['code']; assert len(m) == 2 and code in m[1]['text'] and code in m[1]['html'] and '20%' in m[1]['subject'] + m[1]['text'], m[1]
        assert code not in ' '.join(re.findall(r'https?://\S+', m[1]['text'] + m[1]['html'])), 'no code in a link'
        # their page
        A.click('text=See your discount'); has('20% off'); has('One more friend takes you to 30%'); has('No friends have confirmed yet'); wide(A, 'status'); shot('7-status'); share = A.inner_text('#link'); assert re.fullmatch(re.escape(SITE) + r'\?ref=[A-Za-z0-9]{10}', share), share; assert code not in A.content() and 'gmail' not in A.content()
        wa = urllib.request.unquote(A.get_attribute('#wa', 'href')); assert wa.startswith('https://wa.me/?text=') and share in wa and code not in wa; A.click('#copy'); has('Copied'); assert A.evaluate('navigator.clipboard.readText()') == share
        # the same email again: the same words on the page, the same code in the email
        A.goto(SITE + '/'); has('person check'); A.wait_for_timeout(100); A.fill('#email', 'annlee+x@gmail.com'); A.click('#go'); has('Check your email'); assert A.inner_text('#box').replace('annlee+x@gmail.com', 'Ann.Lee@gmail.com') == first, 'the page says the same thing either way'; assert code in mails('ann.lee@gmail.com')[2]['text']; assert sql('select count(*)::int n from app_prereg')[0]['n'] == 1
        # two friends, on their own phones
        def friend(n, ref=share):
            c = b.new_context(viewport={'width': 390, 'height': 844}); c.route('https://uxxdikfpazjgdipadblt.supabase.co/functions/v1/preregister', lambda r: r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json'}, body='{}' if r.request.method == 'OPTIONS' else json.dumps(post('/fn', json.loads(r.request.post_data), ip='7.7.7.' + str(len(n))))))
            c.route('https://challenges.cloudflare.com/**', lambda r: r.fulfill(content_type='text/javascript', body="if(window.turnstile)throw new Error('the name turnstile is taken');window.turnstile={render(s,o){setTimeout(()=>o.callback('person'),20);return 1},reset(){}}")); c.add_init_script("window.SPOTT_PRE = { url: 'https://uxxdikfpazjgdipadblt.supabase.co/functions/v1/preregister', key: 'k', turnstile: 'site' }")
            g = tab(c); g.goto(ref); has('A friend sent you', g); shot('8-friend', False, g) if n == 'bo' else None; g.goto(SITE + '/?ref=AAAAAAAAAA'); has('A friend sent you', g); g.wait_for_timeout(150); g.fill('#email', n + '@x.test'); g.click('#go'); has('Check your email', g); g.goto(link(mails(n + '@x.test')[0], 'confirm')); g.click('#go'); has('Your code is in your email', g); c.close()
        S = tab(); S.goto(link(m[1], 'status')); has('20% off', S); friend('bo'); up = mails('ann.lee@gmail.com')[-1]; assert '30%' in up['subject'] and 'x.test' not in up['text'] + up['html'] and code not in up['text'], up
        S.reload(); has('30% off', S); has('1 friend confirmed so far', S); friend('cleo'); S.reload(); has('40% off', S); has('That’s the most you can get', S); until("document.querySelector('#stage img:nth-child(3)').classList.contains('on')", g=S); assert 'x.test' not in S.content(); shot('9-status-top', True, S)
        # bots, broken checks, broken email
        n = len(mails()); A.goto(SITE + '/'); has('person check'); A.wait_for_timeout(100); A.evaluate("document.getElementById('website').value = 'http://spam'"); A.fill('#email', 'bot@x.test'); A.click('#go'); has('Check your email'); assert len(mails()) == n and not sql("select 1 from app_prereg where email like 'bot%'"), 'the hidden box stops a bot quietly'
        post('/_set', dict(human=False)); A.goto(SITE + '/'); has('person check'); A.wait_for_timeout(100); A.fill('#email', 'dee@x.test'); A.click('#go'); has('check that you’re a person'); assert len(mails()) == n; post('/_set', dict(human=True, mail=False)); A.wait_for_timeout(120); A.click('#go'); has('couldn’t send the email'); post('/_set', dict(mail=True)); A.wait_for_timeout(120); A.click('#go'); has('Check your email')
        post('/_set', dict(mail=False)); A.goto(link(mails('dee@x.test')[0], 'confirm')); A.click('#go'); has('You’re confirmed'); has('Send it again'); shot('10-mail-failed', False); post('/_set', dict(mail=True)); A.click('#go'); has('Your code is in your email'); assert 'SPOTT-' in mails('dee@x.test')[-1]['text']
        # wrong links, unsubscribe, privacy
        A.goto('about:blank'); A.goto(SITE + '/confirm/#t=' + '0' * 32); A.click('#go'); has('This link doesn’t work'); A.goto('about:blank'); A.goto(SITE + '/status/'); has('That link doesn’t work'); shot('11-bad-link', False)
        sql("update app_prereg set news = true where email = 'dee@x.test'"); A.goto('about:blank'); A.goto(SITE + '/unsubscribe/#t=' + sql("select unsub_t t from app_prereg where email = 'dee@x.test'")[0]['t']); has('Stop launch news'); assert sql("select news from app_prereg where email = 'dee@x.test'")[0]['news']; A.click('#go'); has('unsubscribed'); assert not sql("select news from app_prereg where email = 'dee@x.test'")[0]['news']; shot('12-unsub', False)
        A.goto(SITE + '/privacy/'); has('Reply to any email'); wide(A, 'privacy'); shot('13-privacy')
        # closed, and nothing on any page points at the app
        sql("update app_prereg_config set launch_date = now()::date - 40"); A.goto(SITE + '/'); has('Preregistration has closed'); assert A.is_disabled('#go'); assert post('/fn', dict(act='start', email='z@x.test', role='lifter', human='person')) == dict(error='closed')
        assert post('/fn', dict(act='confirm', t='x' * 500)).get('error') and post('/fn', dict(act='status', t="' or 1=1 --")) == dict(error='link')
        for pg in ['', 'confirm/', 'status/', 'privacy/', 'unsubscribe/']:
            A.goto(SITE + '/' + pg); ls = A.evaluate("[...document.querySelectorAll('a[href]')].map(a=>a.href)"); assert all(l.startswith(SITE) or l.startswith('https://wa.me/') for l in ls), ls; src = open(os.path.join(here, '../../public/preregister', pg, 'index.html')).read(); assert 'danta' not in src.lower() and '../index' not in src
        for x in mails(): assert 'danta' not in x['html'].lower() and set(re.findall(r'https?://[^\s"<>]+', x['html'])) <= {u for u in re.findall(r'https?://[^\s"<>]+', x['html']) if u.startswith(SITE)}, 'emails only link to the preregister site'; assert x['reply_to'] == 'help@spott.test'
        if os.environ.get('SHOTS'): # what the emails look like
            for i, x in enumerate([mails('ann.lee@gmail.com')[0], mails('ann.lee@gmail.com')[1], up]): A.goto('about:blank'); A.set_content(x['html'].replace(SITE + '/logo.png', 'data:image/png;base64,' + __import__('base64').b64encode(open(os.path.join(here, '../../public/preregister/logo.png'), 'rb').read()).decode())); shot(f'mail-{i + 1}', False)
        assert not errs, errs; b.close(); print('preregister pages: OK,', len(post('/_mails')), 'emails')
finally: srv.terminate()
