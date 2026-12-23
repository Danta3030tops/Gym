#!/usr/bin/env python3
"""Puts Spott together as a folder that stands on its own, ready to be served from its own web address.
Run from anywhere: python3 dev/public-version/build-site.py <empty output folder> [domain, e.g. spott.fit]
Before launch: python3 dev/public-version/build-site.py <empty output folder> <domain> --preregister --offer=<first discount>,<highest discount> --card=<picture from preregister-card.py>
  builds only the preregister pages, with nothing in it that shows where the app is. The offer and the picture are for the preview people see when a link is shared; they are given here because this repository is public.
In this repo Spott borrows four files from the couple app one folder up; here they are copied in and the links to them changed.
Nothing else differs, so keep editing public/ and run this again for each release. With a domain it also writes the CNAME file GitHub Pages needs."""
import os, re, shutil, sys
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); shared = ['data.js', 'data-qxeen.js', 'figures.js', 'library.js']
only = '--preregister' in sys.argv; opt = dict(re.findall(r'^--(offer|card)=(.+)$', '\n'.join(sys.argv), re.M)); sys.argv = [a for a in sys.argv if not a.startswith('--')]
if len(sys.argv) < 2: sys.exit(__doc__)
out = os.path.abspath(sys.argv[1])
if os.path.exists(out) and os.listdir(out): sys.exit(f'{out} is not empty. Give an empty or new folder.')
if only:
    offer = re.fullmatch(r'(\d{1,2}),(\d{1,2})', opt.get('offer', '')); card = opt.get('card', '')
    if len(sys.argv) < 3 or not offer or not os.path.isfile(card): sys.exit('The preregister pages need the domain, --offer and --card.\n' + __doc__)
    first, top = offer.groups(); page = f'https://{sys.argv[2].strip()}/preregister/'; pic = f'share-{first}.jpg' # a new discount gets a new name, so apps that kept the old picture fetch the new one
    # no og:url: Facebook opens that address for a shared link, which may drop a friend's ?ref=
    tags = ''.join(f'<meta {k}="{n}" content="{v}">\n' for k, n, v in [('property', 'og:type', 'website'), ('property', 'og:site_name', 'Spott'), ('property', 'og:title', f'{first}% off your first month of Spott'),
        ('property', 'og:description', f"Spott is a gym app that's coming soon. Preregister to get your code, then bring friends for up to {top}% off."), ('property', 'og:image', page + pic), ('property', 'og:image:width', '1200'), ('property', 'og:image:height', '630'),
        ('property', 'og:image:alt', f'{first}% off your first month, next to a lifter in Spott kit pressing a loaded bar overhead'), ('name', 'twitter:card', 'summary_large_image')])
    shutil.copytree(os.path.join(root, 'public/preregister'), os.path.join(out, 'preregister'), ignore=shutil.ignore_patterns('.DS_Store'))
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=preregister/"><title>Spott</title>\n<link rel="icon" href="preregister/icon.png">\n' + tags + '</head><body><a href="preregister/">Preregister for Spott</a></body></html>\n')
    p = os.path.join(out, 'preregister/index.html'); s = open(p, encoding='utf-8').read(); icon = '<link rel="icon" href="icon.png">\n'; assert s.count(icon) == 1; open(p, 'w', encoding='utf-8').write(s.replace(icon, icon + tags)); shutil.copy(card, os.path.join(out, 'preregister', pic))
    open(os.path.join(out, 'CNAME'), 'w').write(sys.argv[2].strip() + '\n')
    open(os.path.join(out, '.nojekyll'), 'w').close(); print('Built the preregister pages in', out); sys.exit()
shutil.copytree(os.path.join(root, 'public'), out, dirs_exist_ok=True, ignore=shutil.ignore_patterns('.DS_Store'))
for f in shared: shutil.copy(os.path.join(root, f), out)
for name, old, new in [('index.html', 'src="../', 'src="'), ('sw.js', "'../", "'./")]:
    p = os.path.join(out, name); s = open(p, encoding='utf-8').read()
    if s.count(old) != len(shared): sys.exit(f'{name}: expected {len(shared)} links to shared files, found {s.count(old)}. Update this script.')
    s = s.replace(old, new)
    if name == 'sw.js': s, n = re.subn(r"const VERSION = '(gymp-v\d+)'", r"const VERSION = '\1-own'", s); assert n == 1
    open(p, 'w', encoding='utf-8').write(s)
p = os.path.join(out, 'config.js'); s = open(p, encoding='utf-8').read(); s, n = re.subn(r'movedTo: "[^"]*"', 'movedTo: ""', s); assert n == 1; open(p, 'w', encoding='utf-8').write(s) # the new address is where people have moved to
if len(sys.argv) > 2: open(os.path.join(out, 'CNAME'), 'w').write(sys.argv[2].strip() + '\n')
open(os.path.join(out, '.nojekyll'), 'w').close(); print('Built', out)
