import sys,http.server,threading,functools; from playwright.sync_api import sync_playwright
F=__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/'; out,js=sys.argv[1],sys.argv[2]; W=int(sys.argv[3]) if len(sys.argv)>3 else 1260
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=F)); threading.Thread(target=sv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']); A=b.new_page(viewport={'width':W,'height':600}); A.on('pageerror',lambda e:print('ERR',str(e)[:900])); A.on('console',lambda m:print('CON',m.text[:400]) if m.type in('error','warning') else None)
    A.goto(f'http://127.0.0.1:{sv.server_port}/t.html'); print(A.evaluate("ready.then(()=>'ready').catch(e=>'FAIL '+e.message)")); print(A.evaluate(js)); A.screenshot(path=F+out+'.png',full_page=True); b.close()
