import numpy as np
def cc(P,F,*attrs):
    """one Catmull-Clark step on quads; attrs follow the same smoothing"""
    n=len(P); f=np.asarray(F); e=np.stack([f,np.roll(f,-1,1)],2).reshape(-1,2); es=np.sort(e,1); key=es[:,0].astype(np.int64)*n+es[:,1]
    uk,inv,cnt=np.unique(key,return_inverse=True,return_counts=True); E=np.stack([uk//n,uk%n],1); m=len(E); fi=np.repeat(np.arange(len(f)),4); val=np.bincount(f.ravel(),minlength=n).astype(float); bnd=cnt==1; bv=np.zeros(n,bool); bv[E[bnd].ravel()]=True; nb=np.bincount(E[bnd].ravel(),minlength=n)
    def go(A):
        A=A.astype(float); fp=A[f].mean(1); mid=A[E].mean(1); s=np.zeros((m,)+A.shape[1:]); np.add.at(s,inv,fp[fi]); ep=np.where((cnt!=2).reshape((-1,)+(1,)*(A.ndim-1)),mid,(mid*2+s)/4)
        Fs=np.zeros_like(A); np.add.at(Fs,f.ravel(),np.repeat(fp,4,0)); R=np.zeros_like(A); ev=np.zeros(n); np.add.at(R,E[:,0],mid); np.add.at(R,E[:,1],mid); np.add.at(ev,E[:,0],1); np.add.at(ev,E[:,1],1)
        sh=(-1,)+(1,)*(A.ndim-1); v=np.maximum(val,1).reshape(sh); vp=(Fs/v+2*R/np.maximum(ev,1).reshape(sh)+(v-3)*A)/v
        B=np.zeros_like(A); np.add.at(B,E[bnd,0],mid[bnd]); np.add.at(B,E[bnd,1],mid[bnd]); vp=np.where(bv.reshape(sh),np.where((nb==2).reshape(sh),B/4+A/2,A),vp); return np.concatenate([vp,fp,ep])
    ei=inv.reshape(-1,4)+n+len(f); c=np.arange(len(f))+n; q=np.stack([np.stack([f[:,i],ei[:,i],c,ei[:,(i+3)%4]],1) for i in range(4)],1).reshape(-1,4)
    return go(P),q,*[go(a) for a in attrs]
def normals(P,Q):
    a=P[Q[:,2]]-P[Q[:,0]]; b=P[Q[:,3]]-P[Q[:,1]]; c=np.cross(a,b); N=np.zeros_like(P)
    for i in range(4): np.add.at(N,Q[:,i],c)
    return N/np.maximum(1e-9,np.linalg.norm(N,axis=1,keepdims=True))
def nbr(Q,n):
    e=np.concatenate([np.stack([Q[:,i],Q[:,(i+1)%4]],1) for i in range(4)]); return np.unique(np.concatenate([e,e[:,::-1]]),axis=0)
def smooth(A,NB,it=1,l=.5,mask=None):
    A=A.copy(); d=np.bincount(NB[:,0],minlength=len(A)).astype(float); d[d==0]=1
    for _ in range(it):
        s=np.zeros_like(A,float); np.add.at(s,NB[:,0],A[NB[:,1]]); m=s/(d if A.ndim==1 else d[:,None]); B=A+(m-A)*l; A=B if mask is None else np.where(mask if A.ndim==1 else mask[:,None],B,A)
    return A
