"""a pose + the full-detail body → a picture. still.py <pose> <out.png> [--w 700] [--spp 64] [--az deg] [--bin person-a] ..."""
import sys,json,os,subprocess,argparse,numpy as np; S=os.environ['FIGWORK'].rstrip('/')+'/'; sys.path[:0]=[S+'p3',S+'hq']
from sub2 import cc,normals,nbr,smooth; from PIL import Image
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); lin=lambda h:[(lambda c:c*c*(c*.305+.682)+c*.0125)(int(h[i:i+2],16)/255) for i in (1,3,5)]
def load(b):
    H=json.load(open(b+'.json')); d=open(b+'.bin','rb').read(); n=H['n']; o=0
    def t(dt,k): 
        nonlocal o; a=np.frombuffer(d,dt,n*k,o).reshape(n,k); o+=a.nbytes; return a
    pos=t('<i2',4); bi=t('u1',4); w=t('u1',4)/255.; I=t('u1',8); co=t('<i2',4); Q=np.frombuffer(d,'<u4',H['q']*4,o).reshape(-1,4).astype(np.int64); return H,pos[:,:3]/256.,bi,w,I,co,Q
def skin(R,bi,w,I,co,B,cor,fold,gs=(1,1,1)):
    B=np.array(B,float).reshape(-1,2,4); q0=B[bi[:,0],0]; r=q0*w[:,:1]; u=B[bi[:,0],1]*w[:,:1]
    for i in range(1,4): q=B[bi[:,i],0]; s=np.where((q*q0).sum(1)<0,-1,1)[:,None]*w[:,i:i+1]; r=r+q*s; u=u+B[bi[:,i],1]*s
    l=np.linalg.norm(r,axis=1,keepdims=True); r/=l; u/=l; p=R.copy(); c=co[:,3]>0; cor=np.array(cor); p[c]+=co[c,:3]/2048.*cor[(co[c,3]-1)*2+np.where(R[c,2]>0,0,1)][:,None]
    if fold[3]>0: y=R[:,1]-fold[2]; fw=ss(.5,4,R[:,0])*ss(-7,-3,y)*(1-ss(4,12,y))*(1-ss(4,8.5,np.abs(R[:,2]))); m=I[:,3]<3; p[m,0]+=fold[0]*fw[m]; p[m,1]+=fold[1]*fw[m]
    v,a=r[:,:3],r[:,3:]; return p+2*np.cross(v,np.cross(v,p)+a*p)+2*(a*u[:,:3]-u[:,3:]*v+np.cross(v,u[:,:3]))
def flex(D,H):
    # how bent each joint is in this pose (0 straight), right then left, in degrees, and how high the arm is raised
    B=np.array(D['B'],float).reshape(-1,2,4); J=H['j']; N=H['bones']
    def pt(b,n): q,d=B[N.index(b)]; v,a=q[:3],q[3]; p=np.array(J[n],float); return p+2*np.cross(v,np.cross(v,p)+a*p)+2*(a*d[:3]-d[3]*v+np.cross(v,d[:3]))
    an=lambda a,b,c:180-np.degrees(np.arccos(np.clip(np.dot(a-b,c-b)/np.linalg.norm(a-b)/np.linalg.norm(c-b),-1,1))); o={}
    for s in 'rl':
        S_,E,W=pt('upperarm_'+s,'upperarm_'+s),pt('lowerarm_'+s,'lowerarm_'+s),pt('hand_'+s,'hand_'+s); Hp,K,A=pt('thigh_'+s,'thigh_'+s),pt('calf_'+s,'calf_'+s),pt('foot_'+s,'foot_'+s); up=pt('spine_03','spine_03')-pt('pelvis','pelvis'); u=E-S_
        o[s]=dict(elbow=an(S_,E,W),knee=an(Hp,K,A),lift=180-np.degrees(np.arccos(np.clip(u@up/np.linalg.norm(u)/np.linalg.norm(up),-1,1))),hip=180-np.degrees(np.arccos(np.clip((K-Hp)@up/np.linalg.norm(K-Hp)/np.linalg.norm(up),-1,1))))
    return o
def main():
    import detail
    a=argparse.ArgumentParser(); a.add_argument('pose'); a.add_argument('out'); [a.add_argument('--'+k,type=t,default=d) for k,t,d in (('w',int,700),('spp',int,64),('az',float,None),('el',float,None),('bin',str,None),('lv',int,1),('set',str,''),('bg',str,'#f5f2ee'),('zoom',float,1),('at',str,''),('raw',str,''),('light',str,'cream'),('rig',str,'cream'),('crop',str,''))]; a=a.parse_args()
    D=json.load(open(S+f'hq/pose-{a.pose}.json'))
    import hashlib; key=hashlib.md5((str(os.path.getmtime((a.bin or S+'p4/person-'+D['who'])+'.bin'))+''.join(open(S+'hq/'+f).read() for f in ('detail.py','sculpt.py','sub2.py',f'pose-{a.pose}.json'))+str(('p4c',a.lv,a.bin,os.environ.get('K'),os.environ.get('PLAIN')))).encode()).hexdigest()[:12]; cf=S+f'hq/cache/{key}.npz'
    os.makedirs(S+'hq/cache',exist_ok=True); H=json.load(open((a.bin or (S+'p4/person-')+D['who'])+'.json')); tag=f'{S}hq/_{os.getpid()}'
    if not os.path.exists(cf):
        H,R,bi,w,I,co,Q=load(a.bin or (S+'p4/person-')+D['who']); R=detail.mask(R,I,H,None,Q); P=skin(R,bi,w,I,co,D['B'],D['cor'],D['fold'])
        # leave out the spare shades, then refine
        keep=[]; at=0
        for k,c in H['parts']:
            if k not in ('shadesV','shadesS'): keep.append(np.arange(at//6,(at+c)//6))
            at+=c
        Q=Q[np.concatenate(keep)]; us=np.unique(Q); mp=np.full(len(P),-1); mp[us]=np.arange(len(us)); Q=mp[Q]; P,R,I,bi,w=P[us],R[us],I[us],bi[us],w[us]; X=np.stack([I[:,4],I[:,5],I[:,2],I[:,0]],1)/255.; mat=I[:,3]; qm=mat[Q[:,0]]
        BN=H['bones']; own=lambda f:(w*np.isin(bi,[i for i,n in enumerate(BN) if f(n)])).sum(1); Wt=np.stack([own(lambda n:n.startswith('upperarm')),own(lambda n:n.startswith('lowerarm')),own(lambda n:n.startswith('thigh')),own(lambda n:n.startswith('calf')),own(lambda n:n.startswith('clavicle')),own(lambda n:n.startswith('spine') or n=='pelvis'),own(lambda n:n.startswith('neck'))],1)
        for _ in range(a.lv): n0=len(Q); P,Q2,R,X,Wt=cc(P,Q,R,X,Wt); qm=np.repeat(qm,4); Q=Q2
        P,R=detail.add(P,R,X,Q,qm,H,D,flex(D,H),dict(zip(('ua','fa','th','ca','cl','tr','nk'),Wt.T)))
        N=normals(P,Q); RN=normals(R,Q); T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); M=np.concatenate([qm,qm]); n=len(P); Ps,Ns,Rs,RNs,Xs,Ts,Ms=[P],[N],[R],[RN],[X],[T],[M]
        for g in D['gear']:
            p=np.array(g['p']).reshape(-1,3); gn=np.array(g['n']).reshape(-1,3); G=np.array(g['R']); Ps.append(p*g['s']@G.T+g['at']); Ns.append(gn@G.T); Rs.append(p); RNs.append(gn); Xs.append(np.zeros((len(p),4))); t=np.array(g['i']).reshape(-1,3); Ts.append(t+n); Ms.append(np.array(g['m'])[t[:,0]]); n+=len(p)
        P,N,R,RN,X=[np.concatenate(z).astype('<f4') for z in (Ps,Ns,Rs,RNs,Xs)]; T=np.concatenate(Ts).astype('<i4'); M=np.concatenate(Ms).astype('u1'); open(cf+'.tmp','wb').write(np.int32([len(P),len(T)]).tobytes()+b''.join(z.tobytes() for z in (P,N,R,RN,X,T,M))); os.replace(cf+'.tmp',cf)
    import shutil; os.path.exists(tag+'.bin') or os.link(cf,tag+'.bin'); T=range(int(np.fromfile(cf,'<i4',2)[1]))
    c=D['cam']; az,el=np.radians(c['az'] if a.az is None else a.az),np.radians(c['el'] if a.el is None else a.el); d=np.array([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)]); ctr=np.array(eval(a.at) if a.at else c['at'],float); DD=330; W=a.w; Hh=round(W*D['H']/D['W']); eye=ctr+d*DD; rx=np.cross([0,1,0],d); rx/=np.linalg.norm(rx); fz=np.array([d[0],0,d[2]]); fz/=np.linalg.norm(fz)
    J=H['j']; ab=lambda v:[v[0],v[1],abs(v[2])]; col=dict(skin='#8a5a3c',acc='#ff6a00',cloth='#1b1816' if H['sex']=='b' else '#2c2a29',top='#1b1816',shoe='#f1ece6',sole='#f4f1ec',hair='#0f0c0b',frame='#1d1a18',mask='#171412',print='#f8f1e8',cloth2='#4a433e'); pr={k:lin(v) for k,v in col.items()}
    pr.update(fem=[1 if H['sex']=='b' else 0],hem=[H['hem']],leg=[H.get('leg',H['hem'])],waist=[H['waist']],top0=H['top'][0],top1=H['top'][1],face=H['face'],face2=H['face2'],hipy=[J['thigh_r'][1]],elb=ab(J['lowerarm_r']),knee=ab(J['calf_r']),ank=ab(J['foot_r']),wri=ab(J['hand_r']),eye=eye,dir=d,tan=[c['zoom']/a.zoom/2/DD],ctr=[ctr[0],0,ctr[2]],envt=[.36,.36,.38],envb=[.20,.18,.16],gnd=[.62,.58,.54])
    if a.light=='orange': pr.update(envb=[.27,.15,.09],gnd=[.71,.44,.30])
    c0=np.array([ctr[0],62,ctr[2]]); LT=lambda r,u,f,s,e,t=c0: [*(c0+rx*r+np.array([0,1,0])*u+fz*f),*t,*s,*e] # right, up, towards the camera
    LS={'cream':[LT(-120,95,120,(46,46),(7.4,7.1,6.7)),LT(150,20,110,(40,70),(1.15,1.2,1.3)),LT(-135,45,-110,(16,85),(12,12.2,12.8)),LT(140,60,-105,(18,85),(15,15,15.4)),LT(0,175,-10,(60,45),(3.6,3.6,3.7))],
        'studio':[LT(-135,105,85,(34,34),(17,16.2,15.2)),LT(160,30,95,(30,70),(1.5,1.55,1.7)),LT(-150,40,-95,(14,85),(13,13.2,14)),LT(150,55,-95,(16,85),(22,21.6,21.6)),LT(0,175,20,(45,30),(7,7,7.2))],
        'side':[LT(-165,85,45,(30,40),(21,20,18.8)),LT(120,40,130,(40,70),(1.3,1.35,1.5)),LT(-120,40,-120,(12,85),(10,10.2,11)),LT(150,50,-80,(18,85),(26,25.4,25)),LT(0,175,30,(45,30),(8,8,8.2))]}; lights=LS[a.rig]
    pr.update({k:[float(x) for x in v.split(',')] for k,v in (z.split('=') for z in a.set.split(';') if z)})
    with open(tag+'.txt','w') as f:
        for k,v in pr.items(): f.write(k+' '+' '.join(f'{x:.6g}' for x in v)+'\n')
        for l in lights: f.write('light '+' '.join(f'{x:.6g}' for x in l)+'\n')
    cr=[str(int(float(v)*(W if i%2==0 else Hh))) for i,v in enumerate(a.crop.split(','))] if a.crop else []
    subprocess.check_call([S+'hq/trace',tag+'.bin',tag+'.txt',S+'hq/logo.bin',tag+'.f32',str(W),str(Hh),str(a.spp),*cr]); O=np.fromfile(tag+'.f32','<f4').reshape(Hh,W,11); [os.remove(tag+e) for e in ('.bin','.txt','.f32')]
    if a.raw: np.save(a.raw,O.astype('f2' if 0 else 'f4'))
    im=grade(O); im.save(a.out.replace('.png','.a.png')); bg=Image.new('RGBA',im.size,a.bg); bg.alpha_composite(im); bg=bg.convert('RGB'); (bg.crop([int(x) for x in cr]) if cr else bg).save(a.out); print('ok',a.out,len(T),'triangles')
def grade(O,ex=1.0,sh=(30/255,25/255,22/255)):
    c,al=O[:,:,:3]*ex,O[:,:,3]; s=np.clip(O[:,:,4],0,1)*.62; c=c/np.maximum(al,1e-4)[:,:,None]; x=c; y=x*(1+x/9.)/(1+x*.62)*1.16; y=np.clip(y,0,1)**(1/2.2); y=y+(y*y*(3-2*y)-y)*.35 # a gentle film curve
    A=al+(1-al)*s; rgb=(y*al[:,:,None]+np.array(sh)*((1-al)*s)[:,:,None])/np.maximum(A,1e-4)[:,:,None]; return Image.fromarray((np.clip(np.dstack([rgb,A]),0,1)*255+.5).astype(np.uint8),'RGBA')
if __name__=='__main__': main()
