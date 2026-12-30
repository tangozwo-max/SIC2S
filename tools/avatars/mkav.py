# builds src/av_<id>.js: skinned body, hair, cap and painted skin of one avatar, from the MakeHuman base mesh (CC0)
import sys,base64,io,struct
from who import *
from PIL import Image
from scipy.spatial import cKDTree
import scipy.sparse as sp
who=sys.argv[1];TS=int(sys.argv[2]) if len(sys.argv)>2 else 2048;al=who!='sarah';mu=who=='schmutz';la=who=='tbro'
pk=lambda a,m,l:l if la else m if mu else a # alex, schmutz, tbro
rng=np.random.default_rng(7);S=.0975 if al else .105
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a+1e-12),0,1));gau=lambda x,s:np.exp(-(x/s)**2);nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
V0,VT,F=load();G=groups(F);U='expression/units/caucasian/'
A=MEN[who] if al else SARAH;A={**A,**({} if al else {'breast/female-young-averagemuscle-averageweight-mincup-averagefirmness':1.0}),U+'mouth-corner-puller':.45,**{U+f'eye-{q}-closure':.13 if al else .20 for q in('left','right')},**({} if al else {U+'eyebrows-left-inner-up':-.35,U+'eyebrows-right-inner-up':-.35})}
V=morph(V0,A)*S;N0=len(V)
if al:
    _e=joint(V,G,'l-eye');_h=V-[0,_e[1]-.0205,_e[2]-.0725];_x=np.abs(_h[:,0]);_k=ss(-.115,-.08,_h[:,1])*ss(.115,.06,_h[:,1])*ss(-.035,.02,_h[:,2]);V[:,0]-=np.sign(_h[:,0])*.0075*pk(1,.8,.35)*ss(.034,.064,_x)*_k
def ex(T): return morph(V0*0,T)*S
MOR={'panic':ex({U+'mouth-open':.75,U+'eye-left-opened-up':1,U+'eye-right-opened-up':1,U+'eyebrows-left-up':1,U+'eyebrows-right-up':1,U+'mouth-corner-puller':-.45}),
     'blink':ex({U+'eye-left-closure':1,U+'eye-right-closure':1}),
     'grin':ex({U+'mouth-open':.20,**({} if al else {'breast/female-young-averagemuscle-averageweight-mincup-averagefirmness':1.0}),U+'mouth-corner-puller':.45,U+'mouth-upward-retraction':.25,'cheek/l-cheek-volume-incr':.15,'cheek/r-cheek-volume-incr':.15})}
J=lambda n:joint(V,G,n)
faces=list(G['body']);T=np.array([[f[0][0],f[i][0],f[i+1][0]] for f in faces for i in (1,2)]);TU=np.array([[f[0][1],f[i][1],f[i+1][1]] for f in faces for i in (1,2)])
used=np.unique(T)
# ---- weights in groups: 0 torso 1 armL 2 armR 3 legL 4 legR 5 head 6 handL 7 handR 8 footL 9 footR
w=json.load(open(D+'rigs/default_weights.mhw'))['weights'];W=np.zeros((N0,10));FW={}
for b,l in w.items():
    a=np.array(l);i=a[:,0].astype(int);k=a[:,1];r=b.endswith('.R');n=b.split('.')[0]
    if n.startswith('finger'): FW[b]=(i,k)
    if n in('upperarm01','upperarm02','lowerarm01','lowerarm02'): g={1+r:1}
    elif n=='shoulder01': g={1+r:.55,0:.45}
    elif n.startswith(('wrist','metacarpal','finger')): g={6+r:1}
    elif n.startswith(('upperleg','lowerleg')): g={3+r:1}
    elif n.startswith(('foot','toe')): g={8+r:1}
    elif n in('root','spine01','spine02','spine03','spine04','spine05','breast','clavicle','pelvis'): g={0:1}
    elif n=='neck01': g={0:.75,5:.25}
    elif n=='neck02': g={0:.35,5:.65}
    else: g={5:1}
    for q,m in g.items(): np.add.at(W[:,q],i,k*m)
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
E_=np.unique(np.sort(np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);Ad=sp.coo_matrix((np.ones(2*len(E_)),(np.r_[E_[:,0],E_[:,1]],np.r_[E_[:,1],E_[:,0]])),(N0,N0)).tocsr();Ad=sp.diags(1/np.maximum(np.asarray(Ad.sum(1)).ravel(),1))@Ad
for _ in range(4): W[used]=(.5*W+.5*(Ad@W))[used]
# ---- rest joints
LR=lambda n:[J('l-'+n),J('l-'+n)*[-1,1,1]]
hip,kne,ank,sho,elb,wri=[LR(n) for n in('upper-leg','knee','ankle','shoulder','elbow','hand')];sole=V[used,1].min()
pel=(hip[0]+hip[1])/2;sm=(sho[0]+sho[1])/2;che=sm+[0,.045,0];d0=che-pel
FB=[np.array([a[0],sole+.055,a[2]]) for a in ank]
xhat=np.array([1.,0,0]);tg=nz(d0);Yt=np.cross(xhat,tg)
def bind_torso(P):
    q=P-pel;return np.c_[q@d0/(d0@d0),q@xhat,q@Yt]
hx=(bind_torso(hip[0][None])[0]);sx=bind_torso(sho[0][None])[0]
def limb_at(A,Jn,B,h,t):
    t=np.asarray(t,float)[:,None];seg=np.where(t<1,A+(Jn-A)*t,Jn+(B-Jn)*(t-1));k=np.maximum(0,1-abs(t-1)/.3);mid=((A*.3+Jn*.7)+(Jn*.7+B*.3))/2
    d=nz(nz(Jn-A)+(nz(B-Jn)-nz(Jn-A))*ss(.65,1.35,t));return seg+(mid-seg)*k*k*.4,np.tile(h,(len(t),1)),np.cross(d,h),d
def hinge(A,Jn,B,force=None):
    n=nz(B-A);q=(Jn-A) if force is None else np.array(force,float);q=nz(q-n*(q@n));return np.cross(q,n)
chain={}
for s in(0,1):
    chain[1+s]=(sho[s],elb[s],wri[s],hinge(sho[s],elb[s],wri[s]));chain[3+s]=(hip[s],kne[s],FB[s],hinge(hip[s],kne[s],FB[s],[0,0,1]))
ts=np.linspace(-.9,2.5,341)
def bind_limb(P,c):
    p,X,Y,Z=limb_at(*c,ts);f=P@Z.T-(p*Z).sum(1);dist=((P[:,None]-p[None])**2).sum(2);sg=(f[:,:-1]*f[:,1:]<=0);cost=np.where(sg,dist[:,:-1],1e9);i=cost.argmin(1);bad=cost.min(1)>1e8;i[bad]=dist[bad][:,:-1].argmin(1)
    r=np.arange(len(P));a=f[r,i];b=f[r,i+1];u=np.where(bad,0,a/(a-b+1e-15));t=ts[i]+u*(ts[1]-ts[0]);p,X,Y,Z=limb_at(*c,t);q=P-p;return np.c_[t,(q*X).sum(1),(q*Y).sum(1)]
# rigid frames (rows X,Y,Z, origin)
eye=J('l-eye');Oh=np.array([0,eye[1]-.0205,eye[2]-.0725]);Fr={5:(np.eye(3),Oh)}
for s in(0,1):
    m=np.array([1-2*s,1,1.]);k=[J(f'l-finger-{i}-1')*m for i in(2,3,5)];hz=nz(k[1]-wri[s]);ac=nz(k[2]-k[0]);by=nz(np.cross(hz,ac));by*=np.sign(by[1]);Fr[6+s]=(np.array([np.cross(by,hz),by,hz]),wri[s])
    tz=J('l-toe-2-1')*m-ank[s];tz=nz(np.array([tz[0],0,tz[2]]));Fr[8+s]=(np.array([np.cross([0,1,0],tz),[0,1,0],tz]),FB[s])
# ---- suit: smooth the body under it, then lift it off the skin
Wh=W[:,5]+W[:,6]+W[:,7]+W[:,8]+W[:,9]
lm_=[bind_limb(V,chain[c]) for c in(1,2,3,4)];tA=np.where(V[:,0]>0,lm_[0][:,0],lm_[1][:,0]);tL=np.where(V[:,0]>0,lm_[2][:,0],lm_[3][:,0]);tT=bind_torso(V)
arm=W[:,1]+W[:,2]+W[:,6]+W[:,7]>.5;leg=W[:,3]+W[:,4]+W[:,8]+W[:,9]>.5
neckY=J('neck')[1]+(.012 if al else .012)
collar=lambda P:P[...,1]-(neckY-.30*(P[...,2]-J('neck')[2])) # >0 above the collar
CA,CL=1.90,1.88
suitV=np.where(arm,ss(CA+.03,CA-.03,tA),np.where(leg,ss(CL+.03,CL-.03,tL),ss(.006,-.006,collar(V))));suitV[W[:,5]>.9]=0
if mu: suitV[:]=0 # no wetsuit: shirt and boardshorts
SV=V.copy();tors=suitV*ss(.3,.7,W[:,0])
brw=np.zeros(N0)
for q in 'LR': i,k=np.array(w['breast.'+q])[:,0].astype(int),np.array(w['breast.'+q])[:,1];brw[i]=np.maximum(brw[i],ss(.0,.12,k))
for _ in range(18): SV[used]=(SV+(tors[:,None]*.5)*(Ad@SV-SV))[used]
Nv=vnorm(SV,T)
for sgn in(1,-1): # round the chest: heights from a smooth cap fitted to the ring around it
    q=used[(brw[used]>.5)&(V[used,0]*sgn>0)];q=q[vnorm(V,T)[q,2]>.3];kt=cKDTree(V[q]);tip=q[np.array([len(z) for z in kt.query_ball_point(V[q],.012)]).argmax()];r0=.030 if not al else .018;n_=nz(Nv[used][np.linalg.norm(SV[used]-SV[tip],axis=1)<r0*1.6].mean(0));e1=nz(np.cross([0,1,0],n_));e2=np.cross(n_,e1);d_=SV[used]-SV[tip];x_,y_,h_=d_@e1,d_@e2,d_@n_;rr=np.hypot(x_,y_);near=abs(h_)<.05
    f_=lambda x,y:np.c_[np.ones_like(x),x,y,x*x,x*y,y*y];m_=near&(rr>r0*.75)&(rr<r0*2.1);co,*_=np.linalg.lstsq(f_(x_[m_],y_[m_]),h_[m_],rcond=None);k_=ss(r0*2.0,r0*.6,rr)*near;SV[used]+=n_*((f_(x_,y_)@co-h_-(0 if al else .006*gau(rr,.050)))*k_)[:,None]
if not al:
    pass
B=V.copy();B[used]=SV[used];N=vnorm(B,T);B=B+N*(suitV*.0032)[:,None]
# ---- head: hair volume
H=(V-Oh);ear=np.zeros(N0,bool)
earm=lambda y,z:np.hypot((z-(-.009 if al else -.003)+.10*y)/.0165,(y-.001)/.0295)
ear=(earm(H[:,1],H[:,2])<1)&(abs(H[:,0])>.05)
HLt=np.array([[-.14,-.050],[-.075,-.048],[-.035,-.020],[-.016,.020],[.004,.024],[.012,-.004],[.019,.000],[.024,.046],[.040,.066],[.062,.078],[.085,.088],[.13,.090]]) if al else np.array([[-.14,-.045],[-.075,-.043],[-.035,-.015],[-.016,.020],[.004,.028],[.014,.012],[.022,.018],[.028,.052],[.045,.074],[.070,.090],[.13,.096]])
if mu: HLt=HLt+np.array([[0,0]]*8+[[-.004,.002],[-.007,.004],[-.004,.004],[0,.004]])
if la: HLt=HLt+np.array([[0,.008],[0,.006],[0,.004],[0,0]]+[[0,0]]*8)
hairline=lambda z:np.interp(z,HLt[:,0],HLt[:,1])
hm=ss(-.004,.014,H[:,1]-hairline(H[:,2]))*(W[:,5]>.5)*~ear;hm[H[:,2]>.115]=0
Nh=vnorm(V,T);B=B+Nh*(hm*(pk(.0045+.0085*ss(.05,.10,H[:,1]),.0050,.0028+.0052*ss(.05,.10,H[:,1])) if al else .0055)*(1+.0*hm))[:,None]
# ---- loose clothes: copies of the body surface, cut along clean lines, smoothed and lifted off the body
HY=hip[0][1];SHELL=[] # (points, weights, uv per corner, tris, material)
HEM=HY-.060 if mu else HY-.005;SLV=.70 if mu else 1.80;LEG=.80
def shell(fields,off,sm_n,reg_):
    SB=V.copy()
    for _ in range(sm_n): SB[used]=(.4*SB+.6*(Ad@SB))[used]
    kc=ss(.0,.055,fields[0])[:,None] if reg_>.9 else 1;SB=V+(SB-V)*kc
    Ns=vnorm(SB,T);X_=SB+Ns*off(SB,Ns)[:,None];gap=((X_-B)*Ns).sum(1);X_=X_+Ns*np.maximum(0,.0035-gap)[:,None]
    at=np.c_[X_,W,np.stack(fields,1)][T];at=np.concatenate([at,VT[TU]],2)
    for k in range(len(fields)): # clip the triangles where the field gets negative
        f=at[:,:,13+k];s=f>0;n_=s.sum(1);out=[at[n_==3]]
        for m_ in(1,2):
            q=at[n_==m_];g=s[n_==m_]
            if not len(q): continue
            lone=(g if m_==1 else ~g).argmax(1);r_=np.arange(len(q));a,b,c_=[q[r_,(lone+j)%3] for j in(0,1,2)]
            cut=lambda u,v:u+(v-u)*(u[:,13+k]/(u[:,13+k]-v[:,13+k]+1e-12))[:,None]
            ab,ac=cut(a,b),cut(a,c_);out+=[np.stack([a,ab,ac],1)] if m_==1 else [np.stack([ab,b,c_],1),np.stack([ab,c_,ac],1)]
        at=np.vstack(out)
    fl=at.reshape(-1,at.shape[2]);_,i,inv_=np.unique(np.round(fl[:,:3]*2e5).astype(int),axis=0,return_index=True,return_inverse=True);tr=inv_.ravel().reshape(-1,3);ok=(tr[:,0]!=tr[:,1])&(tr[:,1]!=tr[:,2])&(tr[:,0]!=tr[:,2])
    w_=fl[i,3:13];SHELL.append((fl[i,:3],w_/w_.sum(1,keepdims=True),at[ok][:,:,-2:],tr[ok],reg_));print('shell',len(i),int(ok.sum()))
big=np.where(arm|leg,1.,1.)
if mu or la:
    an=np.arctan2(V[:,0],-(V[:,2]-pel[2]));dn=ss(sm[1]-.05,HEM,V[:,1])*~arm
    sl=ss(.05,SLV,tA)*arm;aa=np.where(V[:,0]>0,np.arctan2(lm_[0][:,2],lm_[0][:,1]),np.arctan2(lm_[1][:,2],lm_[1][:,1]))
    fcol=-collar(V)-(.016 if mu else -.004);fhem=np.where(arm,1.,V[:,1]-HEM);fsl=np.where(arm,SLV-tA,1.)
    if mu:
        fold=.0036*np.sin(an*8+5*V[:,1]*3)*dn+.0024*np.sin(an*13+1.3-V[:,1]*14)*dn+.0026*np.sin(aa*3+tA*5)*sl
        shell([fcol,fhem,fsl],lambda P,N:.0055+.002*ss(.0,.05,fcol)+.013*dn+.012*sl+fold,14,1.)
        al_=np.where(V[:,0]>0,np.arctan2(lm_[2][:,2],lm_[2][:,1]),np.arctan2(lm_[3][:,2],lm_[3][:,1]));low=ss(.0,LEG,tL)*leg;inn=ss(.02,.06,abs(V[:,0]))
        shell([np.where(arm|(W[:,5]>.2),-1.,HY+.030-V[:,1]),np.where(leg,LEG-tL,np.where(arm,-1.,1.))],lambda P,N:.0050+(.0170*low+(.0042*np.sin(al_*5+tL*3)+.0025*np.sin(al_*9-tL*6+1))*low)*(.35+.65*inn),12,.6)
    else:
        fold=(.0016*np.sin(V[:,1]*95+an*2.5+2*np.sin(an*3))*gau(V[:,1]-(HY+.13),.10)+.0012*np.sin(an*11+V[:,1]*20)*dn)*~arm+.0013*np.sin(tA*52+2*np.sin(aa*2))*gau(tA-1,.35)*arm
        shell([fcol,fhem,fsl],lambda P,N:.0052+.0030*dn+.0022*ss(1.4,1.8,tA)*arm+fold,8,1.)
inside=np.zeros(N0,bool) # mouth cavity: faces that look inwards
P_=[] # extra pieces: (verts, tris, group coords kind, colours)
extra_V=[];extra_T=[];extra_C=[];nE=0
def add(v,t,c):
    global nE
    extra_V.append(v);extra_T.append(np.asarray(t)+nE);extra_C.append(np.broadcast_to(c,(len(v),4)) if np.ndim(c)==1 else c);nE+=len(v)
def tube(path,nrm,wd,th,cols,sides=4,flat=0):
    n=len(path);d=nz(np.gradient(path,axis=0));x=nz(np.cross(nrm,d));y=np.cross(d,x);a=np.arange(sides)/sides*2*np.pi+.3;v=(path[:,None]+x[:,None]*(np.cos(a)*1.0)[None,:,None]*wd[:,None,None]+y[:,None]*np.sin(a)[None,:,None]*th[:,None,None]).reshape(-1,3);t=[]
    for i in range(n-1):
        for k in range(sides):
            p,q=i*sides+k,i*sides+(k+1)%sides;t+=[[p,q,q+sides],[p,q+sides,p+sides]]
    add(v,t,np.repeat(cols,sides,0))
hv=np.where((W[:,5]>.5)&np.isin(np.arange(N0),used)&~ear)[0];HB=B[hv]-Oh;HN=vnorm(B,T)[hv];kd=cKDTree(HB)
def surf(p,k=6):
    dd,i=kd.query(p,k);w_=1/(dd+1e-4)**2;w_/=w_.sum(-1,keepdims=True);n=nz((HN[i]*w_[...,None]).sum(-2));c=(HB[i]*w_[...,None]).sum(-2);return p-n*((p-c)*n).sum(-1,keepdims=True),n
if al and not mu: # dark wavy hair, longer on top and falling forward, short at the sides
    htri=T[(hm[T]>.55).all(1)];a=B[htri]-Oh;ar=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1);cen=a.mean(1);top=ss(.040,.080,cen[:,1])
    pr=ar*(.5+1.3*top);pr/=pr.sum();ids=rng.choice(len(a),1500 if not la else 3200,p=pr);bc=rng.dirichlet([1,1,1],len(ids));R=(a[ids]*bc[...,None]).sum(1);keep=[]
    for p in R:
        md=.0078 if la else .0098 if p[1]>.070 else .0108
        if all(np.linalg.norm(p-q)>md for q in keep): keep.append(p)
    print('locks',len(keep))
    if la: keep=[p for p in keep if p[1]>.050+.006*rng.normal()] # cropped sides are only painted
    for p in keep:
        tp=float(ss(.040,.085,p[1]));near=abs(p[2]+.004)<.030 and p[1]<.055;front=float(ss(.045,.085,p[2])*ss(.07,.085,p[1]));mid=float(gau(p[0]+.004,.022))
        L=((.016+.014*tp) if la else (.018+.052*tp))*rng.uniform(.8,1.25)*(.55 if near else 1)*(1-.35*front*mid);n=13 if tp>.35 else 6
        _,nn=surf(p[None]);nn=nn[0];sg=np.sign(p[0]+.004+.004*rng.normal())
        fw=np.array([sg*(.95+.2*rng.normal()),-.10,.75-.55*mid]);bk=np.array([p[0]*6,-.8,-.7]);d=fw*ss(-.055,-.005,p[2])+bk*ss(-.005,-.055,p[2]);d=d*tp+np.array([sg*.2,-1,-.45])*(1-tp)+rng.normal(0,.30,3)
        if la: d=np.array([.42*(1 if p[0]>-.03 else .2)+.16*rng.normal(),.25,-.9])*tp+np.array([sg*.1,-1,-.55])*(1-tp)+rng.normal(0,.07,3)
        fr_=float(ss(.005,.075,p[2])*ss(.045,.075,p[1]));up_=((.0045+.0165*fr_)*tp+.0012)*rng.uniform(.6,1.3)
        path=[];nr=[];ph=rng.uniform(0,6.28);hand=rng.choice([-1,1]);am=((.0001+.0001*tp) if la else (.0012+.0068*tp))*rng.uniform(.65,1.25);tu=rng.uniform(1.0,2.1)*(.35+.65*tp)*(.05 if la else 1);lift=((.0008+.0034*tp) if la else (.0015+.0165*tp))*rng.uniform(.55,1.35);q=p.copy()
        for i in range(n):
            u=i/(n-1);c,m=surf(q[None]);c,m=c[0],m[0];d=nz(d-m*(d@m));b=np.cross(m,d);h=-.002+.002+lift*np.sin(np.pi*min(1,.10+u*.78))**.8;an=ph+hand*u*tu*6.28;r_=am*ss(0,.45,u);path.append(c+m*(h+r_*(1+np.cos(an))*.8)+b*r_*np.sin(an));nr.append(m);q=c+d*L/(n-1);d=d+np.array([0,(-.10 if not la else -.02)*tp,0])
            if la: path[-1]=path[-1]+nz(m+np.array([.10,.9,.15])*fr_)*up_*u**1.15
        u=np.linspace(0,1,n);wd=((.0030) if la else (.0050+.0006*tp))*rng.uniform(.75,1.2)*(1-.85*u**2.5);th=wd*.62;g=rng.uniform(.65,1.4);cc=np.array([.098,.072,.060])*g;gr=.5*float(ss(.03,.0,p[1]))*(rng.random()<.2);cc=cc*(1-gr)+np.array([.30,.28,.27])*gr
        
        if la: gr=np.clip(rng.normal(.66,.22),0,1);cc=np.array([.170,.155,.145])*g*(1-gr)+np.array([.62,.615,.60])*rng.uniform(.8,1.15)*gr
        cl=np.c_[cc[None]*(.60+.70*u[:,None]),np.full(n,.10)];tube(np.array(path)+Oh,np.array(nr),wd,th,cl,4 if tp>.35 else 3)
else: # blonde hair combed back into the ponytail
    tail=np.array([0,.094,-.076]) if mu else np.array([0,.018,-.100]);htri=T[(hm[T]>.10).all(1)];a=B[htri]-Oh;ar=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1);ids=rng.choice(len(a),1500,p=ar/ar.sum());bc=rng.dirichlet([1,1,1],1500);R=(a[ids]*bc[...,None]).sum(1);keep=[]
    for p in R:
        if np.linalg.norm(p-tail)>.035 and all(np.linalg.norm(p-q)>.0105 for q in keep): keep.append(p)
    print('locks',len(keep))
    for p in keep:
        n=9;L=min(np.linalg.norm(p-tail)*1.12,.085);q=p.copy();path=[];nr=[];ph=rng.uniform(0,6.28);wv=rng.uniform(.0004,.0016)
        for i in range(n):
            u=i/(n-1);c,m=surf(q[None]);c,m=c[0],m[0];d=tail-c;dl=np.linalg.norm(d);d=nz(d-m*(d@m)*min(1,dl/.03));b=np.cross(m,d);path.append(c+m*(-.0012+.0030*np.sin(np.pi*min(1,.12+.8*u)))+b*wv*np.sin(ph+u*5));nr.append(m);q=c+d*L/(n-1)
            if dl<.016: q=c+d*.0005
        u=np.linspace(0,1,n);g=rng.uniform(.78,1.18);cc=(np.array([.40,.285,.180])+np.array([.27,.205,.135])*rng.random()**1.6) if mu else np.array([.84,.605,.385])
        cc=cc*g;tube(np.array(path)+Oh,np.array(nr),(.0052*np.sin(np.pi*np.clip(.10+u*.84,0,1))**.6+.0006)*rng.uniform(.8,1.2),np.full(n,.0017),np.c_[np.tile(cc,(n,1))*(.80+.25*np.sin(np.pi*u))[:,None],np.full(n,.12)],4)
    if mu: # the bun: strands wound round a small ball, with a dark band and a few ends that stick out
        ax_=nz(np.array([0,.80,-.60]));c0=tail+ax_*.022;e1=np.array([1.,0,0]);e2=np.cross(ax_,e1);R0=.0235
        for j in range(26):
            th0=rng.uniform(0,6.28);la0=rng.uniform(-1.1,1.1);n=15;tw=rng.uniform(2.2,3.6)*rng.choice([1,1,1,-1]);path=[];nr=[]
            for i in range(n):
                u=i/(n-1);a_=th0+tw*u;b_=np.clip(la0+.5*np.sin(u*3+j),-1.3,1.3);m=nz((e1*np.cos(a_)+e2*np.sin(a_))*np.cos(b_)+ax_*np.sin(b_));path.append(c0+m*(R0*(.92+.10*np.sin(j*2.1)))*np.array([1.05,1,1]));nr.append(m)
            g=rng.uniform(.75,1.2);cc=(np.array([.40,.285,.180])+np.array([.27,.205,.135])*rng.random()**1.6)*g;u=np.linspace(0,1,n);tube(np.array(path)+Oh,np.array(nr),.0060*np.sin(np.pi*np.clip(.06+u*.88,0,1))**.5+.0005,np.full(n,.0034),np.c_[np.tile(cc,(n,1))*(.75+.3*np.sin(np.pi*u))[:,None],np.full(n,.12)],4)
        a_=np.linspace(0,6.6,16);path=tail[None]+ax_*.004+(e1[None]*np.cos(a_)[:,None]+e2[None]*np.sin(a_)[:,None])*.0125;tube(path+Oh,nz(path-tail),np.full(16,.0045),np.full(16,.0022),np.tile([.05,.045,.05,.1],(16,1)),4)
        for j in range(7):
            m=nz(rng.normal(0,1,3)*[1,.6,.6]+ax_*1.2+[0,.3,0]);n=6;u=np.linspace(0,1,n);path=c0+m*(R0*.9)+m*(u*rng.uniform(.012,.026))[:,None]+np.array([0,-.010,0])*(u*u)[:,None];tube(path+Oh,np.tile(nz(np.cross(m,e1)),(n,1)),.0018*(1-.8*u),np.full(n,.0009),np.tile([.44,.31,.20,.12],(n,1)),3)
    for sg in(1,-1): # loose strands at the temples
        for j in range(3 if not mu else 1):
            p=np.array([sg*.066,.040-.008*j,.036-.006*j]);q=p;path=[];nr=[];n=9
            for i in range(n):
                u=i/(n-1);c,m=surf(q[None]);c,m=c[0],m[0];path.append(c+m*(.001+.006*u*u+.003*np.sin(u*5+j)));nr.append(m);q=c+np.array([0,-1,-.15-.35*u])*(.052+.012*j)/(n-1)
            tube(np.array(path)+Oh,np.array(nr),.0016*(1-.8*np.linspace(0,1,n)**2),np.full(n,.0010),np.tile([.50,.37,.24,.12] if mu else [.85,.63,.41,.12],(n,1)),3)
HD=None
if la: # a soft hood of the same thin cloth: open, pulled off the head, hanging in folds from the collar down the back
    q_=used[(W[used,5]<.75)&~arm[used]&~leg[used]];SB=V.copy()
    for _ in range(10): SB[used]=(.4*SB+.6*(Ad@SB))[used]
    k2=cKDTree(SB[q_]);N2=vnorm(SB,T)[q_];P2=SB[q_]
    def bod(p,k=8):
        dd,i=k2.query(p,k);w_=1/(dd+2e-3)**2;w_/=w_.sum(-1,keepdims=True);n=nz((N2[i]*w_[...,None]).sum(-2));c=(P2[i]*w_[...,None]).sum(-2);return p-n*((p-c)*n).sum(-1,keepdims=True),n
    nA,nU_=73,57;ang=np.linspace(-2.75,2.75,nA);nk=J('neck');cn=np.array([0,neckY,nk[2]]);tgt=np.array([0,neckY-.46,SB[q_][:,2].min()]);VV=np.zeros((nA,nU_,3));CC=np.zeros((nA,nU_,4))
    for ia,a in enumerate(ang):
        dr=np.array([np.sin(a),0,-np.cos(a)]);rr_=np.linspace(.02,.14,121);pp=cn+dr*rr_[:,None];pp[:,1]=neckY-.30*(pp[:,2]-nk[2])-.004;c,n=bod(pp);sd=((pp-c)*n).sum(1);j=np.argmax(sd>0);q=c[j].copy()
        bk=float(ss(2.3,.15,abs(a)));D=.018+.160*bk**1.7;T_=.0100+.0270*bk;pth=[];nn_=[]
        for iu in range(nU_):
            c,n=bod(q[None]);c,n=c[0],n[0];pth.append(c);nn_.append(n);side=np.array([np.sin(a)*.5,-1,-.25]);d=nz(tgt-c)*(.35+.65*bk)+nz(side)*(.65-.65*bk);d=nz(d-n*(d@n));q=c+d*D/(nU_-1)
        pth=np.array(pth);nn_=np.array(nn_);u=np.linspace(0,1,nU_);wob=.035*np.sin(a*2.3+.6)+.02*np.sin(a*5.1)
        body_=np.sin(np.pi*np.clip(u,0,1)**.72)**.55;h=T_*body_
        cr=sum(k*gau(u-(m+wob*s_+dp*(1-np.cos(a*.9))),w_) for m,w_,k,s_,dp in((.21,.050,.62,1,-.05),(.45,.042,.42,-1.2,-.10),(.66,.040,.38,.8,-.16),(.84,.035,.25,-.7,-.2)));cr=np.clip(cr,0,.8)*(.35+.65*bk)
        rip=.0011*np.sin(a*17+u*9)*u*bk+.0008*np.sin(a*29-u*14)*bk
        VV[ia]=pth+nn_*(h*(1-cr)+rip*body_+.0045)[:,None]+np.array([0,1.,0])*(.016*bk*gau(u-.09,.08))[:,None]
        sh_=(1-.42*cr)*(1-.30*ss(.90,1,u))*(1+3*rip/.01*.3);CC[ia]=np.c_[np.array([.86,.875,.885])*np.clip(sh_,.4,1.06)[:,None],np.full(nU_,.16)]
    t_=[]
    for i in range(nA-1):
        for j in range(nU_-1): p_=i*nU_+j;t_+=[[p_,p_+1,p_+nU_+1],[p_,p_+nU_+1,p_+nU_]]
    t_=np.array(t_);vv=VV.reshape(-1,3)
    if (vnorm(vv,t_)*nn_[0]).sum()<0 or 1: t_=t_[:,::-1]
    a0=nE;add(vv,t_,CC.reshape(-1,4));HD=(a0,nE)
# teeth
for g,c in(('helper-upper-teeth',[.80,.77,.71,.3]),('helper-lower-teeth',[.66,.62,.57,.3])):
    f=tris([[a for a,_ in q] for q in G[g]]);u,i=np.unique(f,return_inverse=True);add((V[u]-J('mouth'))*[.60,.9,.80]+J('mouth')-[0,0,.0060],i.reshape(-1,3),np.array(c));
    if 'lower' in g: LT=(nE-len(u),nE)
    else: UT=(nE-len(u),nE)
EV=np.vstack(extra_V);ET=np.vstack(extra_T);EC=np.vstack(extra_C)
eyT=[tris([[a for a,_ in q] for q in G[f'helper-{s}-eye']]) for s in'lr']
# ---- assemble unique points: used body verts, eyes, extra
eu=np.unique(np.vstack(eyT));ids=np.r_[used,eu];mp=np.full(N0,-1);mp[ids]=np.arange(len(ids));PU=np.vstack([B[ids],EV]+[s[0] for s in SHELL]);nb=len(used);nS0=len(ids)+len(EV);nU=len(PU);WW=np.zeros((nU,10));WW[:len(ids)]=W[ids];WW[nb:,:]=0;WW[nb:,5]=1
if HD: WW[len(ids)+HD[0]:len(ids)+HD[1]]=0;WW[len(ids)+HD[0]:len(ids)+HD[1],0]=1
_q=nS0
for s in SHELL: WW[_q:_q+len(s[0])]=s[1];_q+=len(s[0])
WW[WW<.02]=0;o=np.argsort(-WW,1)[:,3:]
for i in range(o.shape[1]): WW[np.arange(nU),o[:,i]]=0
WW/=WW.sum(1,keepdims=True)
crd={0:bind_torso(PU)}
for c in chain: crd[c]=bind_limb(PU,chain[c])
for g,(M_,o_) in Fr.items(): crd[g]=(PU-o_)@M_.T
# relaxed hand: bend the finger joints
SF={}
for s in(0,1):
    m=np.array([1-2*s,1,1.]);P=PU[:nb].copy();M_,o_=Fr[6+s];sd='LR'[s];Vh=P.copy();ang={1:(.10,.18,.15),2:(.30,.45,.28),3:(.42,.55,.32),4:(.52,.62,.36),5:(.62,.66,.38)};full=B.copy()
    for f in range(1,6):
        R=np.eye(3);off=np.zeros(3);jt=[J(f'l-finger-{f}-{k}')*m for k in(1,2,3)];acc=np.zeros((N0,3));cum=[]
        dr=nz(jt[2]-jt[0]);ax=nz(np.cross(M_[1],dr)) if f>1 else nz(np.cross(M_[0]*(1-2*s)*-1+M_[1]*.4,dr))
        Mt=np.eye(4)
        for k in(0,1,2):
            a=ang[f][k];x,y,z=ax;c_,s_=np.cos(a),np.sin(a);K_=np.array([[0,-z,y],[z,0,-x],[-y,x,0]]);Rk=np.eye(3)+s_*K_+(1-c_)*K_@K_;Q=np.eye(4);Q[:3,:3]=Rk;Q[:3,3]=jt[k]-Rk@jt[k];Mt=Mt@Q;i,kw=FW[f'finger{f}-{k+1}.{sd}'];full[i]+=kw[:,None]*((B[i]@Mt[:3,:3].T+Mt[:3,3])-B[i])
    SF[s]=(full[used]-o_)@M_.T
# ---- uv, corners -> render vertices
EU0=np.array([.80,.975]) # eye patch, v upwards
def eyeuv(s,P):
    c=J('l-eye')*[1-2*s,1,1];q=(P-c)/.0135;return np.c_[.865+.058*np.clip(q[:,0],-1,1)+.0,.915+.058*np.clip(q[:,1],-1,1)]
Tm=[mp[T]];uvc=[VT[TU]];kind=[np.zeros(len(T),int)]
for s in(0,1):
    t=eyT[s];P=V[t];cz=J('l-eye')[2];t=t[(P[...,2]>cz-.002).all(1)];Tm.append(mp[t]);uvc.append(eyeuv(s,V[t.ravel()]).reshape(-1,3,2));kind.append(np.ones(len(t),int))
Tm.append(ET+len(ids));uvc.append(np.zeros((len(ET),3,2)));kind.append(np.full(len(ET),2));_q=nS0
for s in SHELL: Tm.append(s[3]+_q);uvc.append(s[2]);kind.append(np.zeros(len(s[3]),int));_q+=len(s[0])
Tm=np.vstack(Tm);uvc=np.vstack(uvc);kind=np.concatenate(kind)
key=np.c_[Tm.ravel(),np.round(uvc.reshape(-1,2)*65535).astype(int),np.repeat(kind,3)];ur,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel().reshape(-1,3);nR=len(ur)
reg=np.zeros(nU);sv=np.zeros(N0);sv[:]=suitV;lyc=np.where(arm,tA<.70,np.where(leg,0,1))*(tT[:,0]>.02)
reg[:nb]=np.where(sv[used]>.5,np.where(lyc[used]>0,1.,.8),0);_q=nS0
for s in SHELL: reg[_q:_q+len(s[0])]=s[4];_q+=len(s[0])
col=np.zeros((nR,4))
r=ur[:,0];k=ur[:,3];col[k==0]=np.c_[reg[r],ur[:,1]/65535,ur[:,2]/65535,np.full(nR,10)][k==0];col[k==1]=np.c_[np.full(nR,2.),ur[:,1]/65535,ur[:,2]/65535,np.full(nR,10)][k==1];col[k==2]=EC[r[k==2]-len(ids)]
print(who,'points',nU,'render',nR,'tris',len(Tm),'extra tris',len(ET))
# ---- texture
print('raster');Nn=vnorm(B,T);cur=np.zeros(N0);LP_=(Ad@V-V);cur=(LP_*Nn).sum(1)/S*.1
for _ in range(2): cur[used]=(.5*cur+.5*(Ad@cur))[used]
att=np.c_[B-Oh,Nn,tA,tL,arm*1.,leg*1.,np.where(suitV>0,1,0),cur,ear*1.,tT[:,0],W[:,5],tT[:,2]]
Pt=np.c_[VT[:,0]*TS,(1-VT[:,1])*TS,np.zeros(len(VT))];I,mk=raster(Pt,TU,(TS,TS),att[T]);from scipy import ndimage as nd
idx=nd.distance_transform_edt(~mk,return_distances=False,return_indices=True);I=I[idx[0],idx[1]]
px,py,pz=I[...,0],I[...,1],I[...,2];n=nz(I[...,3:6]);ta,tl,ar_,le_=I[...,6],I[...,7],I[...,8]>.5,I[...,9]>.5;cu=I[...,11];cu=cu*(1-.9*ss(-.092,-.104,I[...,1])*(I[...,14]>.03));er=ss(1.12,.95,np.hypot((I[...,2]-(-.009 if al else -.003)+.10*I[...,1])/.0165,(I[...,1]-.001)/.0295))*(abs(I[...,0])>.05);tt=I[...,13];hd=I[...,14];ax=abs(px)
def noise(f,seed,o=3):
    g=np.random.default_rng(seed);R=[g.normal(size=(3,))*0 for _ in range(1)];v=0;a=1;tot=0
    lat=g.random((32,32,32))
    for k in range(o):
        q=np.stack([px,py,pz])*f*2**k;i=np.floor(q).astype(int);w_=q-i;w_=w_*w_*(3-2*w_);r_=0
        for c in range(8):
            b=[(c>>j)&1 for j in range(3)];ww=1
            for j in range(3): ww=ww*(w_[j] if b[j] else 1-w_[j])
            r_=r_+ww*lat[(i[0]+b[0])%32,(i[1]+b[1])%32,(i[2]+b[2])%32]
        v=v+a*r_;tot+=a;a*=.5
    return v/tot
C=lambda *c:np.array(c,float);mix=lambda a,b,t:a+(np.asarray(b)-a)*np.asarray(t)[...,None]
n1=noise(60,1);n2=noise(400,2,3);n3=noise(18,3)
sk=pk(C(.70,.475,.355),C(.775,.525,.405),C(.760,.525,.405)) if al else C(.835,.605,.480);c=np.ones(I.shape[:2]+(3,))*sk
c=c*(1+.10*(n1-.5)+.07*(n2-.5))[...,None];red=pk(C(.70,.36,.27),C(.80,.38,.30),C(.78,.38,.30)) if al else C(.86,.47,.39)
face=hd>.5
ck=face*(gau(ax-.043,.017)*gau(py+.006,.017)*.55+gau(px,.013)*gau(py+.010,.012)*(pz>.09)*.5+er*.35);c=mix(c,red,ck*.55)
hand=ar_&(ta>1.95);c=mix(c,red,hand*.10*n3*2);foot=le_&(tl>1.9);c=mix(c,red,foot*.18*ss(-.02,.05,-n[...,1])*0)
c=c*(1-np.clip(cu*(9 if al else 8),-.10,.42))[...,None] # creases darker, ridges a little lighter
ey,ex_=.0205,.0302 if not al else .0272
if al: # eye corners from the mesh; everything in head coordinates
    ly,lw,uh,lh=-.0480,.0238,.0050,.0102
else: ly,lw,uh,lh=-.0425,.0225,.0078,.0135
sm_=lambda x:np.clip(x,0,1)
fr=face&(pz>.05)
# lips
lx=ax/lw;mid=ly+(.0022*lx**2);top=mid+uh*np.sqrt(sm_(1-lx**2.2))*(1-.20*gau(px,.0032));bot=mid-lh*np.sqrt(sm_(1-lx**2.0));lip=fr*ss(-.0008,.0012,top-py)*ss(-.0008,.0014,py-bot)*(lx<1)
lc=C(.60,.345,.305) if al else C(.80,.415,.385);lips=lc*(1+.16*(noise(900,5,2)-.5))[...,None];c=mix(c,lips,lip*(.75 if al else .85));c=mix(c,lc*.35,fr*gau(py-mid,.0009)*(lx<1.03)*.75)
c=mix(c,C(.30,.12,.11),(face&(pz<.085)&(ax<.024)&(abs(py-ly)<.03)&(pz>.03)&(n[...,2]<.2)&(ax<.02))*.0)
# lids, lashes, socket
de=np.hypot((ax-ex_)/.0165,(py-ey)/.0088);c=c*(1-fr*.22*gau(de-1.15,.45)*ss(-.004,.008,py-ey))[...,None];c=mix(c,C(.40,.22,.18) if al else C(.55,.30,.25),fr*.22*gau(de-1.0,.40)*ss(.002,-.006,py-ey))
c=mix(c,C(.13,.09,.08),fr*gau(np.hypot((ax-ex_)/.0150,(py-ey+.0006)/.0066)-1,.085)*ss(.0005,.004,py-ey)*(.55 if al else .85))
# brows with hairs
by=(.0345 if al else .0375)+.0028*np.sin(sm_((ax-.010)/.042)*np.pi*.95)-.0018*ss(.034,.050,ax);bw=(.0046 if al else .0028)*(1-.62*ss(.022,.050,ax))*ss(.006,.013,ax);bh=fr*ss(1.15,.45,abs(py-by)/np.maximum(bw,1e-5))*ss(.052,.046,ax)
g=.5+.5*np.sin((ax*1.0+(py-by)*(-1.1))*1500+14*n2);c=mix(c,pk(C(.10,.072,.058),C(.34,.22,.14),C(.17,.13,.11)) if al else C(.42,.29,.17),bh*(.62+.38*g)*(pk(.95,.70,.88) if al else .78))
if al: # full short beard, greyer at the chin, moustache
    cl=np.interp(pz,[-.02,.004,.020,.045,.070,.10],[.012,.008,-.018,-.034,-.046,-.040]);yb=np.interp(pz,[-.01,.012,.035,.060,.10],[-.040,-.060,-.086,-.097,-.111]);und=ss(-.007,.007,py-yb)*ss(.5,.85,hd);bd=ss(-.007,.011,cl-py)*(1-.42*ss(.030,.055,pz)*ss(.030,.040,ax)*ss(-.078,-.060,py))*ss(-.006,.008,pz)*und*(er<.3)
    sb=ss(.004,.010,pz)*ss(.027,.020,pz)*ss(.050,.040,py)*(er<.3)*(ax>.05);mo=ss(-.0305,-.0345,py-.10*(ax-.01)*(ax>.01)*-1)*ss(-.055,-.05,py)*ss(.040,.032,ax)*(pz>.06)*(1-.35*gau(px,.0022)*(py>-.042));bd=np.maximum(np.maximum(bd,sb),mo)*face;nl=1-.985*np.maximum(lip,fr*(lx<1)*(py<top)*(py>bot));bd=bd*nl;bd*=1-.55*gau(ax-.014,.0045)*gau(py+.0665,.0045)
    h1=noise(1500,8,2);h2=.5+.5*np.sin((px*np.sign(px)*.9+py*.5)*3400+9*n2+5*n1);dn=np.clip(.50+.55*h1+.40*h2-.25,0,1);gry=np.clip(pk(0,0,.62*ss(-.030,-.060,py)+.30)+pk(1.0,.12,1.0)*gau(ax-.017,.011)*ss(-.062,-.076,py)+.22*ss(.045,.06,ax)*ss(-.02,-.05,py),0,1)*ss(.44,.56,h1)
    bc_=mix(np.ones_like(c)*pk(C(.125,.092,.074),C(.43,.250,.150),C(.24,.215,.20)),pk(C(.52,.49,.46),C(.50,.36,.26),C(.62,.60,.58)),gry*.8);c=mix(c,bc_*(.65+.75*h2*h1)[...,None],np.clip(bd*(pk(.55,.40,.38)+pk(.60,.62,.55)*dn),0,pk(.96,.88,.86)))
    zi=fr*np.maximum(gau(py-.003+.10*np.maximum(0,ax-.02),.0072)*ss(.052,.042,ax),0)*(.60+.5*n1)*ss(.40,.52,n1+.22);c=mix(c,C(.93,.92,.91),np.clip(zi*pk(.6,0,0),0,.42));fk=(noise(620,9,1)>.80)*gau(py+.002,.020)*ss(.056,.040,ax)*fr;c=mix(c,C(.40,.22,.15),fk*pk(.34,.16,0))
else: # a little sunscreen on the nose, freckles
    fk=(noise(700,9,1)>.80)*gau(py+.004,.016)*ss(.060,.045,ax)*fr;c=mix(c,C(.62,.38,.26),fk*.35);zi=fr*gau(py+.001,.0062)*ss(.017,.011,ax);c=mix(c,C(.95,.94,.92),zi*0)
# scalp hair
hl=hairline(pz);hk=face*ss(-.003,.006,py-hl+.006*(noise(500,11,2)-.5))*(er<.35)*(pz<.12);st=np.arctan2(pz+.03,px);s1=.5+.5*np.sin((py*420 if al and not mu else (py*0)) + (st*46 if al and not mu else np.arctan2(py-(.088 if mu else .012),pz+(.100 if mu else .125))*105)+(7 if al and not mu else 2.2)*n1);hc=pk(C(.070,.052,.044),C(.37,.265,.165),C(.36,.35,.34)) if al else C(.77,.55,.35);c=mix(c,hc*(.62+.50*s1*(.6+.8*n2))[...,None],np.clip(hk*1.05,0,1))
mth=(mpx:=(np.arange(TS)[None]/TS>.752)&(np.arange(TS)[None]/TS<.93)&((1-np.arange(TS)[:,None]/TS)<.140)&~((np.arange(TS)[None]/TS<.772)&((1-np.arange(TS)[:,None]/TS)>.09)));c=np.where(mth[...,None],C(.34,.12,.11)*(.8+.4*n1)[...,None],c)
# ---- suit
st_=np.where(ar_,ta<CA,np.where(le_,tl<CL,collar(np.stack([px,py,pz],-1)+Oh)<0))
wr=noise(26,21,3);fine=noise(2200,22,1)
u=np.ones_like(c)*(pk(C(.105,.110,.115),C(.150,.185,.165),C(.085,.105,.170)) if al else C(.115,.225,.315))
line=lambda d,w_=.0011:gau(d,w_)
def bandmask(t,a,b,e=.006): return ss(a-e,a+e,t)*ss(b+e,b-e,t)
cd0=-collar(np.stack([px,py,pz],-1)+Oh);X=ax;seams=np.zeros(px.shape);yW=(py+Oh[1])
if al:
    olive=pk(C(.135,.142,.146),C(.205,.255,.225),C(.095,.120,.195));sh=ar_*1.;u=mix(u,olive,(ar_&(ta>.10))*ss(.10,.13,ta)*.85);seams=np.maximum(seams,ar_*line(ta-.115,.004))
    side=(~ar_&~le_)*ss(.55,.42,abs(n[...,2]));u=mix(u,pk(C(.085,.090,.096),C(.075,.085,.085),C(.050,.055,.070)),side*.8)
    if la: u=mix(u,C(.050,.052,.056),(~ar_&~le_)*(n[...,2]>.05)*ss(-.300,-.310,py+.16*ax)*ss(-.455,-.445,py-.45*ax+.06)*ss(.112,.106,ax))
    zz=py+.40*(px)*1.0-(-.205);seams=np.maximum(seams,(~ar_&~le_)*(n[...,2]>.15)*(abs(px)<.13)*line(zz,.0013)) # chest zip
    u=mix(u,C(.45,.46,.46),(~ar_&~le_)*(n[...,2]>.15)*(abs(px)<.105)*gau(zz,.0007)*.8)
    tr_=(~ar_&~le_)*(n[...,2]>.12);seams=np.maximum(seams,tr_*line(py+.330-.10*ax,.0013));seams=np.maximum(seams,ar_*line(ta-.62-.9*I[...,2]*0-.35*n[...,2],.006)*.8);red_=(~ar_&~le_)*ss(.0125,.0110,cd0);u=mix(u,pk(C(.62,.085,.135),C(.80,.62,.25),C(.060,.070,.110))*(.86+.28*(np.sin(px*2600)*np.sin(py*2600)>0))[...,None],red_)
    u=mix(u,pk(C(.30,.72,.70),C(.80,.62,.25),C(.86,.86,.84)),ar_*(px>0)*bandmask(ta,1.71,1.84,.003)*ss(.35,.5,n[...,1]))
    mar=pk(C(.52,.115,.170),C(.80,.62,.25),C(.18,.42,.70));out=ss(-.25,.15,n[...,0]*np.sign(px));u=mix(u,mar,le_*(px<0)*out*np.maximum(bandmask(tl,.60,.665,.003),bandmask(tl,.70,.765,.003))*ss(.30,.42,n1*.7+.3))
else:
    cor=C(.92,.45,.32);pan=C(.50,.66,.74);side=(~ar_&~le_&(tt<.86))*ss(.050,.044,abs(I[...,15]))*ss(.05,.09,ax);u=mix(u,cor,side);seams=np.maximum(seams,(~ar_&~le_&(tt<.86))*line(abs(I[...,15])-.048,.0018)*ss(.05,.09,ax))
    sh=ar_*1.;u=mix(u,C(.095,.175,.245),ar_*ss(.08,.10,ta)*ss(1.0,.98,ta)*0);u=mix(u,cor,ar_*bandmask(ta,1.06,1.18,.004));seams=np.maximum(seams,ar_*(line(ta-1.06,.006)+line(ta-1.18,.006)+line(ta-.10,.005)))
    out=ss(.62,.72,n[...,0]*np.sign(px));u=mix(u,pan,le_*(tl<.95)*out*ss(.115,.125,tl));seams=np.maximum(seams,le_*out*line(tl-.12,.006));cal=ss(-.12,.02,-n[...,2]-.55+.9*ss(1.2,1.9,tl))*(tl>1.22);u=mix(u,cor,le_*cal)
# knees: rubber pads with a honeycomb, collar, cuffs
kp=le_*bandmask(tl,.84,1.17,.006)*ss(.10,.22,n[...,2]);hx1=np.maximum(np.maximum(abs(np.sin(px*420)),abs(np.sin((px*.5+py*.866)*420))),abs(np.sin((px*.5-py*.866)*420)));u=mix(u,C(.055,.060,.066)*(1.5-.75*ss(.80,.99,hx1))[...,None] if al else C(.060,.075,.090)*(1.5-.75*ss(.80,.99,hx1))[...,None],kp);seams=np.maximum(seams,le_*line(ss(.10,.22,n[...,2])*bandmask(tl,.84,1.17,.006)-.5,.12)*.7)
cd=-collar(np.stack([px,py,pz],-1)+Oh);seams=np.maximum(seams,(~ar_&~le_)*line(cd-.030,.0014)*(hd<.95));u=u*(1-.18*(~ar_&~le_)*(cd<.030))[...,None]
seams=np.maximum(seams,ar_*line(ta-(CA-.055),.0045));seams=np.maximum(seams,le_*line(tl-(CL-.045),.0035))
# folds where the suit bends
fo=ar_*gau(ta-1,.22)*np.sin(ta*95+8*wr)+le_*(1-kp)*gau(tl-1,.16)*np.sin(tl*85+8*wr)+le_*gau(tl-.02,.16)*np.sin(tl*62+9*wr)*.8+ar_*gau(ta-.0,.18)*np.sin(ta*60+9*wr)*.8+(~ar_&~le_)*gau(tt-.33,.16)*np.sin(tt*95+9*wr)*.6
u=u*(1+.12*(wr-.5)+.09*fo+.10*(fine-.5))[...,None]*(1-np.clip(cu*3,-.08,.35))[...,None];u=mix(u,u*.42,np.clip(seams,0,1)*.85)
if la: # the white lycra over the suit: soft folds, flat seams, a hem
    lw_=np.where(ar_,ta<SLV+.012,(py+Oh[1]>HEM-.003)&(collar(np.stack([px,py,pz],-1)+Oh)<.012));ly_=np.ones_like(c)*C(.86,.875,.885);f1=noise(30,41,3);f2=noise(70,42,2)
    fo2=ar_*(gau(ta-1,.30)*np.sin(ta*80+9*f1)+.6*np.sin(ta*46+10*f1))+(~ar_)*(gau(py+Oh[1]-(HY+.13),.10)*np.sin(py*120+9*f1)+.5*np.sin(px*60+12*f1+py*20)*.6)
    ly_=ly_*(1+.05*(f2-.5)+.045*fo2+.04*(fine-.5))[...,None];se=np.maximum(ar_*np.maximum(line(ta-.10,.006),line(ta-(SLV-.035),.004)),(~ar_)*np.maximum(line(py+Oh[1]-HEM-.016,.0011),line(cd0-.012,.0011)));se=np.maximum(se,ar_*(n[...,1]<-.2)*line(n[...,2],.02)*.6)
    ly_=mix(ly_,ly_*.70,np.clip(se,0,1));mk_=C(.12,.17,.30);d_=np.hypot(px-.062,py+.245);ly_=mix(ly_,mk_,(~ar_)*(n[...,2]>.2)*np.maximum(gau(d_-.017,.0016),ss(.0006,-.0006,abs(py+.245+.004*np.sin((px-.062)*380))-.0016)*(d_<.017))*.9)
    u=np.where(lw_[...,None],ly_,u)
edge=np.where(ar_,(CA-ta)*.13,np.where(le_,(CL-tl)*.45,cd));u=u*(1-.45*ss(.0035,.0,edge)*(edge>0))[...,None]
if mu: # shirt and boardshorts, painted where they cover the body
    Y_=py+Oh[1];tor_=~ar_&(hd<.95);shi=np.where(ar_,ta<SLV+.02,(~le_|(Y_>HEM-.004))&(Y_>HEM-.004)&(cd0>.012));sho_=~ar_&~shi&(Y_<HY+.05)&np.where(le_,tl<LEG+.02,True);f1=noise(24,41,3);f2=noise(60,42,2);wv=.5+.5*np.sin(px*5200)*np.sin(py*5200)
    s1=np.ones_like(c)*C(.79,.60,.24)*(1+.14*(f1-.5)+.07*(f2-.5)+.05*(wv-.5))[...,None];se=np.where(ar_,np.maximum(line(ta-(SLV-.07),.007),line(ta-.10,.008)),np.maximum(line(Y_-HEM-.020,.0012),line(cd0-.030,.0014)));s1=mix(s1,s1*.68,np.clip(se,0,1))
    s1=mix(s1,C(.70,.50,.18),(~ar_)*(cd0<.030)*.6)
    q1=px-.0;q2=py+.285;d_=np.hypot(q1,q2);pr_=(~ar_)*(n[...,2]>.15)*(np.maximum(ss(.046,.0445,d_)*(q2>.004*np.sin(q1*160)),ss(.046,.0445,d_)*(q2<=.004*np.sin(q1*160))*(np.sin((q2-.004*np.sin(q1*160))*620)>-.1)));s1=mix(s1,C(.16,.21,.19),pr_*(.80+.25*(f2-.5)))
    s2=np.ones_like(c)*C(.115,.160,.145)*(1+.18*(f1-.5)+.10*(f2-.5)+.05*(wv-.5))[...,None];out=ss(.30,.42,n[...,0]*np.sign(px))
    s2=mix(s2,C(.80,.70,.46),le_*np.maximum(bandmask(tl,.47,.53,.004),bandmask(tl,.56,.58,.004)));s2=mix(s2,C(.62,.27,.15),le_*bandmask(tl,.60,.655,.004));s2=mix(s2,s2*.55,np.clip(le_*np.maximum(line(tl-(LEG-.045),.004),line(n[...,0]*np.sign(px)-.97,.01)*0),0,1))
    hem_=np.where(ar_,gau(np.maximum(ta-SLV,0),.09)*(ta>SLV),np.where(le_,gau(np.maximum(tl-LEG,0),.07)*(tl>LEG),gau(np.maximum(-cd0+.016,0),.010)*(cd0<.016)*(hd<.99)));c=c*(1-.32*hem_)[...,None]
    c=np.where(shi[...,None],s1,np.where(sho_[...,None],s2,c))
else:
    c=c*(1-.30*(gau(np.minimum(edge,0),.006))*(edge<=0)*(ar_|le_|(cd>-.03)))[...,None]
    c=np.where(st_[...,None],u,c)
# eye patch
y,x=np.mgrid[0:TS,0:TS];q=np.hypot(((x+.5)/TS-.865)/.058,((1-(y+.5)/TS)-.915)/.058)*.0135;em=q<.0145;a_=np.arctan2(y-(1-.915)*TS,x-.865*TS);ir=.0056;ic=pk(C(.115,.070,.045),C(.32,.45,.54),C(.20,.145,.090)) if al else C(.30,.42,.40);rays=.75+.35*np.sin(a_*37)*np.sin(a_*23+1)+.25*gau(q-.0034,.0012)
eC=mix(np.ones_like(c)*C(.86,.83,.80),C(.72,.52,.47),ss(.0085,.0125,q)*.6);iris=mix(ic*np.clip(rays,.4,1.4)[...,None],C(.03,.02,.02),ss(.0042,.0058,q)*.8);eC=mix(eC,iris,ss(ir+.0003,ir-.0003,q));eC=mix(eC,C(.012,.010,.010),ss(.0026,.0022,q));up=((1-(y+.5)/TS)-.915)/.058*.0135;eC=eC*(1-.50*ss(.000,.0065,up))[...,None]
c=np.where((((x/TS-.865)**2+((1-y/TS)-.915)**2)<.066**2)[...,None],eC,c)
im=Image.fromarray((np.clip(c,0,1)*255).astype('uint8'));im.save(f'tex_{who}.png');bio=io.BytesIO();im.save(bio,'WEBP',quality=80,method=6);print('webp',len(bio.getvalue())//1024,'KB')
# upper lashes: thin dark ribbons along the lid edge
# ---- pack
Q=lambda a,k:np.clip(np.round(np.asarray(a)*k),-32767,32767).astype('<i2')
gi=[];off=[0];iv=[];iw=[];ig=[];ic_=[];isf=[]
for i in range(nU):
    for g in np.nonzero(WW[i])[0]: iv.append(i);ig.append(g);iw.append(WW[i,g]);q=crd[g][i];ic_.append([q[0]/3*1.0 if g<5 else q[0]*1.0,q[1],q[2]]);h=SF[g-6][i] if g in(6,7) and i<nb else q;isf.append([h[0]/3 if g<5 else h[0],h[1],h[2]])
iv=np.array(iv);ig=np.array(ig);iw=np.array(iw);ic_=np.array(ic_);isf=np.array(isf);od=np.lexsort((iv,ig));iv,ig,iw,ic_,isf=[a[od] for a in(iv,ig,iw,ic_,isf)];hs=ig>=6;hs&=ig<=7
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
mo={}
for k_,dV in MOR.items():
    d=np.zeros((nU,3));d[:len(ids)]=dV[ids]
    if k_!='blink':
        jw=dV; a0=len(ids)+LT[0];a1=len(ids)+LT[1];d[a0:a1]=dV[np.unique(tris([[a for a,_ in q] for q in G['helper-lower-teeth']]))]
        a0=len(ids)+UT[0];a1=len(ids)+UT[1];d[a0:a1]=dV[np.unique(tris([[a for a,_ in q] for q in G['helper-upper-teeth']]))]
    i=np.nonzero(np.linalg.norm(d,axis=1)>1.5e-4)[0];mo[k_]={'i':b64(i.astype('<u2')),'d':b64(Q(d[i],2e5))}
# rest relation of the chain ends to body and hand (for the twist)
Mt=np.array([xhat,Yt,tg]);rel={}
for c_,ch in chain.items():
    _,X,Y,Z=limb_at(*ch,[0.,2.]);e=6+(c_-1) if c_<3 else 8+(c_-3);rel[c_]=dict(x0=(Mt@X[0]).round(5).tolist(),z0=(Mt@Z[0]).round(5).tolist(),x1=(Fr[e][0]@X[1]).round(5).tolist())
top=(PU[:,1].max()-sole);meta=dict(fem=int(not al),n=nU,nr=nR,nt=len(Tm),g=[int((ig==g).sum()) for g in range(10)],hip=hx.round(5).tolist(),sho=sx.round(5).tolist(),rel=rel,L=[float(np.linalg.norm(d0)),float(np.linalg.norm(elb[0]-sho[0])),float(np.linalg.norm(wri[0]-elb[0]))],headTop=float((B[used,1].max()-Oh[1])),eyes=[float(eye[0]),.0205,float(eye[2]-Oh[2])])
print(meta)
js=f"/* {who}: body, hair and painted skin. Made by tools outside the game from the MakeHuman base mesh (public domain, CC0) */\nAVD.{who}="+json.dumps({**meta,'vi':b64(iv.astype('<u2')),'w':b64(np.round(iw*65535).astype('<u2')),'c':b64(Q(ic_,40000)),'s':b64(Q(isf[hs],40000)),'rv':b64(ur[:,0].astype('<u2')),'col':b64(np.c_[np.round(np.where((col:=np.where(col[:,3:]>1.5,col,np.clip(col,0,1)))[:,3:]>1.5,col*[100,65535,65535,0],col*[65535,65535,65535,65535])),].astype('<u2')),'ty':b64((col[:,3]>1.5).astype('u1')),'t':b64(Tm.astype('<u2')),'ri':b64(inv.astype('<u2')),'mo':mo,'tex':'data:image/webp;base64,'+base64.b64encode(bio.getvalue()).decode()},separators=(',',':'))+";\n"
open(f'av_{who}.js','w').write(js);print(len(js)//1024,'KB js');np.savez(f'dbg_{who}.npz',PU=PU,Tm=Tm,inv=inv,col=col,Oh=Oh,ur=ur)
# preview, straight from the rest pose
tx=np.asarray(im)/255.;vc=col[:,:3].copy();m=col[:,3]>1.5
def prev(c0,h,yaw,size):
    s_,cc=np.sin(yaw),np.cos(yaw);P=PU[ur[:,0]]-c0;Nq=vnorm(PU,Tm)[ur[:,0]];x=P[:,0]*cc-P[:,2]*s_;z=P[:,0]*s_+P[:,2]*cc;kk=size[1]/h;I,ms=raster(np.stack([size[0]/2+x*kk,size[1]/2-P[:,1]*kk,z],1),inv,size,np.c_[Nq[:,0]*cc-Nq[:,2]*s_,Nq[:,1],Nq[:,0]*s_+Nq[:,2]*cc,np.where(m[:,None],np.c_[col[:,1:3],col[:,2]*0-1],vc)][inv]);L=nz(np.array([.4,.6,.7]));nn=nz(I[...,:3]);l=.35+.75*np.clip(abs(nn@L) if 0 else nn@L,0,1);t=I[...,5]<-.5;a=I[...,3:6].copy();yy=np.clip(((1-I[...,4])*TS).astype(int),0,TS-1);xx=np.clip((I[...,3]*TS).astype(int),0,TS-1);a[t]=tx[yy,xx][t];o=a*l[...,None];o[~ms]=(.45,.55,.62);return (np.clip(o,0,1)*255).astype('uint8')
hc=Oh+[0,-.005,0];yc=(PU[:,1].max()+sole)/2;Image.fromarray(np.vstack([np.hstack([prev(hc,.33,a,(560,640)) for a in(0,.75,1.5708)]),np.hstack([prev(np.array([0,yc,0]),1.95,a,(560,760)) for a in(0,1.5708,3.1416)])])).save(f'pv_{who}.png')
