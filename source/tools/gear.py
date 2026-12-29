# the owner's rubber chicken (by Vyacheslav), a lock pick and tension wrench (by Diccbudd), and the view from the nice office's hallway (Poly Haven docklands_01, CC0)
# python3 gear.py <folder with the Sketchfab .glb files> <docklands_01 .hdr>
import sys,os
SK,HDR=sys.argv[-2:];src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'outside.py')).read()
sys.argv=[sys.argv[0],SK,'x','x'];exec(src[:src.index('# ---- cars, by')])
open_(SK+'/funny_rubber_chicken.glb');obs=meshes();lo,hi=box(obs);H=hi.z-lo.z;K=.7/H;cx=(lo.x+hi.x)/2
P=[o.matrix_world@v.co for o in obs for v in o.data.vertices if (o.matrix_world@v.co).z<lo.z+H*.12];cx=(min(p.x for p in P)+max(p.x for p in P))/2;cy=sum(p.y for p in P)/len(P);mat=obs[0].data.materials[0].name;pic=linked(mat,'Base Color')
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    w=o.matrix_world.copy();o.parent=None;o.matrix_world=w;o.select_set(True)
bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.data.transform(X.Scale(K,4)@X.Translation((-cx,-cy,-lo.z))@o.matrix_world);o.matrix_world=X.Identity(4)
bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.00002)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
leg=[abs(v.co.x) for v in bm.verts if .11<v.co.z<.15];mid=(min(leg)+max(leg))/2;print('leg centre',mid,'half width',(max(leg)-min(leg))/2)
for v in bm.verts: # both legs fit in one fist
    k=1-ss(.15,.235,v.co.z);s=1 if v.co.x>0 else -1;v.co.x-=s*(mid-.0125)*k
bm.to_mesh(o.data);bm.free();o.data.update();[setattr(p,'use_smooth',True) for p in o.data.polygons]
n=sum(len(p.vertices)-2 for p in o.data.polygons);dec(o,9500/n);keep('chicken',[o],X.Translation((0,0,-.2)),lambda m,o:'chick');tex('chick',pic,1024,86)
open_(SK+'/lockpicking_set.glb')
def grp(n):return [o for o in meshes() if o.parent and o.parent.name.startswith(n)]
S=.055;p=grp('ShortHook');lo,hi=box([o for o in p if 'handle' in o.data.materials[0].name]);t=grp('TorsionWrench');a,b=box(t)
nm=lambda m,o:'picks' if 'handle' in m else 'steel';keep('pick',p,X.Scale(S,4)@X.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-(lo.z+hi.z)/2)),nm);keep('wrench',t,X.Scale(S,4)@X.Translation((-(a.x+b.x)/2,-(a.y+b.y)/2,-(a.z+b.z)/2)),nm)
tex('picks',image(bpy.data.images[0].name),256,84)
a=cv2.imread(HDR,-1);h0,w0=a.shape[:2];w,h=3072,2048 # half the horizon and 120 degrees up and down, to go on the inside of a big half ball behind the window
x,y=np.meshgrid(((np.arange(w)+.5)/w-.5)*np.pi,(.5-(np.arange(h)+.5)/h)*np.radians(120));u=((x+np.radians(-172))/(2*np.pi)+.5)%1*w0;v=(.5-y/np.pi)*h0
b=cv2.remap(a,u.astype('float32'),v.astype('float32'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
b=b*(.46/np.median(b));b=b/(1+b/2.8);g=b.mean(2,keepdims=True);b=(np.clip(g+(b-g)*1.25,0,1)**(1/2.2)*255).astype('uint8');im=Image.fromarray(b[:,:,::-1]);im.resize((1200,800)).save('/tmp/viewpic.jpg');tex('view',im,(w,h),80)
h=json.dumps(out,separators=(',',':')).encode();h+=b' '*(-len(h)%4);data=struct.pack('<I',len(h))+h+b''.join(blob)
open('/tmp/ot/gear.js','w').write('__asset("gear","'+base64.b64encode(data).decode()+'")');print('pack',len(data)//1024,'KB',out['size'])
