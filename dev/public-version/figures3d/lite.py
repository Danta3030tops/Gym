"""A lighter copy of a baked person for phones: hidden skin and unused shades dropped, the body back at half resolution, small parts thinned.
   python lite.py a|b  ->  lite-{a,b}.bin/.json   layout: n*32 bytes of vertex data (as the full file), then t*3 uint16"""
import sys,json,heapq,numpy as np
from sub import nbr
def uncc(Q):
    """undo one Catmull-Clark step: the four children around a face point become the old face again"""
    o=np.argsort(Q[:,2],kind='stable'); q=Q[o]; c,st,ct=np.unique(q[:,2],return_index=True,return_counts=True); out=[]
    for s,k in zip(st,ct):
        g=q[s:s+k]
        if k<3: continue
        nx={int(r[3]):r for r in g}; r=g[0]; ring=[]
        for _ in range(k):
            ring.append(int(r[0])); r=nx.get(int(r[1]))
            if r is None: break
        if len(ring)==4: out+= [ring[:3],[ring[0],ring[2],ring[3]]]
        elif len(ring)==3: out.append(ring)
    return np.array(out)
def thin(P,T,keep):
    """quadric edge collapse onto existing vertices, so every vertex keeps its own data"""
    n=len(P); Q=np.zeros((n,4,4)); a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]]; N=np.cross(b-a,c-a); A=np.linalg.norm(N,axis=1)+1e-12; N=N/A[:,None]; pl=np.concatenate([N,-(N*a).sum(1)[:,None]],1); K=pl[:,:,None]*pl[:,None,:]*(A[:,None,None]/2)
    for i in range(3): np.add.at(Q,T[:,i],K)
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); es=np.sort(e,1); k=es[:,0].astype(np.int64)*n+es[:,1]; uk,inv,ct=np.unique(k,return_inverse=True,return_counts=True); fn=np.tile(np.arange(len(T)),3)
    for j in np.nonzero(ct[inv]==1)[0]: # an open edge holds its line
        u,v=e[j]; d=P[v]-P[u]; m=np.cross(d,N[fn[j]]); l=np.linalg.norm(m)+1e-12; m/=l; p=np.append(m,-m@P[u]); Kb=np.outer(p,p)*(d@d)*6; Q[u]+=Kb; Q[v]+=Kb
    tri=[list(map(int,t)) for t in T]; vt=[set() for _ in range(n)]
    for i,t in enumerate(tri):
        for v in t: vt[v].add(i)
    alive=np.ones(n,bool); ver=np.zeros(n,int); hp=[]; H=np.concatenate([P,np.ones((n,1))],1)
    def push(u,v):
        q=Q[u]+Q[v]; cu,cv=H[u]@q@H[u],H[v]@q@H[v]; L=((P[u]-P[v])**2).sum()*1e-4
        heapq.heappush(hp,(cu+L,ver[u],ver[v],v,u) if cu<=cv else (cv+L,ver[v],ver[u],u,v)) # (cost, versions keep/drop, drop, keep)
    for x in uk: push(int(x//n),int(x%n))
    left=n; goal=int(n*keep)
    while hp and left>goal:
        _,vk,vd,d,k=heapq.heappop(hp)
        if not(alive[d] and alive[k]) or ver[k]!=vk or ver[d]!=vd: continue
        ok=True
        for i in vt[d]:
            t=tri[i]
            if k in t: continue
            p=[P[x] for x in t]; q=[P[k] if x==d else P[x] for x in t]; n0=np.cross(p[1]-p[0],p[2]-p[0]); n1=np.cross(q[1]-q[0],q[2]-q[0])
            if n0@n1<.35*np.linalg.norm(n0)*np.linalg.norm(n1): ok=False; break
        nk={x for i in vt[k] for x in tri[i]}; nd={x for i in vt[d] for x in tri[i]}
        if ok and len((nk&nd)-{k,d})>2: ok=False
        if not ok: continue
        for i in list(vt[d]):
            t=tri[i]
            if k in t:
                for x in t: vt[x].discard(i)
                tri[i]=None
            else: tri[i]=[k if x==d else x for x in t]; vt[k].add(i)
        alive[d]=False; Q[k]+=Q[d]; ver[k]+=1; left-=1
        for x in {x for i in vt[k] for x in tri[i]}-{k}: push(k,x)
    return np.array([t for t in tri if t])
def legfit(H,P,pos,I,s):
    """the legs of the shorts sit close to the thigh, so the hem never gapes when the hip bends, and the shadow under it stays soft"""
    y=P[:,1]; hem=H['hem']; skin=I[:,3]==0; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); pos,I=pos.copy(),I.copy()
    if s=='a':
        K=P[skin&(y<hem+16)&(y>hem-8)&(np.abs(P[:,2])<14)]; ix=np.nonzero((I[:,3]==2)&(I[:,4]==0)&(y<hem+9))[0]; V=P[ix].copy()
        for j in range(0,len(ix),800):
            q=V[j:j+800]; D=((q[:,None]-K[None])**2).sum(-1); w=np.exp(-(D-D.min(1,keepdims=True))/.5); w/=w.sum(1,keepdims=True); c=w@K; d=q-c; l=np.linalg.norm(d,axis=1)+1e-6; f=np.minimum(1,(.34+.30*ss(hem+2,hem+9,q[:,1]))/l); f=f+(1-f)*ss(hem+4,hem+9,q[:,1]); V[j:j+800]=c+d*f[:,None]
        pos[ix,:3]=np.round(V*256)
    low=skin&(y<hem+5)&(y>hem-10); I[low,0]=np.maximum(I[low,0],(150+70*ss(hem-.5,hem-6,y[low])).astype(np.uint8)); return pos,I
def foldfit(H,P,C,s):
    """hips folded all the way: the man's inner thighs fill the space under the crotch, where two real thighs touch (the hip correction, so standing is unchanged)"""
    C=C.copy()
    if s=='a':
        x,y,z=P[:,0],P[:,1]-H['hem'],np.abs(P[:,2]); ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
        w=ss(.2,2.2,y)*(1-ss(5.5,8,y))*ss(-4.5,-2,x)*(1-ss(5.5,8,x))*(1-ss(1.5,5,z))*ss(-.1,.3,z+.12*(6-y)); ix=np.nonzero((w>.02)&((C[:,3]==0)|(C[:,3]==2)))[0]
        C[ix,2]=np.round(C[ix,2]-np.sign(P[ix,2])*FILL*w[ix]*2048); C[ix,3]=2
    return C
FILL=.7
def run(s):
    H=json.load(open(f'person-{s}.json')); b=open(f'person-{s}.bin','rb').read(); n,q=H['n'],H['q']; raw=np.frombuffer(b,np.uint8,n*8).reshape(n,8); pos=np.frombuffer(b,'<i2',n*4).reshape(n,4); B=np.frombuffer(b,np.uint8,n*4,n*8).reshape(n,4); W=np.frombuffer(b,np.uint8,n*4,n*12).reshape(n,4); I=np.frombuffer(b,np.uint8,n*8,n*16).reshape(n,8); C=np.frombuffer(b,'<i2',n*4,n*24).reshape(n,4); Q=np.frombuffer(b,'<u4',q*4,n*32).reshape(q,4).astype(int); P=pos[:,:3]/256.
    at=0; T=[]; parts=[]; top0,top1=H['top']; f=s=='b'
    for i,(name,ix) in enumerate(H['parts']):
        qs=Q[at:at+ix//6]; at+=ix//6
        if name in('shadesV','shadesS'): continue
        mat=int(np.median(I[qs[:,0],3])); cc=mat in(0,1,2)
        if cc:
            t=uncc(qs)
            if len(t)<len(qs)*.3: t=np.concatenate([qs[:,[0,1,2]],qs[:,[0,2,3]]])
            if mat==0: # skin the kit always covers
                y,z=P[:,1],np.abs(P[:,2]); hid=(y<4.2)|((z<12.6)&(y>H['hem']+5.6)&(y<H['waist']-2.1))|((z<top1[1]-3.1)&(y>top0[0]*0+top0[3]+2.6)&(y<top0[0]+top0[1]-2.6)); t=t[~hid[t].all(1)]
        else:
            u,inv=np.unique(np.concatenate([qs[:,[0,1,2]],qs[:,[0,2,3]]]),return_inverse=True); t0=inv.reshape(-1,3); t=u[thin(P[u],t0,{'mask':.34,'shadesW':.30}.get(name,.38))]
        T.append(t); parts.append([name,len(t)*3]); print(s,name,mat,len(qs)*2,'->',len(t))
    pos,I=legfit(H,P,pos,I,s); C=foldfit(H,P,C,s)
    T=np.concatenate(T); u,inv=np.unique(T,return_inverse=True); T=inv.reshape(-1,3); assert len(u)<65536
    H.update(n=int(len(u)),t=int(len(T)),parts=parts); H.pop('q')
    blob=pos[u].tobytes()+B[u].tobytes()+W[u].tobytes()+I[u].tobytes()+C[u].tobytes()+T.astype('<u2').tobytes(); open(f'lite-{s}.bin','wb').write(blob); json.dump(H,open(f'lite-{s}.json','w'),separators=(',',':')); print(s,H['n'],H['t'],len(blob)//1024,'KB')
for s in(sys.argv[1] if len(sys.argv)>1 else 'ab'): run(s)
