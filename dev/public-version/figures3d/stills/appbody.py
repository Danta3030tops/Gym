"""The app's bodies: the sculpted muscles are baked into the rest pose, and what changes when a joint moves (arms overhead stretch the chest, a curl shortens the biceps, a deep hip or knee) goes into the per-point corrections the app already blends in.
   python appbody.py a|b   : p4/person-X → p4/app/person-X, ready for lite.py"""
import sys,os,json,numpy as np; S=os.environ['FIGWORK'].rstrip('/')+'/'; sys.path[:0]=[S+'hq',S+'p4']
from still import load,skin,flex; from sub2 import normals,nbr,smooth; import detail; ss=detail.ss
def dq(B,bi,w):
    B=np.array(B,float).reshape(-1,2,4); q0=B[bi[:,0],0]; r=q0*w[:,:1]; u=B[bi[:,0],1]*w[:,:1]
    for i in range(1,4): q=B[bi[:,i],0]; s=np.where((q*q0).sum(1)<0,-1,1)[:,None]*w[:,i:i+1]; r=r+q*s; u=u+B[bi[:,i],1]*s
    l=np.linalg.norm(r,axis=1,keepdims=True); return r/l,u/l
rot=lambda r,p,s=1:p+2*np.cross(s*r[:,:3],np.cross(s*r[:,:3],p)+r[:,3:]*p)
def go(s):
    b=S+'p4/person-'+s; H,R0,bi,w,I,co,Q=load(b); detail.NOSE=True; R=detail.mask(R0,I,H,None,Q); C=json.load(open(S+'p4/calib.json'))[s]; n=len(R); BN=H['bones']; own=lambda f:(w*np.isin(bi,[i for i,x in enumerate(BN) if f(x)])).sum(1)
    Wt=dict(ua=own(lambda n:n.startswith('upperarm')),fa=own(lambda n:n.startswith('lowerarm')),th=own(lambda n:n.startswith('thigh')),ca=own(lambda n:n.startswith('calf')),cl=own(lambda n:n.startswith('clavicle')),tr=own(lambda n:n.startswith('spine') or n=='pelvis'),nk=own(lambda n:n.startswith('neck'))); X=np.stack([I[:,4],I[:,5],I[:,2],I[:,0]],1)/255.; qm=I[Q[:,0],3]; one=[0,0,0,1,0,0,0,0]*len(BN); rest=dict(elbow=8,knee=4,lift=14,hip=4); fx=lambda **k:{q:{**rest,**k} for q in 'rl'}
    detail.folds=lambda R,H,FX:0 # folds are drawn by the app's shading, the mesh is too light for them
    M=lambda P,B,FX:detail.add(P,R,X,Q,qm,H,dict(B=B),FX,Wt)[0]
    P0=M(R.copy(),one,fx()); m=I[:,3]; hard=~np.isin(m,(0,2)); P0[hard]=R[hard]; print(s,'rest shape moved up to',np.linalg.norm(P0-R0,axis=1).max().round(2)); NB=nbr(Q,n); out=np.zeros((n,3)); best=np.full(n,.02); reg=np.zeros(n,int)
    for k,(pose,keys) in enumerate((('arm',('lift',)),('leg',('hip',)),('elb',('elbow',)),('leg',('knee',)))):
        B=C[pose]; f=flex(dict(B=B),H); F={q:{**rest,**{x:f[q][x] for x in keys}} for q in 'rl'}; cor=[0]*8; cor[k*2]=cor[k*2+1]=1; T=M(skin(R,bi,w,I,co,B,cor,[0,0,0,0]),B,F); r,u=dq(B,bi,w); L=rot(r,P0)+2*(r[:,3:]*u[:,:3]-u[:,3:]*r[:,:3]+np.cross(r[:,:3],u[:,:3])); d=rot(r,T-L,-1); d[hard]=0
        d=d+(smooth(d,NB,3,.5)-d)*(~hard)[:,None]
        if k==0: d*=np.where(Wt['ua']+Wt['fa']+Wt['cl']>.5,1,ss(-.1,2.2,np.abs(R[:,2])))[:,None] # one arm up: no step down the middle of the chest
        if k==0: d*=(1-ss(.35,.8,Wt['fa']))[:,None]
        l=np.linalg.norm(d,axis=1); print('  ',pose,keys,'largest correction',l.max().round(2),'points',int((l>.05).sum())); u_=l>best; out[u_]=d[u_]; reg[u_]=k+1; best=np.maximum(best,l)
    # a point has one correction only: where two meet, fade both so no edge shows
    e=np.sort(np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]),1); df=(reg[e[:,0]]!=reg[e[:,1]])&(reg[e[:,0]]>0)&(reg[e[:,1]]>0); ed=np.ones(n); ed[e[df].ravel()]=0; fa=np.minimum(1,smooth(ed,NB,6,.7)*1.15); fa=np.where(reg>0,np.clip((fa-.35)/.6,0,1),1); out*=fa[:,None]
    CO=np.zeros((n,4),'<i2'); CO[:,:3]=np.round(out*2048).clip(-32000,32000); CO[:,3]=reg*(np.abs(out).sum(1)>.01)
    raw=bytearray(open(b+'.bin','rb').read()); inf=np.frombuffer(raw,np.uint8,n*8,n*16).reshape(n,8).copy(); mk=I[:,3]==11; fr=mk&(R[:,0]>H['face'][3]+1)&(np.abs(R[:,2])<4.4); k_=1-ss(3.,4.4,np.abs(R[:,2])); inf[fr,0]=np.maximum(inf[fr,0],(228*k_[fr]).astype(int)); # a soft crease where two muscles meet, for the muscle map
    e_=np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]); f_=np.isin(I[:,3],(0,2))&(I[:,2]>40); k_=f_[e_[:,0]]&f_[e_[:,1]]&(I[e_[:,0],1]!=I[e_[:,1],1])&(I[e_[:,0],3]==I[e_[:,1],3]); B_=(P0[e_[k_,0]]+P0[e_[k_,1]])/2; ix=np.nonzero(f_)[0]; dd=np.full(n,9.); g_={}
    for c_,b_ in zip(map(tuple,np.floor(B_/3).astype(int)),B_): g_.setdefault(c_,[]).append(b_)
    for i_ in ix:
        c_=np.floor(P0[i_]/3).astype(int); l_=[b_ for x in(-1,0,1) for y in(-1,0,1) for z in(-1,0,1) for b_ in g_.get((c_[0]+x,c_[1]+y,c_[2]+z),())]
        if l_: dd[i_]=np.sqrt(((np.array(l_)-P0[i_])**2).sum(1).min())
    inf[ix,5]=(np.exp(-(dd[ix]/1.15)**2)*255).astype(int); raw[n*16:n*24]=inf.tobytes(); pos=np.frombuffer(raw,'<i2',n*4).reshape(n,4).copy(); pos[:,:3]=np.round(P0*256); raw[:n*8]=pos.tobytes(); raw[n*24:n*32]=CO.tobytes(); os.makedirs(S+'p4/app',exist_ok=True); open(S+'p4/app/person-'+s+'.bin','wb').write(raw); json.dump(H,open(S+'p4/app/person-'+s+'.json','w'))
for s in (sys.argv[1] if len(sys.argv)>1 else 'ab'): go(s)
