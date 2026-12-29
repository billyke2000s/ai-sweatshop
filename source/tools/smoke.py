# Packs 16 of Kenney's smoke pictures (CC0) into assets/smoke.js.  python -I smoke.py <folder of white puffs> <assets/smoke.js>
# One picture, 4 by 4. Red is how thick the smoke is. Green and blue are which way its surface faces, so the game can light it.
import sys,site,glob,io,json,struct,base64
sys.path.append(site.getusersitepackages())
import numpy as np
from PIL import Image,ImageFilter
F=sorted(glob.glob(sys.argv[1]+'/*.png'))[:16];S=256;A=np.zeros((S*4,S*4,3),np.uint8)
yy,xx=np.mgrid[0:S,0:S];edge=np.clip((1-np.hypot(xx-S/2+.5,yy-S/2+.5)/(S/2))*5,0,1)
for n,f in enumerate(F):
    q=Image.open(f).convert('RGBA');k=(S-20)/max(q.size);q=q.resize((round(q.width*k),round(q.height*k)),Image.LANCZOS);c=Image.new('RGBA',(S,S));c.paste(q,((S-q.width)//2,(S-q.height)//2))
    p=np.asarray(c).astype(float)/255;d=p[...,3]*(.35+.65*p[...,:3].mean(2));d=np.asarray(Image.fromarray((d*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(float)/255*edge
    h=sum(np.asarray(Image.fromarray((d*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float)/255*w for r,w in ((26,1.0),(9,.45),(4,.16)))
    gy,gx=np.gradient(h);nx,ny=-gx*58,gy*58;l=np.sqrt(nx*nx+ny*ny+1);y,x=n//4*S,n%4*S
    A[y:y+S,x:x+S,0]=np.clip(d*255,0,255);A[y:y+S,x:x+S,1]=np.clip((nx/l*.5+.5)*255,0,255);A[y:y+S,x:x+S,2]=np.clip((ny/l*.5+.5)*255,0,255)
b=io.BytesIO();Image.fromarray(A).save(b,'JPEG',quality=88,subsampling=0);j=b.getvalue();print(len(F),'pictures',len(j)//1024,'KB')
h=json.dumps({'mesh':{},'size':{},'tex':{'smoke_n':[0,len(j)]}},separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open(sys.argv[2],'w',newline='').write('__asset("smoke","'+base64.b64encode(struct.pack('<I',len(h))+h+j).decode()+'")')
