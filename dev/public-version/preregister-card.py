#!/usr/bin/env python3
"""The picture people see when a link to the preregister page is shared (1200x630 JPG). Made from the page's own wordmark, lifter, colours and heading style.
Run on a Mac (it uses the rounded system font iPhones show on the page; needs Playwright): python3 dev/public-version/preregister-card.py <first discount, e.g. 20> <out.jpg>
Then give the picture to build-site.py. The repository is public, so keep the picture out of it: it has the real discount on it."""
import base64, os, re, sys
from playwright.sync_api import sync_playwright
if len(sys.argv) != 3 or not sys.argv[1].isdigit(): sys.exit(__doc__)
pre = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/preregister'); read = lambda f, m='r': open(os.path.join(pre, f), m).read()
word = re.search(r'<svg class="word".*?</svg>', read('index.html'), re.S)[0]; b64 = lambda b: base64.b64encode(b).decode()
html = f'''<!DOCTYPE html><meta charset="utf-8"><style>{read('pre.css')}
@font-face{{font-family:Outfit;src:url(data:font/ttf;base64,{b64(open('/System/Library/Fonts/SFNSRounded.ttf', 'rb').read())});font-weight:1 1000}}
body{{position:relative;width:1200px;height:630px;min-height:0;overflow:hidden;background:var(--or)}}
.word{{position:absolute;left:76px;top:70px;width:220px;height:76px}}
h1{{position:absolute;left:72px;bottom:70px;font-size:132px;line-height:.98;text-wrap:initial}}
img{{position:absolute;left:470px;top:34px;width:720px}}
</style>{word}<img src="data:image/webp;base64,{b64(read('hero.webp', 'rb'))}"><h1>{sys.argv[1]}% off<br>your first<br>month</h1>'''
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1200, 'height': 630}); g.set_content(html); g.evaluate('document.fonts.ready'); g.evaluate('document.images[0].decode()')
    assert g.evaluate("document.fonts.check('800 132px Outfit')"), 'the font did not load'
    g.screenshot(path=sys.argv[2], type='jpeg', quality=88); b.close()
size = os.path.getsize(sys.argv[2]); assert size < 300_000, f'{size} bytes: too big for WhatsApp'; print(sys.argv[2], size, 'bytes')
