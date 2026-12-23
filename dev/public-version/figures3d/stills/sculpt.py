"""Where the muscles are, as shapes on the skin in the rest pose. Each limb is unrolled: t runs from joint to joint, a is the angle round it (0 front, 90 outside, 180 back, -90 inside).
A muscle = a middle line, a width and a height that change along t. Neighbours meet in a smooth maximum, which leaves the grooves between them."""
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); un=lambda v:v/np.linalg.norm(v)
def curve(t,k): # smooth curve through (t, value) knots
    x,y=np.array([q[0] for q in k],float),np.array([q[1] for q in k],float); i=np.clip(np.searchsorted(x,t)-1,0,len(x)-2); h=np.diff(x); s=np.diff(y)/h; m=np.zeros(len(x)); m[1:-1]=np.where(s[:-1]*s[1:]>0,2*s[:-1]*s[1:]/(s[:-1]+s[1:]+1e-12),0); u=np.clip((t-x[i])/h[i],0,1); u2,u3=u*u,u*u*u
    return y[i]*(2*u3-3*u2+1)+h[i]*m[i]*(u3-2*u2+u)+y[i+1]*(3*u2-2*u3)+h[i]*m[i+1]*(u3-u2)
wrap=lambda a:(a+180)%360-180
def smax(L,k=.14): # smooth maximum of a list of height fields
    A=np.stack(L); m=A.max(0); return m+k*np.log(np.exp((A-m)/k).sum(0))-k*np.log(1+0*m)
def mus(t,a,mid,wid,hgt,p=.75): d=wrap(a-curve(t,mid))/np.maximum(curve(t,wid),1e-3); return curve(t,hgt)*1.10*np.clip(1-(d/1.14)**2,0,1)**(p+.62) # a soft shoulder on every muscle, so none looks stuck on
def limb(P,A,B,front,side): # unroll
    ax=un(B-A); f=un(front-ax*(front@ax)); s=np.cross(ax,f); s=s if s@side>0 else -s; q=P-A; L=np.linalg.norm(B-A); t=q@ax/L; return t,np.degrees(np.arctan2(q@s,q@f)),np.hypot(q@f,q@s)
def sculpt(R,W,H,K,FX=None):
    """R rest points, W dict of how much each limb owns them, → how far each point moves out"""
    J={k:np.array(v,float) for k,v in H['j'].items()}; fem=H['sex']=='b'; P=R*[1,1,1]; P=np.stack([R[:,0],R[:,1],np.abs(R[:,2])],1); S,E,Wr=J['upperarm_r'],J['lowerarm_r'],J['hand_r']; Hp,Kn,An=J['thigh_r'],J['calf_r'],J['foot_r']; Z=np.array([0,0,1.]); fw=np.array([1.,0,0]); d=np.zeros(len(P))
    # what each muscle is doing in this pose: a working muscle gets shorter and thicker, a stretched one longer and flatter
    G=lambda k,a,b:np.where(R[:,2]>0,ss(a,b,FX['r'][k]),ss(a,b,FX['l'][k])) if FX else np.zeros(len(P)); fe,fk,li=G('elbow',5,125),G('knee',5,110),G('lift',25,165)
    # upper arm
    el=E-(S+Wr)/2; t,a,r=limb(P,S,E,-el,Z)
    bi=mus(t,a,[(.25,-8),(.95,-4)],[(.2,14),(.45,44),(.70,50),(.97,20)],[(.22,0),(.42,.75),(.62,1.12),(.80,.80),(.98,0)],.62)*(.72+.75*fe)
    br=mus(t,a,[(.4,62),(1,48)],[(.4,8),(.65,17),(.95,16)],[(.42,0),(.66,.50),(.88,.42),(1.02,0)])
    tl=mus(t,a,[(.1,128),(.45,122),(.8,140)],[(.1,16),(.40,36),(.66,26),(.80,8)],[(.08,0),(.30,.85),(.44,1.05),(.62,.70),(.78,0)],.62)
    tl=tl*(1.12-.45*fe); tm=mus(t,a,[(.0,-150),(.45,-142),(.8,-150)],[(.0,20),(.40,40),(.68,34),(.90,12)],[(-.02,0),(.25,.72),(.48,1.0),(.70,.62),(.90,0)],.62)
    tm=tm*(1.12-.45*fe); tt=mus(t,a,[(.5,176),(1,180)],[(.5,14),(.8,26),(1,22)],[(.45,0),(.7,.18),(.9,.20),(1.02,0)])
    arm=smax([bi,br,tl,tm,tt,np.zeros_like(t)]); d+=W['ua']*(arm*K['arm']-.80*K['arm']*ss(.10,.45,t)*(1-ss(.86,1.0,t))*K['cut'])
    # deltoid: three heads that run together at the outside of the arm
    dm=lambda c0,c1,w0,h: mus(t,a,[(-.30,c0),(.05,c0*.6+c1*.4),(.62,c1)],[(-.32,w0*.8),(.0,w0),(.25,w0*.88),(.48,w0*.55),(.74,9)],[(-.40,0),(-.16,h*.62),(.04,h),(.22,h*.88),(.42,h*.46),(.60,h*.14),(.78,0)],.62)
    de=smax([dm(12,74,42,1.05),dm(84,82,40,1.22),dm(158,92,42,1.0),np.zeros_like(t)],.16); near=1-ss(9.5,14.5,np.linalg.norm(P-S,axis=1)); d+=de*(1+.35*li)*near*np.clip(W['ua']*1.0+W['cl']*1.0+.35*ss(-.3,0,t),0,1)*K['delt']
    # forearm: thumb side, palm side, back of the hand
    th=J['index_01_r']-J['pinky_01_r']; t,a,r=limb(P,E,Wr,th,np.cross(th,Wr-E)); pn=np.cross(un(Wr-E),un(th)); 
    f1=mus(t,a,[(-.2,10),(.5,4),(.8,0)],[(-.2,20),(.12,34),(.45,20),(.75,8)],[(-.26,0),(.02,.70),(.18,.95),(.42,.45),(.72,0)],.65)
    f2=mus(t,a,[(0,K.get('fs',1)*100),(.8,K.get('fs',1)*85)],[(-.05,24),(.22,52),(.6,28),(.85,14)],[(-.06,0),(.12,.62),(.28,.80),(.55,.30),(.82,0)],.65)
    f3=mus(t,a,[(0,-K.get('fs',1)*80),(.8,-K.get('fs',1)*70)],[(-.02,18),(.22,38),(.6,22),(.85,12)],[(-.04,0),(.12,.50),(.27,.72),(.55,.28),(.82,0)],.65)
    f4=mus(t,a,[(0,178),(.8,178)],[(0,14),(.25,26),(.7,14)],[(-.02,0),(.15,.30),(.30,.42),(.62,.12),(.8,0)],.7)
    d+=W['fa']*(smax([f1,f2,f3,f4,np.zeros_like(t)])*K['fore']-.36*K['fore']*ss(-.05,.12,t)*(1-ss(.5,.75,t))*K['cut']+.10*np.exp(-((t-.93)/.10)**2)*K['fore'])
    # the forearm muscles start above the elbow and bridge it when the arm is straight
    s_=(P-E)@un(Wr-S); d+=(W['ua']+W['fa'])*K.get('elb',.2)*np.exp(-((s_-.2)/2.4)**2)*(1-fe)*(1-.3*li*0)
    # thigh
    t,a,r=limb(P,Hp,Kn,fw,Z)
    q=[mus(t,a,[(.0,14),(.4,8),(.8,2)],[(.0,14),(.38,27),(.66,20),(.82,9)],[(.02,0),(.25,.62),(.45,.85),(.68,.50),(.84,0)],.65),
       mus(t,a,[(.08,72),(.5,64),(.92,44)],[(.08,24),(.45,40),(.75,31),(.93,13)],[(.05,0),(.30,.95),(.56,1.45),(.77,1.0),(.94,0)],.55),
       mus(t,a,[(.35,-34),(.8,-46),(.98,-46)],[(.35,12),(.62,27),(.80,32),(.97,17)],[(.36,0),(.62,.80),(.79,1.30),(.91,.80),(1.01,0)],.50),
       mus(t,a,[(0,-92),(.6,-100)],[(0,40),(.35,40),(.7,20)],[(-.05,.1),(.15,.50),(.38,.38),(.72,0)],.7),
       mus(t,a,[(.1,150),(.95,138)],[(.1,20),(.5,30),(.95,12)],[(.08,0),(.35,.60),(.58,.92),(.80,.55),(.99,0)],.62),
       mus(t,a,[(.1,-152),(.95,-138)],[(.1,22),(.5,30),(.95,12)],[(.08,0),(.35,.60),(.58,.88),(.80,.55),(.99,0)],.62),np.zeros_like(t)]
    d+=W['th']*(smax(q)*(1.05-.35*fk)*K['thigh']-.66*K['thigh']*ss(.10,.32,t)*(1-ss(.88,1.0,t))*K['cut'])
    d-=W['th']*K.get('slim',0)*ss(.05,.25,t)*(1-ss(.62,.85,t))
    # knee: kneecap, the pads beside its tendon
    kc=Kn+[0,0,0]; pz=P-kc; fr=ss(.6,2.4,pz[:,0]); g=lambda y,z,sy,sz:np.exp(-((pz[:,1]-y)/sy)**2-((pz[:,2]-z)/sz)**2)*fr
    d+=(W['th']+W['ca'])*(.50*g(1.1,-.1,1.15,1.15)+.20*g(-2.6,0,1.2,.75)-.34*g(1.0,2.5,1.5,.75)-.34*g(1.0,-2.7,1.5,.75)-.22*g(3.4,0,.8,1.6))*K['knee']
    # lower leg
    t,a,r=limb(P,Kn,An,fw,Z)
    c=[mus(t,a,[(.05,-146),(.5,-140)],[(.02,18),(.22,40),(.40,32),(.52,12)],[(.02,0),(.14,.90),(.27,1.38),(.40,.85),(.52,0)],.60),
       mus(t,a,[(.05,146),(.45,136)],[(.02,18),(.20,36),(.36,28),(.47,10)],[(.02,0),(.13,.85),(.24,1.15),(.35,.70),(.47,0)],.60),
       mus(t,a,[(.2,98),(.8,125)],[(.15,12),(.42,22),(.8,10)],[(.12,0),(.40,.46),(.62,.26),(.84,0)],.7),
       mus(t,a,[(.2,-100),(.8,-125)],[(.15,12),(.45,22),(.8,10)],[(.16,0),(.45,.50),(.64,.28),(.84,0)],.7),
       mus(t,a,[(.02,34),(.7,14)],[(.02,14),(.25,22),(.7,9)],[(.03,0),(.22,.52),(.42,.34),(.74,0)],.7),np.zeros_like(t)]
    d+=W['ca']*(smax(c)*K['calf']-.34*K['calf']*ss(.06,.18,t)*(1-ss(.55,.78,t))*K['cut']-K.get('calfw',.34)*np.exp(-((t-.27)/.17)**2)*np.sin(np.radians(a))**2+.10*np.exp(-((t-.27)/.10)**2)*(np.abs(a)>90)*np.cos(np.radians(a))**2-K.get('shin',0)*np.exp(-((t-.56)/.13)**2))
    # trunk, seen flat from the front, the side and the back
    x,y,z=P.T; sy=S[1]; tr=np.clip(W['tr'],0,1); cx=J['spine_03'][0]; front=ss(1.5,4.5,x-cx); back=ss(.5,-2.5,x-cx)
    lo=sy-9.4+.055*(z-4.5)**2-.10*z; up=sy+1.4-.10*z; pe=ss(lo-.55,lo+1.0,y)*(1-ss(up-5.5,up+.6,y)*.85)*ss(.15,1.3,z)*(1-ss(8.6,11.5,z)); full=.72+.5*np.exp(-((y-(lo+2.6))/2.8)**2); d+=pe*full*front*np.clip(tr+W['cl']+.6*W['ua'],0,1)*K['pec']
    d-=np.exp(-((y-(lo-.7))/.9)**2)*ss(1,3,z)*(1-ss(7.5,9.5,z))*front*tr*.30*K['pec']; d-=np.exp(-(z/.55)**2)*ss(sy-26,sy-22,y)*(1-ss(sy-3,sy-1,y))*front*tr*.40*K['abs']
    ab=0
    for yc,hh in ((sy-12.6,1.75),(sy-16.4,1.85),(sy-20.4,2.0)): ab=np.maximum(ab,np.clip(1-((y-yc)/hh)**2,0,1)**.5*np.clip(1-((z-1.75)/1.55)**2,0,1)**.5)
    d+=ab*front*tr*.50*K['abs']; d-=np.exp(-((z-3.75)/.6)**2)*ss(sy-26,sy-22,y)*(1-ss(sy-13,sy-10,y))*front*tr*.35*K['abs']
    sideq=ss(4.5,7,z)*(1-ss(4.8,7.2,np.abs(x-cx-.4))); lat=sideq*0
    lt=ss(sy-21,sy-9,y)*(1-ss(sy-5.5,sy-1.5,y))*ss(4.2,7.2,z)*(1-ss(1.5,4.6,x-cx)); d+=lt*np.clip(tr+.5*W['ua']+.5*W['cl'],0,1)*1.25*K['lat']
    for i in range(4): # serratus: small steps on the ribs, in front of the lat
        yc=sy-9.6-2.05*i; xc=cx+3.4+.15*i; d+=np.exp(-((y-yc-.30*(x-xc))/.62)**2-((x-xc)/1.5)**2)*ss(4.5,6,z)*tr*.42*K['abs']
    d+=np.exp(-((z-2.0)/1.15)**2)*back*ss(sy-30,sy-24,y)*(1-ss(sy-9,sy-3,y))*tr*.55*K['back']; d-=np.exp(-(z/.7)**2)*back*ss(sy-29,sy-24,y)*(1-ss(sy-1,sy+3,y))*tr*.42*K['back']
    inf=np.exp(-((y-(sy-6.6)+.18*(z-6))/2.2)**2-((z-6.4)/2.5)**2)*back; d+=inf*.55*K['back']*np.clip(tr+W['cl'],0,1); d+=np.exp(-((y-(sy-3.4))/2.6)**2-((z-2.9)/1.9)**2)*back*.45*K['back']*tr
    # the slope from neck to shoulder
    d+=np.exp(-((y-(sy+3.0)+.42*(z-4.6))/1.7)**2-((z-4.8)/2.7)**2)*(1-ss(1.6,3.6,x-cx))*np.clip(tr+W['cl']+W['nk'],0,1)*(.75+.5*li)*K['trap']
    d-=np.exp(-((y-(sy-17.5))/5.2)**2)*ss(3.2,6.2,z)*tr*K['waist'] # a trim waist
    return d
MAN=dict(slim=.06,elb=.14,cut=.9,waist=.20,arm=.42,delt=.40,fore=.42,thigh=.66,knee=1.0,calfw=.30,calf=.42,shin=.42,pec=.34,abs=.34,lat=.46,back=.62,trap=.36); WOMAN=dict(cut=.7,waist=.1,arm=.24,delt=.28,fore=.20,thigh=.34,knee=.62,calfw=.12,calf=.24,shin=.12,pec=0.,abs=.16,lat=.22,back=.36,trap=.1)
