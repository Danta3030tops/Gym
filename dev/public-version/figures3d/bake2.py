from bake1 import *; from snet import *; import sys
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
FING=[f+'_0'+str(i) for f in ('index','middle','ring','pinky','thumb') for i in (1,2,3)]
BN=['pelvis','spine_01','spine_02','spine_03','neck_01','head']+[n+'_'+s for s in 'rl' for n in ['clavicle','upperarm','upperarm_b','lowerarm','lowerarm_b','hand','thigh','calf','foot','ball']+FING]
MAT=dict(skin=0,eye=1,cloth=2,shoe=3,sole=4,bun=5)
def split(P,W,names,J):
    w=np.zeros((len(P),len(BN)))
    for i,n in enumerate(names):
        if n[:-2] in ('upperarm','lowerarm'):
            a,b=J[n][0],J[('lowerarm' if n[0]=='u' else 'hand')+n[-2:]][0]; t=np.clip((P-a)@(b-a)/((b-a)@(b-a)),0,1); t=ss(.05,.95,t) if n[0]=='l' else ss(0,.8,t); w[:,BN.index(n)]+=W[:,i]*(1-t); w[:,BN.index(n[:-2]+'_b'+n[-2:])]+=W[:,i]*t
        else: w[:,BN.index(n)]+=W[:,i]
    o=np.argsort(-w,1)[:,:4]; v=np.take_along_axis(w,o,1); return o,v/v.sum(1,keepdims=True)
def ao(parts,dirs=160,res=300):
    """how much open sky each point sees"""
    V=np.concatenate([p for p,n in parts]); N=np.concatenate([n for p,n in parts]); rng=np.random.default_rng(3); i=np.arange(dirs)+.5; ph=np.arccos(1-2*i/dirs); th=np.pi*(1+5**.5)*i; D=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1); acc=np.zeros(len(V)); tot=np.zeros(len(V))
    for d in D:
        r=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); r/=np.linalg.norm(r); u=np.cross(r,d); c=V.mean(0); s=res/130; x=((V-c)@r*s+res/2).astype(int).clip(1,res-2); y=((V-c)@u*s+res/2).astype(int).clip(1,res-2); z=V@d; zb=np.full((res,res),-1e9); np.maximum.at(zb,(y,x),z)
        for a,b in ((0,1),(1,0)): zb=np.maximum(zb,np.maximum(np.roll(zb,1,a),np.roll(zb,-1,a))) if a==0 else np.maximum(zb,np.maximum(np.roll(zb,1,1),np.roll(zb,-1,1)))
        c_=np.clip(N@d,0,1); vis=z>zb[y,x]-1.3-1.2*(1-c_); acc+=c_*vis; tot+=c_
    return np.nan_to_num(acc/np.maximum(tot,1e-6))
def dqs(C,vi,wi,P):
    Q=C.reshape(-1,8); q=Q[vi]; s=np.sign((q[:,:,:4]*q[:,:1,:4]).sum(2)); s[s==0]=1; b=(q*(wi*s)[:,:,None]).sum(1); b/=np.linalg.norm(b[:,:4],axis=1)[:,None]; r,u=b[:,:4],b[:,4:]
    return rotq(r,P)+2*(r[:,3:]*u[:,:3]-u[:,3:]*r[:,:3]+np.cross(r[:,:3],u[:,:3])),r
def rotq(r,v): return v+2*np.cross(r[:,:3],np.cross(r[:,:3],v)+r[:,3:]*v)
def corr(sex,P,NB,vi,wi,J):
    # what the skin does at the end of the range (arm overhead, deep squat, full curl), as a per-point correction
    import json; C=json.load(open('calib.json'))[sex]; out=np.zeros((len(P),4)); z=P[:,2]
    for reg,(pose,jn,rad,it,am) in enumerate((('arm','upperarm',15,110,1.),('leg','thigh',13,50,.9),('elb','lowerarm',7,22,.8),('leg','calf',9,30,.8))):
        w,r=dqs(np.array(C[pose]),vi,wi,P); m=np.zeros(len(P))
        for s in 'rl': m=np.maximum(m,1-ss(rad*.55,rad,np.linalg.norm(P-J[jn+'_'+s][0],axis=1)))
        near=m>0; far=smooth(near.astype(float),NB,6)>0; r0=r.copy(); rs=smooth(r,NB,it,.9,far); rs/=np.linalg.norm(rs,axis=1)[:,None]; sp=smooth(w,NB,it,.9,far); s0=smooth(P,NB,it,.9,far); t=sp+rotq(rs,P-s0); d=t-w; inv=r*[-1,-1,-1,1]; d=rotq(inv,d)*(m*am)[:,None]; d=smooth(d,NB,4,.6,near); l=np.linalg.norm(d,axis=1); print('corr',jn,'max',l.max().round(2)); use=l>.02; use&=(l>np.linalg.norm(out[:,:3],axis=1)); out[use,:3]=d[use]; out[use,3]=reg+1
    out[:,:3]*=2048; return np.round(out).clip(-32000,32000).astype('<i2')
def span(P,Q,inn):
    """stretch the marked patch like a drum skin between its rim, so no trace of the points under it is left (solved exactly, not by smoothing)"""
    ix=np.nonzero(inn)[0]; mp=np.full(len(P),-1); mp[ix]=np.arange(len(ix)); q=Q[(mp[Q]>=0).any(1)]; e=np.unique(np.sort(np.stack([q,np.roll(q,-1,1)],2).reshape(-1,2),1),axis=0); n=len(ix); L=np.zeros((n,n)); B=np.zeros((n,3)); a,b=mp[e[:,0]],mp[e[:,1]]
    for x,y,vy in ((a,b,e[:,1]),(b,a,e[:,0])):
        s=x>=0; np.add.at(L,(x[s],x[s]),1); t=s&(y>=0); np.add.at(L,(x[t],y[t]),-1); t=s&(y<0); np.add.at(B,x[t],P[vy[t]])
    R=P.copy(); R[ix]=np.linalg.solve(L+np.eye(n)*1e-9,B); return R
def hips(P,NB,hip,arm):
    """a man's hips: the side runs smoothly from the waist into the thigh (no dip at the hip joint), and the seat is flatter. Half-widths and depths in % of height, by height above the hip joint."""
    y=P[:,1]-hip[1]; az=np.abs(P[:,2]); ys=np.arange(-18,17,1.); ok=arm<.05; W0=np.array([az[ok&(np.abs(y-v)<.6)].max() for v in ys]); T=np.interp(ys,[-18,-14,-11,-8,-5,-2,0,2,4,6,8,10,13,16],[W0[0],9.45,9.45,9.45,9.42,9.32,9.2,9.02,8.8,8.55,8.32,np.interp(10,ys,W0),np.interp(13,ys,W0),W0[-1]])
    w0,t=np.interp(y,ys,W0),np.interp(y,ys,T); k=ss(.50,.98,az/w0)*ok*ss(-18,-14,y)*(1-ss(10,14,y)); D=np.zeros_like(P); D[:,2]=np.sign(P[:,2])*(t-w0)*k
    b=ok&(np.abs(az-4)<1.2); B0=np.array([P[b&(np.abs(y-v)<.7),0].min() for v in ys]); TB=np.interp(ys,[-18,-14,-11,-8,-6,-4,-2,0,2,4,6,8,10,16],[B0[0],B0[4],-2.30,-2.62,-3.0,-3.42,-3.75,-3.92,-3.86,-3.62,-3.28,-3.05,np.interp(10,ys,B0),B0[-1]]); D[:,0]=(np.interp(y,ys,TB)-np.interp(y,ys,B0))*ss(.5,-2.2,P[:,0])*ok*ss(-16,-11,y)*(1-ss(9,12,y))*(1-ss(8,10.5,az)*.6)
    return P+smooth(D,NB,10,.6)
def trousers(P,N,hip,knee,ank,arm):
    """how far slim joggers stand off the leg: close on the thigh, straight from the calf down to a ribbed cuff"""
    q=np.stack([P[:,0],P[:,1],np.abs(P[:,2])],1); up=q[:,1]>knee[1]; c=np.where(up[:,None],knee+(hip-knee)*np.clip((q[:,1]-knee[1])/(hip[1]-knee[1]),0,1)[:,None],knee+(ank-knee)*np.clip((knee[1]-q[:,1])/(knee[1]-ank[1]),0,1.1)[:,None]); v=q-c; r=np.hypot(v[:,0],v[:,2]); a=np.degrees(np.arctan2(v[:,2],v[:,0]))
    ok=(arm<.05)&(q[:,1]<hip[1]-8)&(q[:,1]>5); ys=np.arange(5,hip[1]-7,1.); as_=np.arange(-180,180,15); G=np.zeros((len(ys),24))
    for i,yy in enumerate(ys):
        s=ok&(np.abs(q[:,1]-yy)<.6); j=np.rint((a[s]+180)/15).astype(int)%24; n=np.bincount(j,minlength=24); m=np.bincount(j,r[s],24)/np.maximum(n,1); bad=n==0; m[bad]=np.interp(np.nonzero(bad)[0],np.nonzero(~bad)[0],m[~bad],period=24); G[i]=m
    at=lambda y_:G[np.abs(ys-y_).argmin()]; yc=knee[1]-(knee[1]-ank[1])*.30; ye=CUFF[1]+1.3; T=G+.58
    for i,yy in enumerate(ys):
        if yy<yc: u=np.clip((yc-yy)/(yc-ye),0,1); T[i]=np.maximum(T[i],(at(yc)+.60)*(1-u)+(at(ye)+1.0)*u)
        if yy<ye: u=np.clip((ye-yy)/1.5,0,1); T[i]=T[i]*(1-u)+(G[i]+.30)*u
        if knee[1]-5<yy<knee[1]+6: T[i]=np.maximum(T[i],((G[max(0,i-6):i+7]).mean(0)+.72))
    y_=np.clip(q[:,1]-5,0,len(ys)-1.001); i=y_.astype(int); f=y_-i; b=(a+180)/15; j=b.astype(int)%24; g=b-np.floor(b); D=T-G; o=(D[i,j]*(1-g)+D[i,(j+1)%24]*g)*(1-f)+(D[i+1,j]*(1-g)+D[i+1,(j+1)%24]*g)*f
    o=np.where(q[:,1]>hip[1]-9,.50+0*o,o)
    return np.maximum(o,.30)
LEGG=6.9; CUFF=(7.0,9.3) # joggers: bottom and top of the ribbed cuff
def make(sex):
    X,J,names,P,Q,W=body(sex); globals()['EYEY']=X[VG['helper-r-eye'][0][0]:VG['helper-r-eye'][0][1]+1].mean(0)[1]; n=len(P); NB=nbr(Q,n); N=normals(P,Q); pr=prims(sex,P,J); fem=sex=='b'
    arm=sum(W[:,i] for i,k in enumerate(names) if k[:5] in ('upper','lower','hand_') or k[:-2] in FING); hw=W[:,names.index('head')]; hip=J['thigh_r'][0]; knee=J['calf_r'][0]; ank=J['foot_r'][0]
    # muscles: which, how sure, and the groove between neighbours
    pp=np.array(pr['p']); keep=~((pp[:,9]==0)&(pp[:,10]>0)&(pp[:,10]<5))&(pp[:,9]<20)&~((pp[:,9]==0)&(np.abs(pp[:,2])>2.5)&(pp[:,10]==0)&(pp[:,1]>65)&(pp[:,1]<78)); pr['p']=pp[keep].tolist(); D,idn=classify(P,pr,W,names); o=np.argsort(D,1); r=np.arange(len(P)); d1=D[r,o[:,0]]; so=np.isin(np.arange(15),[1,7,8,9,10,11]); pz=np.array(pr['p']); sd_=np.sign(pz[:,2]+pz[:,5]); i0=idn[o[:,0]]; same=(idn[None]==i0[:,None])&so[i0][:,None]&(sd_[None]==sd_[o[:,0]][:,None]); same[r,o[:,0]]=True; d2=np.where(same,99,D).min(1); ids=idn[o[:,0]]; rank=0
    # each point belongs softly to one or two muscles, so the colour fades at the edges
    d0=np.where(idn==0,D,99).min(1); M_=np.stack([np.where(idn==m,D,99).min(1) for m in range(15)],1); M_[:,0]=np.minimum(M_[:,0],2.6); e=np.exp(-(M_-M_.min(1,keepdims=True))/.45); e/=e.sum(1,keepdims=True); e=e*(1-ss(1.0,2.6,M_)); ky=knee[1]; e[:,12]*=ss(ky-.8,ky+4.5,P[:,1]); e[:,13]*=ss(ky-1,ky+3,P[:,1]); e=smooth(e,NB,5,.55); e[:,0]=0; o2=np.argsort(-e,1)[:,:2]; mid=o2[:,0]; w=np.clip(e[r,o2[:,0]]*1.12,0,1); id2=o2[:,1]; w2=np.clip(e[r,o2[:,1]]*1.12,0,1)
    # across the fibres of the nearest muscle
    pa=np.array(pr['p']); nr=o[:,0]; A0,B0=pa[nr,0:3],pa[nr,3:6]; ax=B0-A0; ax/=np.linalg.norm(ax,axis=1,keepdims=True)+1e-9; q=P-A0; q=q-ax*np.einsum('ij,ij->i',q,ax)[:,None]; side=np.cross(ax,N); side/=np.linalg.norm(side,axis=1,keepdims=True)+1e-9; fibre=np.einsum('ij,ij->i',q,side)
    gap=d2-d1; on=(ids>0)*(1-ss(.9,2.4,d1))*(1-hw)*(1-ss(.75,1,W[:,[i for i,k in enumerate(names) if k[:5]=='hand_' or k[:-5] in ('index','middle','ring','pinky','thumb')]].sum(1))); g=np.exp(-(gap/.75)**2)*on; g=smooth(g,NB,2,.5); amp=np.where(ids==6,.30,.16)*(.6 if fem else 1); bul=on*(1-np.exp(-(gap/1.6)**2))
    VOL=dict(zip(range(1,15),[.85,.50,.62,.60,.32,.10,-.05,.55,.45,.25,.35,.62,.45,.50])); vf=(.28 if fem else 1); vol=smooth(sum(e[:,m]*VOL[m] for m in VOL)*vf,NB,6,.6)*(1-hw); sy_=J['upperarm_r'][0][1]; az_=np.abs(P[:,2]); trap=ss(sy_-1,sy_+3,P[:,1])*ss(2.2,4,az_)*(1-ss(7,10,az_))*(1-hw)*(P[:,0]<J['neck_01'][0][0]+3); vol=vol+smooth(trap,NB,5,.6)*(1.15 if not fem else .25); disp=vol+smooth(-g*amp,NB,1,.5)+smooth(bul*.10*(.6 if fem else 1),NB,8); feet=ss(12,8,P[:,1]); P=P+N*(disp*(1-feet))[:,None]; tw=ss(62,70,P[:,1])*(1-ss(.05,.5,arm))*(1-hw); P=P+(smooth(P,NB,5,.5)-P)*tw[:,None]; N=normals(P,Q)
    # hair: a close crop, thicker on top; the woman's is pulled back into a bun
    hc=J['head'][0]; q=P-hc; top=P[hw>.5][:,1].max()-hc[1]; f=np.degrees(np.arctan2(q[:,2],q[:,0]+.8)); af=np.abs(f); line=np.interp(af,[0,28,50,66,80,96,112,140,180],[6.6,6.5,5.6,4.6,2.6,3.4,1.2,-.6,-1.2] if not fem else [6.5,6.3,5.6,4.4,2.4,3.4,1,-1.2,-2])*top/8.6; hr=(q[:,1]-line); hair=ss(-.15,.75 if fem else 1.1,hr)*(hw>.4)*(1-ss(.0,.12,np.where(np.abs(q[:,2])>top*.80,1,0)*(q[:,1]<3.6)*(af>70)*(af<118)*1.0))
    hair=smooth(hair,NB,1); 
    if not fem:
        hs=P[hw>.5]; e_=hs[np.abs(hs[:,2]).argmax()]; hl_=hc[1]+6.6*top/8.6; cx_=hc[0]+.8; az_=np.abs(P[:,2]); fa_=np.degrees(np.arctan2(az_,P[:,0]-cx_)); s1=P[:,1]-(hl_-.10-.035*az_**2); s2=(fa_-(66-20*ss(EYEY+1.2,hl_-.4,P[:,1])))*.105; reg_=np.maximum(s1,s2); bk=ss(105,150,fa_); dn=ss(e_[1]+.5-2.2*bk,e_[1]+4.6-1.4*bk,P[:,1]); hair=dn*ss(0,.5,reg_)*(hw>.4); hair=smooth(hair,NB,1); P=P+N*(hair**1.4*(.10+.72*ss(hl_-1.8,hc[1]+top-.6,P[:,1])))[:,None]
    else: P=P+N*(hair*.62)[:,None]
    if fem: sy=J['upperarm_r'][0][1]; bm=ss(sy-17,sy-14,P[:,1])*ss(sy-2,sy-5,P[:,1])*(P[:,0]>J['spine_03'][0][0]+3)*(arm<.15); S_=smooth(P,NB,60,.7,bm>.02); P=P+(S_-P)*bm[:,None]+N*(bm*.35)[:,None]
    if fem:
        for k in (1,-1):
            z_=np.where((bm>.5)&(P[:,2]*k>1.5),P[:,0],-99); ap=P[z_.argmax()].copy(); ap[2]=k*max(3.9,abs(ap[2])-.2); r_=np.hypot((P[:,1]-ap[1])*1.04,P[:,2]-ap[2])/7.2; inn=(r_<1)&(P[:,0]>J['spine_03'][0][0]+1)&(arm<.35); S_=span(P,Q,inn); r2_=np.hypot((S_[:,1]-ap[1]-.3)*(1.0+.12*(S_[:,1]<ap[1])),S_[:,2]-ap[2]+.35*k)/7.2; dome=(lambda t:.45*(1-t*t*t*(t*(6*t-15)+10))+.55*(1-t*t)**1.7)(np.minimum(1,r2_)); P=np.where(inn[:,None],S_+np.outer(dome,[3.6,-.34,.16*k]),P)
        for _ in range(3): P=P+(smooth(P,NB,10,.6)-P)*np.maximum(bm,ss(sy-18,sy-15,P[:,1])*ss(sy-1,sy-4,P[:,1])*(P[:,0]>J['spine_03'][0][0]+1)*(arm<.15))[:,None]
    if not fem: P=hips(P,NB,hip,arm); N=normals(P,Q)
    lipz=np.exp(-((np.abs(P[:,2])-1.7)/.62)**2-((P[:,1]-(globals()['EYEY']-6.35))/.75)**2)*(P[:,0]>hc[0]+3.5); P=P+np.outer(lipz*.30,[0,1,0])+np.outer(lipz*.10,[-1,0,0]); parts=[dict(P=P,Q=Q,src=None,mat=0,id=mid,mw=w,hair=hair,gr=g,id2=id2,w2=w2,fib=fibre)]
    # clothes grow from the skin: same bones, a little further out, folds of the body smoothed away
    def cloth(mask,off,it,tag,mat=2,name='body'):
        idx=np.nonzero(mask)[0]; mp=np.full(n,-1); mp[idx]=np.arange(len(idx)); q=mp[Q]; q=q[(q>=0).all(1)]; B=P0[idx]; nb=nbr(q,len(idx)); S=smooth(B+N0[idx]*off[idx][:,None],nb,it,.6); Ns=normals(S,q); lift=np.einsum('ij,ij->i',S-B,N0[idx]); S=S+N0[idx]*np.maximum(0,off[idx]*.55-lift)[:,None]; S=smooth(S,nb,2,.5); parts.append(dict(P=S,Q=q,src=idx,mat=mat,name=name,id=mid[idx],mw=w[idx]*(1 if tag or mat!=2 else (mid[idx]>10)),id2=id2[idx],w2=w2[idx]*(1 if tag or mat!=2 else (id2[idx]>10)),fib=fibre[idx],hair=np.full(len(idx),tag/255)))
    P0,N0=P,N
    if not fem:
        sy=J['upperarm_r'][0][1]; tb=hip[1]+5.2; cloth((P[:,1]<sy+9)&(P[:,1]>tb-2)&(arm<.92)&(hw<.5),.26+0*P[:,1],4,1); TOP=[[sy,.2,3.0,tb],[6.600,8.300,5.200,.85]]
        hem=knee[1]+11; cloth((P[:,1]<hip[1]+8.5)&(P[:,1]>CUFF[0]-1.6)&(arm<.05),trousers(P,N,hip,knee,ank,arm),2,0)
    else:
        hem=hip[1]-11; cloth((P[:,1]<hip[1]+13)&(P[:,1]>LEGG-1.6)&(arm<.05),.22+.12*ss(hip[1]-16,hip[1]-6,P[:,1]),7,0); sy=J['upperarm_r'][0][1]; cloth((P[:,1]<sy+7)&(P[:,1]>sy-20)&(arm<.7),np.full(n,.38),12,1); TOP=[[sy,-4.500,-2.500,sy-14.500],[5.200,7.600,5.500,.75]]
    # the mask: a smooth shell around the front of the head
    H_=P[hw>.6]; ear=H_[np.abs(H_[:,2]).argmax()]; chin=H_[(H_[:,0]>hc[0]+3)&(np.abs(H_[:,2])<1)][:,1].min(); ey=EYEY; hl=hc[1]+6.6*top/8.6; c0=np.array([hc[0]+1.6,(hl+chin)/2+.6,0]); v=H_-c0; rr=np.linalg.norm(v,axis=1); vd=v/rr[:,None]; use=~((np.abs(H_[:,2])<1.5)&(H_[:,1]<ey+.3)&(H_[:,1]>ey-4.600)&(H_[:,0]>hc[0]+5))&(np.abs(H_[:,2])<np.abs(ear[2])-.9); vd,rr=vd[use],rr[use]
    th=np.linspace(-np.pi,np.pi,73); fi=np.linspace(-np.pi/2,np.pi/2,37); TH,FI=np.meshgrid(th,fi,indexing='ij'); dd=np.stack([np.cos(FI)*np.cos(TH),np.sin(FI),np.cos(FI)*np.sin(TH)],-1); cs=np.einsum('abk,vk->abv',dd,vd); lo=np.where(cs>np.cos(np.radians(9)),rr,0).max(-1); lo=np.where(lo==0,(np.exp((cs-1)*120)*rr).sum(-1)/np.exp((cs-1)*120).sum(-1),lo); gs=dd.reshape(-1,3)@dd.reshape(-1,3).T; ww=np.exp((gs-1)/(1-np.cos(np.radians(15))))*np.cos(FI).reshape(-1); sm=((ww@lo.reshape(-1))/ww.sum(1)).reshape(lo.shape)
    from scipy_free import bil
    fR=lambda d: bil(sm,(np.arctan2(d[:,2],d[:,0])+np.pi)/(2*np.pi)*72,(np.arcsin(np.clip(d[:,1],-1,1))+np.pi/2)/np.pi*36)
    ts=.0; l2=np.zeros(lo.shape)
    allv=(H_-c0); ar=np.linalg.norm(allv,axis=1); ad=allv/ar[:,None]; ke=~((np.abs(H_[:,2])>np.abs(ear[2])-.75)&(H_[:,0]<ear[0]+1.4)&(H_[:,1]<ear[1]+1.6)); cs=np.einsum('abk,vk->abv',dd,ad[ke]); l2=np.where(cs>np.cos(np.radians(5.5)),ar[ke],0).max(-1); l2=np.where(l2==0,sm,l2); fT=lambda d: bil(l2,(np.arctan2(d[:,2],d[:,0])+np.pi)/(2*np.pi)*72,(np.arcsin(np.clip(d[:,1],-1,1))+np.pi/2)/np.pi*36)
    need=max(0,float((rr-fR(vd))[(vd[:,0]>.45)].max())); xc=c0[0]+float(fR(np.array([[1.,0,0]]))[0]); print('mask need',round(need,2),'ear',ear.round(1),'chin',round(float(chin),1),'hair',round(float(hl),1),'front',round(xc,1),'eye',round(float(ey),1)); clr=min(need,.55)+.22
    smax=lambda a,b,k:-smin(-a,-b,k); cx=hc[0]+.8
    # a training mask, tight to the nose and jaw, ending on the neck
    fa=np.degrees(np.arctan2(np.abs(P[:,2]),P[:,0]-cx)); edge=ey-1.0-.8*ss(5,22,fa)-.3*ss(25,60,fa); edge=edge+(ear[1]-3.1-edge)*ss(62,90,fa); nb0=chin-2.500-.22*(P[:,0]-cx)+1.1*np.maximum(0,np.abs(P[:,2])-2.8); hn=hw+W[:,names.index('neck_01')]
    mid_=(np.abs(P[:,2])<.5)&(hw>.5)&(P[:,0]>cx+3); mx=lambda y_:P[mid_&(np.abs(P[:,1]-y_)<.35)][:,0].max(); ys=np.linspace(chin+.8,ey-2.2,40); xs=np.array([mx(y_) for y_ in ys]); print('profile',[(round(float(y_-ey),1),round(float(x_),1)) for y_,x_ in zip(ys[::4],xs[::4])]); my=ey-.655*(ey-chin); mo_=np.linalg.norm((P-[mx(my),my,0])*[.7,1.25,.62],axis=1)<1.35; P0=smooth(P,NB,250,.9,mo_); P0=smooth(P0,NB,5,.5,(hw>.3)&(P[:,1]<edge-.4)&(P[:,0]>cx+3)); N0=normals(P0,Q); cloth((hn>.3)&(P[:,1]<edge+1)&(P[:,1]>nb0-1.2),np.full(n,.24),10,1,11,'mask'); P0,N0=P,N
    qe=(hw>.5)&(np.abs(P[:,1]-ey)<1.9)&(P[:,0]>c0[0]+2.5)&(np.abs(P[:,2])>.85); q=P[qe]-c0; l=np.linalg.norm(q,axis=1); lim=fR(q/l[:,None])-.12; fade=ss(1.9,1.2,np.abs(P[qe][:,1]-ey)); P[qe]=c0+q*(1-fade*(1-np.minimum(1,lim/l)))[:,None]; parts[0]['P']=P; P0=P
    # wraparound shades: one lens that follows the brow, and slim arms to the ears
    ye=ear[1]+1.25-ey
    def lens(q,k):
        d=q-c0; l=np.linalg.norm(d,axis=1)+1e-6; d_=d/l[:,None]; R_=fR(d_); Rb=np.maximum(R_,fT(d_)); ph=np.degrees(np.arctan2(np.abs(q[:,2]),q[:,0]-c0[0]+1.5)); wr=ss(36,60,ph); Rf=R_*(1-wr)+(Rb+.02)*wr; y=q[:,1]-ey; u=np.abs(q[:,2]); end=(ear[0]+.1-q[:,0])
        if k=='W': # wrap: one piece that thins out into its own arms
            hh=.98-.16*ss(10,50,ph)-.36*ss(42,72,ph)-.30*ss(66,92,ph); yc=.04+.20*ss(15,60,ph)+(ye-.24)*ss(58,104,ph); body_=np.abs(y-yc)-hh; nn=(y+1.15)-.95*np.exp(-(q[:,2]/.92)**2)*1.0; body_=smax(body_,-nn*.9,.25); body_=smax(body_,end,.2); f=(l-Rf-.40+.20*ss(66,92,ph))*.95; return smax(smax(f,-(f+.40),.16),body_,.16)
        arm_=lambda y0,h_,p0,t_:smax(np.abs(y-(y0+(ye-y0)*ss(60,102,ph)))-h_,smax((p0-ph)*.085,end,.1),.06)
        if k[0]=='V': c=u-2.12; yy=y+.10; hx=1.62+.20*np.clip(yy+.2,-1.4,.7); bx=((np.abs(c+.10*np.clip(-yy,0,2))/hx)**2.5+(np.abs(yy)/(1.18+.10*(yy<0)))**2.5)**(1/2.5)*1.3-1.3; wire=.085; y0=.72; barr=np.minimum(np.maximum(np.abs(y-.86)-.075,u-1.35),np.maximum(np.abs(y-.30-.12*np.cos(q[:,2]*1.8))-.075,u-.80))
        else: c=u-2.10; yy=y-.02-.07*c; hx=1.62; ax_=np.abs(c)-hx+.30; ay_=np.abs(yy)-.66+.30; bx=np.hypot(np.maximum(ax_,0),np.maximum(ay_,0))+np.minimum(np.maximum(ax_,ay_),0)-.30; wire=.12; y0=.34; barr=np.maximum(np.abs(y-.24-.10*np.cos(q[:,2]*1.8))-.10,u-.62)
        if k[1]=='l': f=(l-R_-.34)*.95; return smax(smax(f,-(f+.34),.04),bx,.04)
        f=(l-Rf-.40+.20*ss(60,92,ph))*.95; w2_=wire*2; f2=f+.04; rim=np.abs(bx)-wire; hinge=np.maximum(np.abs(y-y0)-(.10 if k[0]=='V' else .15),np.maximum(3.55-u,ph-50)); return smax(smax(f2,-(f2+w2_+.04),.05),np.minimum(np.minimum(rim,barr),np.minimum(hinge,arm_(y0,.09 if k[0]=='V' else .15,44,.1))),.05)
    for k,m_,nm,h_ in (('W',13,'shadesW',.115),('Vl',13,'shadesV',.11),('Vf',15,'shadesV',.075),('Sl',13,'shadesS',.11),('Sf',9,'shadesS',.08)): lp,lq=surface(lambda q:lens(q,k),np.array([ear[0]-1.5,ey-2.4,-6.6]),np.array([xc+1.4,ey+3.2,6.6]),h_); lp=smooth(lp,nbr(lq,len(lp)),8 if k=='W' else 3,.5); parts.append(dict(P=lp,Q=lq,bone='head',mat=m_,name=nm))
    # nothing may dip into the head: every point of the mask and the shades against the skin next to it
    vis=(hn>.3)&~((P[:,1]<edge-.4)&(P[:,1]>nb0+.5)); Ps,Ns=P[vis],normals(P,Q)[vis]
    for pt in parts:
        if pt.get('name','') [:4] not in ('mask','shad'): continue
        A=pt['P']; an=np.degrees(np.arctan2(np.abs(A[:,2]),A[:,0]-cx)); eg=ey-1.0-.8*ss(5,22,an)-.3*ss(25,60,an); eg=eg+(ear[1]-3.1-eg)*ss(62,90,an); A=A[(A[:,1]<eg)&(A[:,1]>chin-2.5-.22*(A[:,0]-cx)+1.1*np.maximum(0,np.abs(A[:,2])-2.8))] if pt['name']=='mask' else A; g_=[]
        for i in range(0,len(A),1500):
            D_=((A[i:i+1500,None]-Ps[None])**2).sum(-1); j_=D_.argmin(1); g_.append(np.where(D_.min(1)<1.2,np.einsum('ij,ij->i',A[i:i+1500]-Ps[j_],Ns[j_]),9))
        g_=np.concatenate(g_); print('gap to skin',pt['name'],pt['mat'],'min',g_.min().round(2),'inside',int((g_<-.02).sum()),'of',len(g_))
    FACE=[2*np.abs(ear[2])*.86,float(ey),float(ear[1]),float(cx)]; FACE2=[float(chin),float(ear[0]),float(hl),0.]
    # shoes: heel, waist, toe box and collar as one smooth shape on a flat sole
    fl=np.linalg.norm((J['ball_r'][1]-ank)[[0,2]]); 
    for s,sd in (('r',1),('l',-1)):
        A=J['foot_'+s][0]; T=J['ball_'+s][1]; T=P[(W[:,names.index('ball_'+s)]>.5)].mean(0); fw=T-A; fw[1]=0; fw/=np.linalg.norm(fw); rt=np.array([-fw[2],0,fw[0]])*1.0; ft=P[(P[:,1]<ank[1])&(np.sign(P[:,2])==sd)]; u=(ft-A)@fw; h0,h1=u.min(),u.max(); v=(ft-A)@rt; L=h1-h0
        def fld(p):
            x=(p-A)@fw; y=p[:,1]; z=(p-A)@rt; q=np.stack([x,y,z],1); inn=-sd
            up=cap(q,(h0+2.5,2.4,0),(h0+L*.38,2.2,0),2.35,2.3,(1,.95,1)); up=smin(up,cap(q,(h0+L*.38,2.1,0),(h1-3,1.5,.15*inn),2.3,2.55,(1,1.18,.93)),1.6); up=smin(up,cap(q,(-.2,4.8,0),(.1,2.8,0),2.15,2.5,(.82,1,1.02)),1.8); up=smin(up,cap(q,(1.4,3.900,0),(h0+L*.62,2.400,0),1.65,1.7,(1,1,.9)),1.6); up=np.maximum(up,y-5.9-.18*x*-.6); up=np.maximum(up,-np.minimum(1,cap(q,(-.3,7.4,0),(-.1,4.9,0),1.75,1.7,(.85,1,1.02)))); return np.maximum(up,.7-y)
        def sole(p):
            x=(p-A)@fw; y=p[:,1]; z=(p-A)@rt; q=np.stack([x,y*0,z],1); inn=-sd; s2=smin(cap(q,(h0+2.4,0,0),(h0+L*.4,0,0),2.5,2.15),cap(q,(h0+L*.4,0,0),(h1-2.9,0,.15*inn),2.15,2.85),1.5)+.10*(y-.8)**2; hgt=1.55+.35*ss(h0+4,h0,x)+.55*ss(h1-2,h1+1.2,x); d=np.stack([s2+.3,np.abs(y-hgt/2)-hgt/2+.3],1); return np.minimum(d.max(1),0)+np.linalg.norm(np.maximum(d,0),axis=1)-.3
        c=(A+fw*(h0+h1)/2); lo=np.array([c[0]-L*.62,-.6,c[2]-6]); hi=np.array([c[0]+L*.62,7.5,c[2]+6]); tb=ss(L*.46+h0,L*.72+h0,0)
        for fn,mt in ((fld,3),(sole,4)):
            sp,sq=surface(fn,lo,hi,.34); nb=nbr(sq,len(sp)); sp=smooth(sp,nb,3,.45); x=(sp-A)@fw; t=ss(h0+L*.6,h0+L*.8,x); z=(sp-A)@rt; parts.append(dict(P=sp,Q=sq,mat=mt,two=('foot_'+s,'ball_'+s,t),hair=np.clip((x-h0)/L,0,1),mw=np.clip(z/6+.5,0,1)))
    if fem:
        c=hc+np.array([-5.6,8.7,0]); f=lambda p: smin(np.linalg.norm((p-c)*[1,1,.95],axis=1)-2.5+.12*np.sin(np.arctan2(p[:,2],p[:,1]-c[1])*3+np.linalg.norm(p-c,axis=1)*2.4+(p[:,0]-c[0])*1.6),np.linalg.norm((p-c-[1.7,-.3,0]),axis=1)-1.5,.5); bp,bq=surface(f,c-3.6,c+3.6,.28); parts.append(dict(P=bp,Q=bq,mat=5,bone='head',name='bun'))
    # pack
    W=W.copy(); ni=names.index
    for s in 'rl': # ribs and lats belong to the ribcage, not to the arm: the arm may only pull the skin close to the armpit
        ju=J['upperarm_'+s][0]; sg=np.sign(ju[2]); z_=P[:,2]*sg; rib=ss(1.5,7.0,ju[1]-P[:,1])*(1-ss(abs(ju[2])+.2,abs(ju[2])+3.2,z_)); u_=W[:,ni('upperarm_'+s)]; mv=u_*rib*.92; W[:,ni('upperarm_'+s)]-=mv; W[:,ni('spine_03')]+=mv*.75; W[:,ni('clavicle_'+s)]+=mv*.25
        near=np.linalg.norm(P-(ju+[0,-3.5,sg*.5]),axis=1)<9; ks=[ni('upperarm_'+s),ni('clavicle_'+s),ni('spine_03'),ni('spine_02')]; W[:,ks]=smooth(W[:,ks],NB,14,.6,near)
    W/=W.sum(1,keepdims=True); vi,wi=split(P,W,names,J); CO=corr(sex,P,NB,vi,wi,J); out=[]; A_=ao([(p['P'],normals(p['P'],p['Q'])) for p in parts]); k=0; idx=[]; base=0; PARTS=[]; COS=[]
    for p in parts:
        m=len(p['P']); a=A_[k:k+m]; k+=m; a=smooth(a,nbr(p['Q'],m),2); 
        if 'bone' in p: bi=np.zeros((m,4),int); bi[:,0]=BN.index(p['bone']); bw=np.zeros((m,4)); bw[:,0]=1
        elif 'two' in p: bi=np.zeros((m,4),int); bi[:,0]=BN.index(p['two'][0]); bi[:,1]=BN.index(p['two'][1]); bw=np.zeros((m,4)); bw[:,1]=p['two'][2]; bw[:,0]=1-bw[:,1]
        else: bi,bw=(vi,wi) if p['src'] is None else (vi[p['src']],wi[p['src']])
        COS.append(np.zeros((m,4),'<i2') if ('bone' in p or 'two' in p) else (CO if p['src'] is None else CO[p['src']]))
        q8=np.round(bw*255).astype(int); q8[:,0]+=255-q8.sum(1); z=np.zeros(m); info=np.stack([a*255,p.get('id',z),p.get('mw',z)*255,np.full(m,p['mat']),p.get('hair',z)*255,p.get('gr',z)*255,p.get('id2',z),p.get('w2',z)*255],1).clip(0,255).round().astype(np.uint8)
        out.append((np.round(p['P']*256).astype('<i2'),bi.astype(np.uint8),q8.astype(np.uint8),info,np.round(p.get('fib',z)*1000).clip(-32000,32000).astype('<i2'))); idx.append((p['Q']+base).astype(np.uint32)); base+=m; PARTS.append([p.get('name','body'),len(p['Q'])*6])
    co=np.concatenate(COS); q=np.concatenate(idx); ps=np.concatenate([o[0] for o in out]); ps4=np.concatenate([ps,np.concatenate([o[4] for o in out])[:,None]],1); blob=ps4.tobytes()+np.concatenate([o[1] for o in out]).tobytes()+np.concatenate([o[2] for o in out]).tobytes()+np.concatenate([o[3] for o in out]).tobytes()+co.tobytes()+q.astype('<u4').tobytes()
    open(f'person-{sex}.bin','wb').write(blob); mo=P[(hw>.8)]; H=dict(n=len(ps),q=len(q),bones=BN,j={k:[round(float(x),3) for x in v[0]] for k,v in J.items()},tip={k:[round(float(x),3) for x in v[1]] for k,v in J.items()},eye=[[0,0,0],[0,0,0]],top=[[float(x) for x in t] for t in TOP],face=FACE,face2=FACE2,parts=PARTS,hem=float(hem),leg=float(LEGG if fem else CUFF[0]),waist=float(hip[1]+(7 if not fem else 11)),sex=sex,mus=pr['mus']); json.dump(H,open(f'person-{sex}.json','w')); print(sex,H['n'],H['q'],len(blob)//1024,'KB ao',A_.min().round(2),A_.mean().round(2),[len(p['P']) for p in parts]); return H
if __name__=='__main__':
    for s in (sys.argv[1] if len(sys.argv)>1 else 'ab'): make(s)
