"""Put the 3D figures together for the app: public/fig3d.js (engine, gear, movements) and public/fig-{a,b}.bin (the two bodies).
   python build.py [folder with lite-a.bin/.json, lite-b.bin/.json; default: here]     Edit the parts in this folder, never public/fig3d.js."""
import sys,json,struct,os,re
D=os.path.dirname(os.path.abspath(__file__)); B=sys.argv[1] if len(sys.argv)>1 else D; O=os.environ.get('FIGOUT') or os.path.join(D,'..','..','..','public')
rd=lambda f:open(os.path.join(D,f)).read()
js="/* Made by dev/public-version/figures3d/build.py. Edit the parts there, not this file. The people come from MakeHuman (CC0). */\nwindow.FIG3D = (() => {\n"+'\n'.join(rd(f) for f in ('person3d.js','kits.js','moves.js','pack.js','variants.js','cam.js'))+"\nreturn { PACK, Stage, Rig, STAND, figPick, frameFor, poseOf, dirOf };\n})();\n"
open(os.path.join(O,'fig3d.js'),'w').write(js); print('fig3d.js',len(js)//1024,'KB')
for s in 'ab':
    if not os.path.exists(os.path.join(B,f'lite-{s}.bin')): print('no lite-'+s+', body left as it is'); continue
    h=json.dumps(json.load(open(os.path.join(B,f'lite-{s}.json'))),separators=(',',':')).encode(); h+=b' '*(-(len(h)+4)%8); b=struct.pack('<I',len(h))+h+open(os.path.join(B,f'lite-{s}.bin'),'rb').read(); open(os.path.join(O,f'fig-{s}.bin'),'wb').write(b); print(f'fig-{s}.bin',len(b)//1024,'KB')
