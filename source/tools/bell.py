# Packs the brass bell into assets/bell.js.  python -I bell.py <church_bell1.blend> <assets/bell.js>
# "High-poly church bell" by Lamoot, CC0, from opengameart.org. An old Blender file, read here directly so Blender is not needed.
import sys,site,struct,json,base64
sys.path.append(site.getusersitepackages())
import numpy as np
D=open(sys.argv[1],'rb').read();P=8 if D[7:8]==b'-' else 4;blocks=[];at=12;ptr='<Q' if P==8 else '<I'
while at<len(D):
    code=D[at:at+4].rstrip(b'\0').decode();size,=struct.unpack_from('<i',D,at+4);old,=struct.unpack_from(ptr,D,at+8);sdna,n=struct.unpack_from('<ii',D,at+8+P);blocks.append((code,old,sdna,n,at+16+P,size));at+=16+P+size
    if code=='ENDB':break
s=next(b for b in blocks if b[0]=='DNA1');q=s[4]+4
def strings():
    global q
    q+=4;n,=struct.unpack_from('<i',D,q);q+=4;out=[]
    for _ in range(n):
        e=D.index(b'\0',q);out.append(D[q:e].decode());q=e+1
    q=(q-s[4]+3)//4*4+s[4];return out
names=strings();types=strings();q+=4;lens=struct.unpack_from(f'<{len(types)}h',D,q);q+=2*len(types);q=(q-s[4]+3)//4*4+s[4];q+=4;n,=struct.unpack_from('<i',D,q);q+=4;S=[]
for _ in range(n):
    t,k=struct.unpack_from('<hh',D,q);q+=4;F={};o=0
    for _ in range(k):
        a,b=struct.unpack_from('<hh',D,q);q+=4;nm=names[b];c=1
        for part in nm.split('[')[1:]:c*=int(part[:-1])
        F[nm.split('[')[0]]=(o,types[a],c);o+=(P if nm[0] in '*(' else lens[a])*c
    S.append((types[t],F,lens[t]))
by={b[1]:b for b in blocks}
def get(b,f,i=0):
    _,F,L=S[b[2]];o,t,c=F[f];fmt={'int':'i','float':'f','short':'h','char':'b'}.get(t);fmt=ptr[1] if f[0]=='*' else fmt;v=struct.unpack_from('<'+fmt*c,D,b[4]+i*L+o);return v[0] if c==1 else v
def smooth(V,F): # one round of Catmull-Clark, which is how the bell was drawn in Blender
    n=len(V);C=np.array([V[f].mean(0) for f in F]);E={}
    for i,f in enumerate(F):
        for a,b in zip(f,f[1:]+f[:1]):E.setdefault((min(a,b),max(a,b)),[]).append(i)
    K=list(E);at={k:n+i for i,k in enumerate(K)};M=np.array([(V[a]+V[b])/2 for a,b in K]);W=np.array([(V[a]+V[b]+C[E[a,b]].sum(0))/4 if len(E[a,b])==2 else (V[a]+V[b])/2 for a,b in K])
    q=np.zeros((n,3));qn=np.zeros(n);r=np.zeros((n,3));rn=np.zeros(n);rim={}
    for i,f in enumerate(F):
        for a in f:q[a]+=C[i];qn[a]+=1
    for j,(a,b) in enumerate(K):
        for v in (a,b):r[v]+=M[j];rn[v]+=1
        if len(E[a,b])!=2:
            for v in (a,b):rim.setdefault(v,[]).append(M[j])
    qn=np.maximum(qn,1);rn=np.maximum(rn,1);k=rn[:,None];N=(q/qn[:,None]+2*r/k+(k-3)*V)/k
    for v,L in rim.items():N[v]=V[v]*.5+sum(L)/len(L)*.5
    base=n+len(K);out=[]
    for i,f in enumerate(F):
        for j,a in enumerate(f):b,z=f[(j+1)%len(f)],f[j-1];out.append([a,at[min(a,b),max(a,b)],base+i,at[min(a,z),max(a,z)]])
    return np.concatenate([N,W,C]),out
parts={'bell':[],'clapper':[]}
for b in blocks:
    if b[0]!='OB' or S[b[2]][0]!='Object' or get(b,'type')!=1:continue
    me=by[get(b,'*data')];mv=by[get(me,'*mvert')];mf=by[get(me,'*mface')];o,_,c=S[b[2]][1]['id'];tail=D[b[4]:b[4]+200];name=tail[tail.index(b'OB'):].split(b'\0')[0].decode()
    V=np.array([get(mv,'co',i) for i in range(mv[3])]);F=[]
    for i in range(mf[3]):
        f=[get(mf,k,i) for k in ('v1','v2','v3','v4')];F.append(f if f[3] else f[:3])
    if name=='OBCube.001':n=len(V);V=np.concatenate([V,V*[-1,1,1]]);F+=[[v+n for v in f[::-1]] for f in F]
    X=np.array(get(b,'obmat')).reshape(4,4);V=V@X[:3,:3]+X[3,:3];V,F=smooth(V,F)
    parts['clapper' if name=='OBCircle.001' else 'bell'].append((V,F))
top=max(V[:,2].max() for V,_ in parts['bell']);k=.27/top;raw=b'';mesh={'bell':{}}
for name,L in parts.items():
    P3=[];I=[];n=0
    for V,F in L:
        P3.append(np.stack([V[:,0],V[:,2]-top,-V[:,1]],1)*k)
        for f in F:I+=[f[0]+n,f[1]+n,f[2]+n,f[0]+n,f[2]+n,f[3]+n]
        n+=len(V)
    A=np.concatenate(P3);I=np.array(I).reshape(-1,3);g=np.cross(A[I[:,1]]-A[I[:,0]],A[I[:,2]]-A[I[:,0]]);N=np.zeros_like(A)
    for j in range(3):np.add.at(N,I[:,j],g)
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None];assert n<65536
    out=A.astype('<f4').tobytes()+np.zeros((n,2),'<f4').tobytes()+(N*32767).astype('<i2').tobytes()+I.astype('<u2').tobytes();out+=b'\0'*(-len(out)%4);mesh['bell'][name]=[len(raw),n,I.size];raw+=out;print(name,n,'points',len(I),'triangles',A.min(0).round(3),A.max(0).round(3))
h=json.dumps({'mesh':mesh,'size':{},'tex':{}},separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open(sys.argv[2],'w',newline='').write('__asset("bell","'+base64.b64encode(struct.pack('<I',len(h))+h+raw).decode()+'")')
