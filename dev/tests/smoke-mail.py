"""Spott (public/): links in emails asked for in the iPhone app. The app waits for the confirmation and starts setup itself; the website only points back to the app.
Run: python3 -m http.server 8765 (repo root), then python3 dev/tests/smoke-mail.py. Uses mock-public.js, no real database, no real email. SHOTS=<folder> keeps pictures."""
import os, json, time
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); mock = open(os.path.join(here, 'mock-public.js')).read(); URL = 'http://127.0.0.1:8765/public/index.html'
SITE = 'https://danta3030tops.github.io/Gym/public/'; IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
def serve(route):  # see smoke-public.py
    for _ in range(5):
        try: return route.fulfill(response=route.fetch())
        except Exception: time.sleep(0.2)
    route.abort()
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; step = lambda s: print('ok  ', s)
    def page(app=False, ua=IPHONE):
        c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', user_agent=ua); c.add_init_script(mock); c.add_init_script('window.__mockConfirmEmail = true')
        if app: c.add_init_script(f"window.SpottApp = {{ web: '{SITE}' }}")
        c.route('**/@supabase/**', lambda r: r.abort()); c.route('http://127.0.0.1:8765/**', serve); A = c.new_page(); A.on('pageerror', lambda e: errs.append(str(e))); return A
    def until(A, js, msg, timeout=9000):
        t = 0
        while t < timeout:
            try:
                if A.evaluate(js): return
            except Exception: pass
            A.wait_for_timeout(60); t += 60
        raise AssertionError(msg + '\n' + A.inner_text('body')[:600])
    shot = lambda A, n: os.environ.get('SHOTS') and (A.wait_for_timeout(700), A.screenshot(path=os.path.join(os.environ['SHOTS'], n + '.png')))
    says = lambda A, t: until(A, f"document.getElementById('auth').innerText.includes({json.dumps(t)})", f'should say "{t}"')
    def signup(A, name):
        until(A, "!!document.querySelector('#auth.show')", 'sign-in screen'); A.click('[data-aumode="up"]'); A.fill('#auUser', name); A.fill('#auEmail', name + '@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); says(A, 'We sent a confirmation link')
    confirm = lambda A: A.evaluate("() => { const d = JSON.parse(localStorage.getItem('mockp.db')); d.users.forEach(u => delete u.unconfirmed); localStorage.setItem('mockp.db', JSON.stringify(d)); }")
    # the app: waits, then goes on to setup by itself
    A = page(app=True); A.goto(URL); signup(A, 'ann_1'); assert A.evaluate('__mailTo') == SITE + '?app=1'; says(A, 'come back here to set up your account'); shot(A, 'mail-1-app-waits')
    A.click('#auWait'); says(A, 'Not confirmed yet'); assert not A.is_visible('#onb'); assert 'longenough1' not in A.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'mockp.db'))")
    confirm(A); until(A, "document.getElementById('onb').classList.contains('show')", 'setup starts in the app without a tap'); assert A.evaluate('WAIT') is None; shot(A, 'mail-2-app-setup'); step('app: waits for the email link, then setup starts there')
    A = page(app=True); A.goto(URL); signup(A, 'bob_1'); confirm(A); A.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); until(A, "document.getElementById('onb').classList.contains('show')", 'coming back to the app checks at once', 1500); step('app: checks at once when you come back')
    A = page(app=True); A.goto(URL); signup(A, 'cat_1'); A.click('.au-link[data-aumode="in"]'); assert A.evaluate('WAIT') is None; confirm(A); A.wait_for_timeout(5600); assert not A.is_visible('#onb'); A.click('[data-aumode="forgot"]'); A.fill('#auEmail', 'cat_1@x.test'); A.click('#auGo'); says(A, 'Choose a new password there'); assert A.evaluate('__mailTo') == SITE + '?app=1' and not A.locator('#auWait').count(); step('app: leaving the screen stops the wait; reset links are marked too')
    # the website, opened from one of those emails
    A = page(); A.goto(URL); A.evaluate("localStorage.setItem('gymp-auth', 'someone-else')"); A.goto(URL + '?app=1#access_token=secret-token&refresh_token=r&type=signup'); says(A, 'Email confirmed'); shot(A, 'mail-3-web-confirmed')
    assert A.get_attribute('#auth a.au-go', 'href') == 'spottfitness://open' and not A.is_visible('#onb') and not A.is_visible('#auSeg'); assert A.url == URL, A.url; assert A.evaluate("localStorage.getItem('gymp-auth')") == 'someone-else'; step('website: confirmed, points to the app, no setup, no sign-in kept')
    A = page(); A.goto(URL + '?app=1#error=access_denied&error_code=otp_expired&error_description=x&sb='); says(A, 'This link has expired'); assert A.url == URL; shot(A, 'mail-4-web-expired'); A.reload(); says(A, 'Welcome back'); step('website: used-up link')
    A = page(ua='Mozilla/5.0 (Windows NT 10.0) Chrome/130'); A.goto(URL + '?app=1#access_token=t&type=signup'); says(A, 'Email confirmed'); assert not A.locator('#auth a.au-go').count(); step('website on a computer: no app button')
    A = page(); A.goto(URL); signup(A, 'dee_1'); assert A.evaluate('__mailTo') == URL; says(A, 'come back and sign in'); assert not A.locator('#auWait').count(); confirm(A)
    A.click('.au-go[data-aumode="in"]'); A.fill('#auEmail', 'dee_1@x.test'); A.fill('#auPass', 'longenough1'); A.click('#auGo'); until(A, "document.getElementById('onb').classList.contains('show')", 'setup on the website for website sign-ups'); step('website sign-up works as before')
    s = A.evaluate("localStorage.getItem('gymp-auth')"); A.goto(URL + '?app=1#access_token=t&type=recovery'); assert A.evaluate('FROMAPP') == 'newpw' and 'type=recovery' in A.url and '?app' not in A.url; A.evaluate("showAuth('newpw')"); A.fill('#auPass', 'anotherlong1'); A.click('#auGo'); says(A, 'Password changed')
    assert A.evaluate("localStorage.getItem('gymp-auth')") is None and A.locator('#auth a.au-go').count() == 1; step('website: new password saved, back to the app')
    assert not errs, errs; b.close(); print('OK mail')
