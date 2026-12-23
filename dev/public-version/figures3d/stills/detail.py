import numpy as np, os, json; from sub2 import normals,nbr,smooth; import sculpt
ss=sculpt.ss; AH,AX=.30,.4 # the armhole is a U, not a straight cut
NOSE=False # the app's lighter mesh also needs the nostrils closed
def mask(R,I,H,NB,Q):
    """stretch the mask's front from nose tip to chin (the upper hull of each upright slice), so no lips show through"""
    R=R.copy(); m=I[:,3]==11; f3=H['face'][3]; in_=m&(R[:,0]>0)&(np.abs(R[:,2])<3)&(R[:,1]>H['face2'][0]+1.6)&(R[:,1]<H['face2'][0]+4.4); f=in_|m&(R[:,0]>f3+1)&(np.abs(R[:,2])<4.2)&(R[:,1]>H['face2'][0]-.6)&(R[:,1]<H['face'][1]-1.2); Z=np.linspace(-4.2,4.2,43); Y=np.linspace(R[f,1].min(),R[f,1].max(),41); E=np.full((43,41),-9.)
    for i,z in enumerate(Z):
        s=f&(np.abs(R[:,2]-z)<.28); y,x=R[s,1],R[s,0]; o=np.argsort(y); h=[]
        for k in o:
            p=(y[k],x[k])
            while len(h)>1 and (h[-1][0]-h[-2][0])*(p[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(p[0]-h[-2][0])>=0: h.pop()
            h.append(p)
        h=np.array(h); E[i]=np.interp(Y,h[:,0],h[:,1])
    for _ in range(3): E[1:-1]=(E[:-2]+2*E[1:-1]+E[2:])/4
    env=lambda A:(lambda u,v:(lambda i,j:(lambda a,b:(E[i,j]*(1-b)+E[i,j+1]*b)*(1-a)+(E[i+1,j]*(1-b)+E[i+1,j+1]*b)*a)(u-i,v-j))(u.astype(int),v.astype(int)))(np.clip((A[:,2]+4.2)/8.4*42,0,41.999),np.clip((A[:,1]-Y[0])/(Y[-1]-Y[0])*40,0,39.999))
    f=f&(R[:,0]>f3+1); k=(1-ss(3.0,4.2,np.abs(R[f,2])))*ss(f3+2.6,f3+4.4,R[f,0]); R[f,0]+=np.maximum(env(R[f])+.03-R[f,0],0)*k
    # the mouth is a pocket in the mesh: lay it out flat between its rim (each point at the average of its neighbours), closing the pocket's end if it is open
    b0=H['face2'][0]; NX=normals(R,Q)[:,0]; nost=m&(R[:,0]>f3+2)&(np.abs(R[:,2])<2.2)&(R[:,1]>b0+3.5)&(R[:,1]<b0+7.2)&((I[:,0]<150)|(NX<.0))
    for _ in range(2): nost=nost|(np.isin(np.arange(len(R)),Q[nost[Q].any(1)])&m)
    g=np.where(m&~((NX<-.15)&(R[:,0]<f3-.5))&(R[:,0]>-1)&(np.abs(R[:,2])<3.2)&(R[:,1]>b0+1.2)&(R[:,1]<b0+(4.9 if H['sex']=='a' else 4.5))|(NOSE&nost))[0]; idx=np.full(len(R),-1); idx[g]=np.arange(len(g)); q=Q[(idx[Q]>=0).any(1)]; e=np.sort(np.stack([q,np.roll(q,-1,1)],2).reshape(-1,2),1); ue,c=np.unique(e[:,0]*len(R)+e[:,1],return_counts=True); ue=np.stack([ue//len(R),ue%len(R)],1); o=ue[(c==1)&(idx[ue]>=0).all(1)&(R[ue].mean(1)[:,0]<f3+3.4)]; o=np.unique(o)
    if len(o): idx[o]=idx[o[0]]
    un,iv=np.unique(idx[g],return_inverse=True); idx[g]=iv; n=len(un); L=np.zeros((n,n)); B=np.zeros((n,3)); a,b=idx[ue[:,0]],idx[ue[:,1]]
    for x,y,vy in ((a,b,ue[:,1]),(b,a,ue[:,0])):
        s=x>=0; np.add.at(L,(x[s],x[s]),1); t_=s&(y>=0); np.add.at(L,(x[t_],y[t_]),-1); t_=s&(y<0); np.add.at(B,x[t_],R[vy[t_]])
    R[g]=np.linalg.solve(L+np.eye(n)*1e-9,B)[idx[g]]; z,y=np.abs(R[g,2]),R[g,1]; R[g,0]+=np.maximum(env(R[g])+.03-R[g,0],0)*(1-ss(2.2,3.1,z))*ss(b0+1.2,b0+2.2,y)
    NB_=nbr(Q,len(R)); ring=np.isin(np.arange(len(R)),g)&((np.abs(R[:,2])>2.2)|(R[:,1]<b0+2.4)); 
    for _ in range(3): ring=np.isin(np.arange(len(R)),Q[ring[Q].any(1)])&m
    A_=smooth(R,NB_,10,.5); R[ring]=A_[ring]; return R
def h3(p): p=p*.3183099+.1; p=(p-np.floor(p))*17.; v=p[...,0]*p[...,1]*p[...,2]*p.sum(-1); return v-np.floor(v)
def vns(X): # value noise
    i=np.floor(X); f=X-i; f=f*f*(3-2*f); v=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): v=v+h3(i+np.array([a,b,c]))*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return v
fbm=lambda X: vns(X)*.66+vns(X*2.03+5.)*.25+vns(X*4.1+9.)*.09
def folds(R,H,FX):
    """folds in the joggers: stacked over the cuff, behind the knee (deeper when it bends), across the hips, long soft ones down the thigh"""
    J=H['j']; kn=J['calf_r']; hy=J['thigh_r'][1]; cu=H['leg']+2.3; x,y=R[:,0],R[:,1]; az=np.abs(R[:,2]); sg=np.sign(R[:,2]); k=y-kn[1]; bk=ss(1.5,-2.2,x-kn[0]); st=lambda *a:np.stack(a,1); rg=lambda X:np.clip(1-np.abs(2*fbm(X)-1)/.75,0,1)**1.7; fk=np.where(R[:,2]>0,ss(10,100,FX['r']['knee']),ss(10,100,FX['l']['knee'])); fh=np.where(R[:,2]>0,ss(10,100,FX['r']['hip']),ss(10,100,FX['l']['hip']))
    w1=fbm(st(x*.16,y*.10,R[:,2]*.16)+3)-.5; w2=fbm(st(x*.13,y*.13,R[:,2]*.13)+23)-.5
    an=ss(cu+11,cu+2.,y)*ss(cu-.1,cu+1.0,y); o=an*.62*(rg(st(x*.13,y*.50+w1*3.2+x*.05*sg,R[:,2]*.13)+17.)-.35)
    o=o+np.exp(-(k/4.4)**2)*((.16+.62*bk)*(1-.3*fk)+.45*fk*bk)*.75*(rg(st(x*.10,y*.42+w2*2.6+az*.05,R[:,2]*.10)+7.)-.35)
    o=o+np.exp(-((y-hy+3.2+.25*(az-3))/3.6)**2)*(.26+.30*fh)*(rg(st((az-1)*.14,y*.44-az*.26+w2*2.2,x*.12)+5.)-.35)
    return o+ss(hy+1,hy-7,y)*ss(cu,cu+6,y)*.55*(fbm(st(x*.20,y*.075+R[:,2]*.03,R[:,2]*.20)+11.)-.5)
def covered(R,H):
    """how far inside the clothes' outline a point of skin is (0 at the edge)"""
    fem=H['sex']=='b'; t0,t1=H['top']; f3=H['face'][3]; az=np.abs(R[:,2]); y=R[:,1]; nk=(az*(.25 if fem else .245))**(2.4 if fem else 3)*1.6; t=t0[0]+t0[2]+(t0[1]-t0[2])*ss(f3-3.5,f3+2.5,R[:,0])+nk; ah=t1[1]+np.maximum(0,t0[0]-t1[2]-y)*t1[3]+AH*np.clip(np.abs(R[:,0]-AX)-1.2,0,3.5)**2*ss(t0[0]-3,t0[0]-9,y)
    top=np.minimum(np.minimum(y-t0[3],ah-az),np.where(az<t1[0],t-y,9)); top=np.where(az<13,top,-9); return np.maximum(top,np.where(az<13,np.minimum(y-(H['hem']+.06*R[:,0]),H['waist']-y),-9))
def add(P,R,X,Q,qm,H,D,FX=None,Wt=None):
    if os.environ.get('PLAIN'): return P,R
    n=len(P); m=np.zeros(n,int); m[Q.ravel()]=np.repeat(qm,4); K=dict(sculpt.WOMAN if H['sex']=='b' else sculpt.MAN); K.update(json.loads(os.environ.get('K','{}'))); d=sculpt.sculpt(R,Wt,H,K,FX); hd=(R[:,1]>H['top'][0][0]+7)&(np.abs(R[:,2])<8); A_=np.array(H['j']['upperarm_r']); LI=np.where(R[:,2]>0,ss(35,160,FX['r']['lift']),ss(35,160,FX['l']['lift'])) if FX else 0; q_=np.stack([R[:,0],R[:,1],np.abs(R[:,2])],1); d-=(1.0 if H["sex"]=="a" else .6)*LI*np.exp(-((q_[:,0]-A_[0]+.6)/2.0)**2-((q_[:,1]-A_[1]+8.5)/2.6)**2)*ss(6.5,9,q_[:,2])*(q_[:,2]<16); d[hd|~np.isin(m,(0,2))]=0; d[R[:,1]<9]=0
    NB=nbr(Q,n); c=m==2; d=np.where(c,smooth(d,NB,5,.6),smooth(d,NB,3,.5)); jg=c&(X[:,0]<.002)&(H['sex']=='a')&(R[:,1]<H['j']['thigh_r'][1]+2); d=np.where(jg,smooth(np.where(jg,d,0),NB,14,.7)*.70+(folds(R,H,FX) if FX else 0),d) # loose cloth shows less of the muscle
    sb=(H['sex']=='b' and not NOSE)*ss(H['top'][0][0]-7.5,H['top'][0][0]-4.5,R[:,1])*(1-ss(5.7,6.6,np.abs(R[:,2]))*(1-ss(H['top'][0][0]-3.5,H['top'][0][0]-.5,R[:,1]))); d=np.where(c,d+.05-.20*sb,d-.45*ss(.35,1.1,covered(R,H))*(1-sb)*(m==0)) # cloth lies over the muscles; the skin under it steps back (sb: her narrow shoulder straps, in the website pictures)
    P=P+normals(P,Q)*d[:,None]
    # tight cloth spans the hollows (between the chest muscles, down the spine) instead of sinking into them
    tk=c&(X[:,0]>.002)&(R[:,1]>H['top'][0][3]+2); nx=normals(P,Q); fr=(R[:,0]>H['j']['spine_03'][0]+1)
    for _ in range(60): L=smooth(P,NB,1,1.)-P; h=(L*nx).sum(1); P=P+nx*(np.maximum(h,0)*.9*(tk&fr)*(1-sb))[:,None]
    if H['sex']=='a' and FX: P=chest(P,R,m,D,H,FX)
    return P,R
# The front of the chest under a fitted shirt, as forward reach by height (rows) and distance from the middle (columns). Arms down: flat plates that ease into the ribs. Arms overhead: the chest muscle is pulled up and out towards the arm, so it thins, its lower edge fades and the ribs come forward.
CZ=np.array([0,1.5,3,4.5,6,7.5]); CY=np.arange(58,81,2.)
DOWN=np.array([[7.38,7.46,7.26,6.82,6.2,4.95],[7.25,7.42,7.32,6.85,6.28,5.25],[7.25,7.2,7.02,6.6,6.05,5.15],[7.05,7.02,6.85,6.42,5.92,5.05],[7.1,7.1,6.95,6.55,5.95,4.85],[7.27,7.27,7.12,6.75,6.15,4.9],[7.5,7.52,7.4,7.1,6.6,5.35],[7.75,7.85,7.8,7.62,7.25,6.3],[7.92,8.05,8.05,7.95,7.7,7.0],[7.95,8.08,8.1,8.02,7.8,7.2],[7.76,7.9,7.94,7.88,7.6,6.95],[7.12,7.18,7.15,7.0,6.6,6.0]])
UP=np.array([[7.2,7.25,7.1,6.65,6.05,4.9],[7.0,7.05,6.95,6.5,5.95,5.0],[6.95,6.9,6.75,6.35,5.85,5.0],[6.9,6.85,6.7,6.35,5.9,5.1],[7.0,7.0,6.86,6.55,6.08,5.25],[7.15,7.15,7.02,6.75,6.3,5.5],[7.32,7.33,7.22,6.98,6.6,5.85],[7.5,7.55,7.47,7.28,6.98,6.35],[7.65,7.75,7.72,7.6,7.4,6.9],[7.7,7.85,7.9,7.88,7.75,7.35],[7.6,7.78,7.9,7.98,7.98,7.7],[7.15,7.42,7.68,7.95,8.1,7.9]])
def chest(P,R,m,D,H,FX):
    B=np.array(D['B'],float).reshape(-1,2,4)[H['bones'].index('spine_03')]; v,a,d=B[0,:3],B[0,3],B[1]; t=2*(a*d[:3]-d[3]*v+np.cross(v,d[:3])); rot=lambda X,s:X+2*np.cross(s*v,np.cross(s*v,X)+a*X); X=rot(P-t,-1)
    ys,zs=np.arange(56,83,.5),np.arange(-9,9.01,.5); T=np.full((len(ys),len(zs)),np.nan); k=(m==2)&(X[:,0]>1)&(R[:,1]>H['waist']-1)&(np.abs(R[:,2])<11); i=np.rint((X[k,1]-56)/.5).astype(int); j=np.rint((X[k,2]+9)/.5).astype(int); o=(i>=0)&(i<len(ys))&(j>=0)&(j<len(zs)); G=np.full(T.shape,-9.); np.maximum.at(G,(i[o],j[o]),X[k,0][o]); T=np.where(G>-9,G,np.nan)
    az=np.abs(zs); u=np.clip(az/1.5,0,4.999); c=u.astype(int); f=u-c; yy=np.clip((ys-58)/2,0,10.999); r=yy.astype(int); g=(yy-r)[:,None]; tb=lambda A:(A[r][:,c]*(1-f)+A[r][:,c+1]*f)*(1-g)+(A[r+1][:,c]*(1-f)+A[r+1][:,c+1]*f)*g
    li=np.where(zs>0,ss(35,160,FX['r']['lift']),ss(35,160,FX['l']['lift'])); ed=ys[:,None]-(69.8+.80*az); lip=ss(-1.1,.9,ed)*(1-ss(1.5,6.5,ed))*ss(1.2,2.6,az)*(1-ss(6.8,8.2,az)); rib=np.exp(-((ed+2.4)/1.5)**2)*ss(2.5,4.5,az); W=tb(DOWN)*(1-li)+(tb(UP)+.24*lip-.12*rib)*li; E=np.nan_to_num(W-T,nan=0.); ok=~np.isnan(T); fade=(ss(57,60,ys)*(1-ss(79.5,82,ys)))[:,None]*(1-ss(6.6,8.6,az)); E=np.clip(E,-1.6,2.6)*fade
    for _ in range(3): Z=np.pad(E,1,'edge'); O=np.pad(ok.astype(float),1,'edge'); s=lambda A:sum(A[1+q:A.shape[0]-1+q,1+p:A.shape[1]-1+p]*w for q in(-1,0,1) for p,w in ((-1,.25),(0,.5),(1,.25)))/3; n=s(np.pad((ok*E),1,'edge')); w_=s(O); E=np.where(w_>.01,n/np.maximum(w_,.01),0)
    y,z=np.clip((X[:,1]-56)/.5,0,len(ys)-1.001),np.clip((X[:,2]+9)/.5,0,len(zs)-1.001); i,j=y.astype(int),z.astype(int); p,q=y-i,z-j; e=(E[i,j]*(1-q)+E[i,j+1]*q)*(1-p)+(E[i+1,j]*(1-q)+E[i+1,j+1]*q)*p
    on=np.isin(m,(0,2))&(np.abs(R[:,2])<9.5)&(R[:,1]>54)&(R[:,1]<84); X=X.copy(); X[on,0]+=(e*ss(.5,4,X[:,0]))[on]; return rot(X,1)+t
