import numpy as np, json, os
D='/home/claude/w/mh/src0/makehuman/data/'
def load():
    V=[];VT=[];F=[];g=''
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f': F.append((g,[tuple(int(x)-1 for x in q.split('/')[:2]) for q in p[1:]]))
    return np.array(V),np.array(VT),F
def target(n,N=19158):
    d=np.zeros((N,3))
    for l in open(D+'targets/'+n+'.target'):
        if l[0]=='#' or not l.strip(): continue
        p=l.split();d[int(p[0])]=[float(x) for x in p[1:4]]
    return d
def morph(V,T):
    V=V.copy()
    for n,k in T.items():
        for m in ([n.replace('*',s) for s in 'lr'] if '*' in n else [n]): V+=k*target(m)
    return V
def groups(F):
    G={}
    for g,f in F: G.setdefault(g,[]).append(f)
    return G
def joint(V,G,n): return V[sorted({a for f in G['joint-'+n] for a,_ in f})].mean(0)
def raster(P,T,size,attr,bg=0.0,cull=False):
    """P (n,3) screen x,y,depth(bigger=nearer), T tris, attr (T,3,k) per corner -> image k channels, mask"""
    W,H=size;Z=np.full((H,W),-1e9);k=attr.shape[2];I=np.full((H,W,k),bg,float)
    A=P[T]
    for t in range(len(T)):
        a,b,c=A[t];x0=max(int(np.floor(min(a[0],b[0],c[0]))),0);x1=min(int(np.ceil(max(a[0],b[0],c[0])))+1,W);y0=max(int(np.floor(min(a[1],b[1],c[1]))),0);y1=min(int(np.ceil(max(a[1],b[1],c[1])))+1,H)
        if x0>=x1 or y0>=y1: continue
        d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-12: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
        u=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d;v=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d;w=1-u-v
        m=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6)
        if not m.any(): continue
        z=w*a[2]+u*b[2]+v*c[2];s=Z[y0:y1,x0:x1];m&=z>s
        s[m]=z[m];q=w[...,None]*attr[t,0]+u[...,None]*attr[t,1]+v[...,None]*attr[t,2];I[y0:y1,x0:x1][m]=q[m]
    return I,Z>-1e8
def tris(fs): return np.array([[f[0],f[i],f[i+1]] for f in fs for i in range(1,len(f)-1)])
def vnorm(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);N=np.zeros_like(V)
    for k in range(3): np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
def view(V,T,c,h,yaw,size=(400,600),col=None):
    s,cc=np.sin(yaw),np.cos(yaw);Q=V-c;x=Q[:,0]*cc-Q[:,2]*s;z=Q[:,0]*s+Q[:,2]*cc;k=size[1]/h
    P=np.stack([size[0]/2+x*k,size[1]/2-Q[:,1]*k,z],1);N=vnorm(V,T);n=np.stack([N[:,0]*cc-N[:,2]*s,N[:,1],N[:,0]*s+N[:,2]*cc],1)
    C=np.tile([.8,.6,.5],(len(V),1)) if col is None else col
    I,m=raster(P,T,size,np.concatenate([n[T],C[T]],2));L=np.array([.45,.55,.7]);l=np.clip(I[...,:3]@L,0,1)*.75+.25
    o=I[...,3:6]*l[...,None];o[~m]=.35;return (np.clip(o,0,1)*255).astype('uint8')
