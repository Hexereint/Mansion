# Which patch of light sees which, for one floor of the house: rays traced once here, so the game only adds up light.
# python gi.py geoDir outDir floor
import json,base64,gzip,sys,numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from scipy.spatial import cKDTree
geo,out,f=sys.argv[1],sys.argv[2],int(sys.argv[3]); rng=np.random.default_rng(4+f); LV=[0,3.4,6.5,9.6,12.7,15.8,18.9]; GN,GS,CAP=32,128,36000
J=json.load(open(f'{geo}/f{f}.json')); info=json.load(open('public/t/mats.json')); grid=np.fromfile(f'{geo}/grid','u2').reshape(6,780,780); buf=np.memmap(f'{geo}/f{f}.bin','u1','r')
flat={'!label':(.42,.33,.2),'!clock':(.5,.45,.34),'!note':(.5,.45,.34)}; Vs=[];As=[]; at=0
for p in J['parts']:
    n=p['n']; P=np.frombuffer(buf[at:at+n*36].tobytes(),'f4').reshape(-1,3,3); at+=n*36; C=np.frombuffer(buf[at:at+n*3].tobytes(),'u1').reshape(-1,3)/255.; at+=n*3
    a=np.array(p['k'],float); t=p['tex']
    if t and t[1:] in info: t=t[1:]
    if t: a=a*np.array(info[t]['av'] if t in info and 'av' in info[t] else flat.get(t,(.25,.21,.16)))
    c=np.tile(a,(n,1)); 
    if p['tint']: c=c*(1+(C**2-1)*p['tint'])
    Vs.append(P); As.append(np.clip(c,.004,.85))
V=np.concatenate(Vs).astype('f4'); A=np.concatenate(As); N=np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0]); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-20
sc=rs.EmbreeScene(); TriangleMesh(sc,V)
def cast(o,d,far=60.):
    H=[]; 
    for i in range(0,len(o),2000000):
        a=o[i:i+2000000].astype('f4'); b=d[i:i+2000000].astype('f4'); r=sc.run(a,b,dists=np.full(len(a),far,'f4'),output=1); H.append((r['primID'].astype('i8'),r['tfar'].astype('f8')))
    pid=np.concatenate([h[0] for h in H]); t=np.concatenate([h[1] for h in H]); h=pid>=0; n=N[np.where(h,pid,0)]; back=(n*d).sum(1)>0; return h,t,pid,np.where(back[:,None],-n,n),back
def space(P):
    fl=np.clip(np.searchsorted(np.array(LV[1:6])-.6,P[:,1],side='right'),0,5); i=np.clip(((P[:,0]+19.5)/.05).astype(int),0,779); j=np.clip(((P[:,2]+19.5)/.05).astype(int),0,779); return grid[fl,j,i]
i=np.arange(GS); y=1-(2*i+1)/GS; q=np.sqrt(1-y*y); a=i*2.399963229728653; FIB=np.stack([np.cos(a)*q,y,np.sin(a)*q],1) # must match src/gfx/bounce.js
R=J['rooms']; C0=[];own=[];ST=[]
for k,r in enumerate(R):
    x0,z0,x1,z1=r['r']; x0+=.12;z0+=.12;x1-=.12;z1-=.12; h=LV[r['f']+1]-LV[r['f']]-.3; s=.95 if r['hall'] else .85; nx=max(2,round((x1-x0-.5)/s)+1); nz=max(2,round((z1-z0-.5)/s)+1); ny=4
    m=min(.25,(x1-x0)/4); mz=min(.25,(z1-z0)/4); S=[(x1-x0-2*m)/(nx-1),(h-.5)/(ny-1),(z1-z0-2*mz)/(nz-1)]; O=[x0+m,LV[r['f']]+.2,z0+mz]; r['n']=[nx,ny,nz]; r['s']=[round(v,4) for v in S]; r['o']=[round(v,4) for v in O]
    g=np.stack(np.meshgrid(np.arange(ny),np.arange(nz),np.arange(nx),indexing='ij'),-1).reshape(-1,3); C0.append(np.array(O)+g[:,[2,0,1]]*np.array(S)); own.append(np.full(len(g),k)); ST.append(np.tile(S,(len(g),1)))
C0=np.concatenate(C0); own=np.concatenate(own); ST=np.concatenate(ST); ID=np.array([r['id'] for r in R]); F=np.array([r['f'] for r in R]); C=C0.copy()
def quality(c,o):
    e=np.repeat(c,32,0); d=np.tile(FIB[::4],(len(c),1)); h,t,p,n,b=cast(e,d); t=np.where(h,t,50).reshape(-1,32); b=(b&h).reshape(-1,32); fy=np.array(LV)[F[o]]; return b.mean(1)+(t<.07).mean(1)*.8+(~h).reshape(-1,32).mean(1)*.6+2.*(space(np.stack([c[:,0],fy+1.,c[:,2]],1))!=ID[o])
best=quality(C,own)
for k in range(14):
    bad=np.where(best>.14)[0]
    if not len(bad): break
    c=C0[bad]+rng.uniform(-1,1,(len(bad),3))*ST[bad]*min(.6,.2+.05*k); s=quality(c,own[bad]); m=s<best[bad]; C[bad[m]]=c[m]; best[bad[m]]=s[m]
ok=best<=.25; mp=np.zeros(len(C),'i8'); keep=[]; base=0
for k,r in enumerate(R):
    w=np.where(own==k)[0]; g=w[ok[w]]
    if not len(g): g=w[np.argsort(best[w])[:2]]
    _,nn=cKDTree(C[g]*[1,1.6,1]).query(C0[w]*[1,1.6,1]); used,inv=np.unique(g[nn],return_inverse=True); mp[w]=base+inv; keep.append(used); base+=len(used)
keep=np.concatenate(keep); C=C[keep]; assert base<65000
o=np.repeat(C,GS,0); d=np.tile(FIB,(len(C),1)); h,t,pid,n,_=cast(o,d); X=o+d*t[:,None]; Hx,Hn,Ha=X[h],n[h],A[pid[h]]
# more places to look from, so patches cover what the probes miss: rays from each hit into the room
sel=rng.choice(len(Hx),min(len(Hx),600000),replace=False); d2=rng.normal(size=(len(sel),3)); d2/=np.linalg.norm(d2,axis=1,keepdims=True); d2+=Hn[sel]*1.01; d2/=np.linalg.norm(d2,axis=1,keepdims=True); h2,t2,p2,n2,_=cast(Hx[sel]+Hn[sel]*.01,d2); X2=Hx[sel]+Hn[sel]*.01+d2*t2[:,None]; Ax=np.concatenate([Hx,X2[h2]]); An=np.concatenate([Hn,n2[h2]]); Aa=np.concatenate([Ha,A[p2[h2]]]); As_=space(Ax+An*.10)
S=.5
while 1:
    ax=np.abs(An).argmax(1); sg=An[np.arange(len(An)),ax]>0; key=np.floor((Ax+An*.02+np.array([40.,0,40.]))/S).astype('i8'); kk=(((key[:,0]*400+key[:,2])*60+key[:,1])*6+ax*2+sg)*600+As_; u,inv,c=np.unique(kk,return_inverse=True,return_counts=True); m=int((c>=3).sum())
    if m<=CAP: break
    S*=1.05
kp=np.where(c>=3)[0]; order=np.argsort(inv+rng.random(len(inv))*.9); st=np.searchsorted(inv[order],np.arange(len(u))); nr=np.stack([np.bincount(inv,An[:,j],len(u))[kp] for j in range(3)],1); nr/=np.linalg.norm(nr,axis=1,keepdims=True); al=np.stack([(np.bincount(inv,Aa[:,j],len(u))/c)[kp] for j in range(3)],1)
pts=np.stack([(Ax+An*.01)[order[st[kp]+(c[kp]*(s+.5)/2).astype(int)]] for s in range(2)]); cen=np.stack([(np.bincount(inv,Ax[:,j],len(u))/c)[kp] for j in range(3)],1); sp=As_[order[st[kp]]]
tree=cKDTree(np.concatenate([cen,nr*.45],1)); ids=lambda X,n: tree.query(np.concatenate([X,n*.45],1),workers=4)[1]; M=len(kp)
pr=np.full(len(o),65535,'u2'); pr[h]=ids(Hx,Hn); o=[];d=[]
for s in range(2):
    m=GN//2; P=np.repeat(pts[s],m,0); nn=np.repeat(nr,m,0); jj=np.tile(np.arange(m),M); r1=(jj+rng.random(len(jj)))/m; r2=(jj*.6180339+np.repeat(rng.random(M),m))%1; z=np.sqrt(1-r1); w=np.where(np.abs(nn[:,1:2])<.9,[[0,1,0]],[[1,0,0]]); tx=np.cross(w,nn); tx/=np.linalg.norm(tx,axis=1,keepdims=True); ty=np.cross(nn,tx); o.append(P.reshape(M,m,3)); d.append((tx*(np.sqrt(r1)*np.cos(r2*6.2832))[:,None]+ty*(np.sqrt(r1)*np.sin(r2*6.2832))[:,None]+nn*z[:,None]).reshape(M,m,3))
o=np.concatenate(o,1).reshape(-1,3); d=np.concatenate(d,1).reshape(-1,3); h,t,pid,n,_=cast(o+d*.004,d); X=o+d*t[:,None]; q=np.full(len(o),65535,'u2'); q[h]=ids(X[h],n[h])
loc={r['id']:k for k,r in enumerate(R)}; spi=np.array([loc.get(int(v),255) for v in sp],'u1'); b=lambda a:base64.b64encode(gzip.compress(a.tobytes(),9)).decode(); scale=1500
from pack import save
save(dict(n=M,scale=scale,rooms=[dict(id=r['id'],n=r['n'],s=r['s'],o=r['o']) for r in R],pts=b(np.round(pts.reshape(-1,3)*scale).clip(-32767,32767).astype('i2')),nrm=b(np.round(nr*127).astype('i1')),alb=b(np.round(np.sqrt(al)*255).astype('u1')),sp=b(spi),patchRays=b(q),probeRays=b(pr),map=b(mp.astype('u2'))),f'{out}/f{f}.bin')
print('floor',f,'patches',M,'size',round(S,2),'probes',len(C),'of',len(C0),'poor',int((best[keep]>.25).sum()),'albedo',al.mean(0).round(3),'missed',round((pr==65535).mean(),3),round((q==65535).mean(),3),'strays',int((spi==255).sum()))
