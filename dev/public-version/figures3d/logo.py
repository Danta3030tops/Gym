from playwright.sync_api import sync_playwright; import pathlib
L=pathlib.Path(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/../../../dev/public-version/logo')
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':900,'height':420}); g.set_content('<body style="margin:0;background:#cfc6bb;display:flex;gap:20px;align-items:center">'+''.join(f'<div style="width:420px">{f.read_text()}</div>' for f in [L/'spott-icon.svg',L/'spott-wordmark.svg'])); g.screenshot(path='logo.png'); b.close()
