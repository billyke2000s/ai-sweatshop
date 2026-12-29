# Shrinks the free models for the car park and the street and packs them into one file: assets/outside.js
# python3 outside.py <folder with the Sketchfab .glb files> <folder of Poly Haven 1K gltf models> <folder of Poly Haven textures and skies>
import bpy,bmesh,sys,json,os,struct,base64,math,re,io
from mathutils import Vector as V,Matrix as X
from PIL import Image
SK,PH,TX=sys.argv[-3:]
out={'mesh':{},'tex':{},'size':{}};blob=[];at=0
def add(d):
    global at
    o=at;d+=b'\0'*(-len(d)%4);blob.append(d);at+=len(d);return o
def tex(name,im,size,q=82,mode='RGB'):
    im=im.convert(mode).resize((size,size) if isinstance(size,int) else size,Image.LANCZOS);f=io.BytesIO();im.save(f,'JPEG',quality=q,optimize=False);d=f.getvalue();out['tex'][name]=[add(d),len(d)];print('  tex',name,im.size,len(d)//1024,'KB')
import colorsys,numpy as np,cv2
def paint(im,hue=None,sat=1,val=1): # ordinary car colours instead of toy ones
    a=cv2.cvtColor(np.array(im.convert('RGB')),cv2.COLOR_RGB2HSV).astype('float32');m=a[...,1]>60
    if hue is not None:a[...,0][m]=hue/2
    a[...,1][m]*=sat;a[...,2][m]*=val;return Image.fromarray(cv2.cvtColor(np.clip(a,0,255).astype('uint8'),cv2.COLOR_HSV2RGB))
def pale(im,mean): # takes the colour out of the plaster, so each building can have its own
    a=np.array(im.convert('RGB')).astype('float32');g=a.mean(2,keepdims=True);w=np.clip((a[...,:1]-a[...,2:])/45,0,1);t=g*(mean*255/max(1,(g*w).sum()/w.sum()));return Image.fromarray(np.clip(a*(1-w)*1.25+t*w,0,255).astype('uint8'))
def gain(im,k):return Image.fromarray(np.clip(np.array(im.convert('RGB')).astype('float32')*k,0,255).astype('uint8'))
def blank(im): # takes the lettering off
    a=np.array(im.convert('RGB'));g=a.mean(2);m=((g-cv2.medianBlur(g.astype('uint8'),61)>26)*255).astype('uint8');return Image.fromarray(cv2.inpaint(a,cv2.dilate(m,np.ones((5,5),'uint8')),5,cv2.INPAINT_TELEA))
COAT={'hatch':(None,.06,.9),'sedan':(215,.12,1.25),'compact':(218,.72,.5),'van':(None,.85,1.1)}
YUP=X(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
def open_(p):bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=p)
def dec(o,ratio=None,planar=None):
    if planar:m=o.modifiers.new('p','DECIMATE');m.decimate_type='DISSOLVE';m.angle_limit=math.radians(planar);m.delimit={'UV','MATERIAL'}
    if ratio and ratio<1:m=o.modifiers.new('d','DECIMATE');m.ratio=ratio
def keep(name,obs,T3,names): # obs merged by material; names: function material name -> short name
    by={};bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
    for o in obs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg);W=YUP@T3@o.matrix_world;N=W.to_3x3().inverted().transposed();flip=W.to_3x3().determinant()<0
        me.calc_loop_triangles();ns=[c.vector.copy() for c in me.corner_normals];uv=me.uv_layers.active
        for t in me.loop_triangles:
            m=names(me.materials[t.material_index].name if me.materials else 'x',o.name)
            if not m:continue
            L=[(tuple(W@me.vertices[me.loops[l].vertex_index].co),tuple((N@ns[l]).normalized()),(uv.data[l].uv[0],uv.data[l].uv[1]) if uv else (0,0)) for l in t.loops]
            by.setdefault(m,[]).append(L[::-1] if flip else L)
    lo=[1e9]*3;hi=[-1e9]*3;n=0
    for m,tr in by.items():
        ix={};vs=[];idx=[]
        for t in tr:
            for p,no,u in t:
                k=(*[round(x,4) for x in p],*[round(x,2) for x in no],*[round(x,4) for x in u])
                if k not in ix:ix[k]=len(vs);vs.append((p,no,u));lo=[min(a,b) for a,b in zip(lo,p)];hi=[max(a,b) for a,b in zip(hi,p)]
                idx.append(ix[k])
        assert len(vs)<65536;n+=len(tr)
        d=struct.pack(f'<{len(vs)*3}f',*[x for v in vs for x in v[0]])+struct.pack(f'<{len(vs)*2}f',*[x for v in vs for x in v[2]])+struct.pack(f'<{len(vs)*3}h',*[int(max(-1,min(1,x))*32767) for v in vs for x in v[1]])+struct.pack(f'<{len(idx)}H',*idx)
        out['mesh'].setdefault(name,{})[m]=[add(d),len(vs),len(idx)]
    out['size'][name]=[[round(x,3) for x in lo],[round(x,3) for x in hi]];print(name,n,'tris',{m:len(t) for m,t in by.items()},[round(b-a,2) for a,b in zip(lo,hi)])
def box(obs):
    P=[o.matrix_world@V(c) for o in obs for c in o.bound_box];return V([min(p[i] for p in P) for i in range(3)]),V([max(p[i] for p in P) for i in range(3)])
def meshes(pre=None):return [o for o in bpy.data.objects if o.type=='MESH' and (pre is None or any(o.name==p or o.name.startswith(p) for p in pre))]
def image(name):
    im=next(i for i in bpy.data.images if i.name.startswith(name));w,h=im.size;import numpy as np;a=np.empty(w*h*4,dtype=np.float32);im.pixels.foreach_get(a);return Image.fromarray((np.clip(a.reshape(h,w,4)[::-1],0,1)*255+.5).astype('uint8'),'RGBA')
def linked(mat,sock): # the picture behind a material input
    n=next(n for n in bpy.data.materials[mat].node_tree.nodes if n.type=='BSDF_PRINCIPLED');s=n.inputs[sock]
    while s.is_linked:
        n=s.links[0].from_node
        if n.type=='TEX_IMAGE':return image(n.image.name)
        s=next((i for i in n.inputs if i.is_linked),None)
        if s is None:return None
    return None
# ---- cars, by Comrade1280
open_(SK+'/generic_passenger_car_pack.glb')
opt=None;wheels={}
for car,k in (('Hatchback','hatch'),('Sedan','sedan'),('SUV','suv'),('minivan','van'),('Compact','compact'),('Wagon','wagon')):
    mid=lambda o:(lambda q:(q[0]+q[1])/2)(box([o]))
    if not wheels:MID={o.name:mid(o) for o in meshes() if re.search(r' body_body_',o.name,re.I)}
    b=next(o for o in meshes() if o.name.lower().startswith(car.lower()+' body_body_'))
    body=[o for o in meshes() if o.name.lower().startswith(car.lower()) or (o.name.startswith('Wheel') and min(MID,key=lambda n:(MID[n]-mid(o)).xy.length)==b.name)];lo,hi=box(body)
    if len([o for o in body if o.name.startswith('Wheel')])<4:print('WHEELS',car,[o.name for o in body])
    bm=b.data.materials[0].name
    # turn it square: the long side of the body goes along y
    pts=[b.matrix_world@v.co for v in b.data.vertices];best=min((max((X.Rotation(a,3,'Z')@p).x for p in pts)-min((X.Rotation(a,3,'Z')@p).x for p in pts),a) for a in [math.radians(d/2) for d in range(0,360)])[1]
    R=X.Rotation(best,4,'Z');q=[R@p for p in pts];c=V(((max(p.x for p in q)+min(p.x for p in q))/2,(max(p.y for p in q)+min(p.y for p in q))/2,lo.z));T3=X.Translation(-c)@R
    tex('car_'+k,paint(linked(bm,'Base Color'),*COAT.get(k,(None,1,1))),1024,82);rm=linked(bm,'Roughness');tex('car_'+k+'_orm',rm,512,80)
    w=next(o.data.materials[0].name for o in body if o.data.materials[0].name.lower().startswith('whee'))
    im=linked(w,'Base Color');h=im.convert('L').resize((16,16)).tobytes()
    if h not in wheels:wheels[h]='wheel'+str(len(wheels));tex(wheels[h],im,256,82)
    if opt is None:opt=1;tex('optics',linked(next(o.data.materials[0].name for o in body if o.data.materials[0].name.startswith('Optics')),'Base Color'),512,84)
    keep('car_'+k,body,T3,lambda m,o,W=wheels[h],K='car_'+k:'glass' if m.startswith('Glass') else 'optics' if m.startswith('Optics') else W if m.lower().startswith('whee') else K)
# ---- wheelie bin, by BLENDERBROCPT
open_(SK+'/wheelie_bin_game_asset.glb');obs=meshes();lo,hi=box(obs);[dec(o,.5) for o in obs];m=obs[0].data.materials[0].name
keep('bin',obs,X.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)),lambda m,o:'bin');tex('bin',blank(linked(m,'Base Color')),512);tex('bin_n',linked(m,'Normal') or image(next(i.name for i in bpy.data.images)),512)
# ---- exit doors, by blue man group: cut down the middle so they open
open_(SK+'/fire_escape__exit_doors.glb');obs=meshes()
for o in obs:M0=o.matrix_world.copy();o.parent=None;o.matrix_world=X.Rotation(math.pi/2,4,'Z')@M0 # push bars face the inside
bpy.context.view_layer.update();lo,hi=box(obs);print('doors',lo,hi);mid=(lo.x+hi.x)/2;SX=1.86/(hi.x-lo.x);SZ=2.3/(hi.z-lo.z);SY=SX
pics={}
def dm(m,o):
    mt=bpy.data.materials[m];n=next(n for n in mt.node_tree.nodes if n.type=='BSDF_PRINCIPLED');im=linked(m,'Base Color')
    if im is not None:
        if m not in pics:pics[m]='door_t'+str(len(pics));tex(pics[m],im,512,84)
        return pics[m]
    c=n.inputs['Base Color'].default_value;return 'door#%02x%02x%02x'%tuple(int(max(0,min(1,(x*12.92 if x<.0031308 else 1.055*x**(1/2.4)-.055)))*255) for x in c[:3])
T3=X.Diagonal((SX,SY,SZ,1))@X.Translation((-mid,-(lo.y+hi.y)/2,-lo.z))
for o in obs:print('  part',o.name,[round(x,2) for x in box([o])[0]],[round(x,2) for x in box([o])[1]],[m.name for m in o.data.materials])
for s,n in ((-1,'door_a'),(1,'door_b')):
    part=[]
    for o in obs:
        q=o.copy();q.data=o.data.copy();bpy.context.scene.collection.objects.link(q);q.parent=None;q.matrix_world=o.matrix_world.copy();I=q.matrix_world.inverted();bm=bmesh.new();bm.from_mesh(q.data)
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=I@V((mid,0,0)),plane_no=(q.matrix_world.to_3x3().transposed()@V((-s,0,0))).normalized(),clear_outer=True);bm.to_mesh(q.data);bm.free();part.append(q)
    keep(n,part,T3,dm)
# ---- street furniture, Poly Haven (CC0)
def ph(n,k,ratio,size,parts=None,mats=None,nor=True,ground=True,turn=0,planar=None):
    open_(f'{PH}/{n}/{n}.gltf');obs=meshes(parts);lo,hi=box(obs);[dec(o,ratio,planar) for o in obs];first=obs[0].data.materials[0].name
    keep(k,obs,X.Rotation(turn,4,'Z')@X.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z if ground else -(lo.z+hi.z)/2)),mats or (lambda m,o:k));tex(k,linked(first,'Base Color'),size)
    if nor:nn=next((i.name for i in bpy.data.images if '_nor_gl' in i.name and i.name.startswith(first)),None);tex(k+'_n',image(nn),size) if nn else print('no normal for',n)
ph('covered_car','covered',.5,1024)
ph('street_lamp_01','lamp',.14,512,mats=lambda m,o:'lamplit' if 'bulb' in m or 'glass' in m else 'lamp')
ph('metal_trash_can','trash',.45,512,['metal_trash_can_rust'])
ph('utility_box_02','utility',.5,512);ph('water_manhole_cover','manhole',.35,512);ph('concrete_road_barrier','barrier',.03,512);ph('old_tyre','tyre',.7,512);ph('plastic_monobloc_chair_01','chair',.9,512,nor=False)
ph('security_light','seclight',.4,256,ground=False,nor=False,mats=lambda m,o:'lamplit' if 'bulb' in m or 'glass' in m else 'seclight')
ph('exterior_aircon_unit','aircon',.35,512,['exterior_aircon_unit_rusted'],mats=lambda m,o:'aircon' if '01' in m else 'aircon2');tex('aircon2',image('exterior_aircon_unit_rusted_02_diff'),512)
# fence
open_(PH+'/modular_chainlink_fence/modular_chainlink_fence.gltf')
fm=lambda m,o:'wire' if 'wire' in m else 'post'
for n,k,r in (('modular_chainlink_fence_double','fence',1),('modular_chainlink_post_middle','fencepost',.12)):
    o=[o for o in bpy.data.objects if o.name==n];lo,hi=box(o);[dec(x,r) for x in o];keep(k,o,X.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,0)),fm)
tex('post',image('modular_chainlink_fence_posts_diff'),256);tex('wire_a',Image.open(PH+'/modular_chainlink_fence/wire_alpha.png'),1024,84,'L')
# ---- the two building kits
def kit(n,k,mats,wall,trim):
    open_(f'{PH}/{n}/{n}.gltf');O={o.name:o for o in bpy.data.objects if o.type=='MESH'};short=lambda m,o:mats[max((q for q in mats if m[len(n)+1:].startswith(q)),key=len)]
    def one(names,key,origin):
        obs=[O[x] for x in names if x in O]
        for o in obs:dec(o,.45 if o.name=='window_tall_large_03' else None,2.5 if o.name.startswith('wall') else 9)
        keep(k+key,obs,X.Translation(-origin),short)
    for nm in wall:
        w=O['wall_'+nm];lo,hi=box([w]);one(['wall_'+nm,nm],'_'+nm,V(((lo.x+hi.x)/2,round(lo.y/2)*2,lo.z)))
    for nm in trim:lo,hi=box([O[nm]]);one([nm],'_'+nm,V(((lo.x+hi.x)/2,0,lo.z)))
    for m in {v for v in mats.values() if v not in ('pane','door')}:
        src={'fdoor':'doors'}.get(m) or next(q for q in mats if mats[q]==m);fix={'awall':lambda i:pale(i,.74),'atrim':lambda i:pale(i,.74),'atrim2':lambda i:gain(i,1.7),'awin':lambda i:gain(i,1.6)}.get(m,lambda i:i);tex(m,fix(image(f'{n}_{src}_diff')),1024 if 'wall' in m else 512 if 'trim' in m else 512 if m=='fdoor' else 1024,80);tex(m+'_n',image(f'{n}_{src}_nor_gl'),1024 if 'wall' in m else 512,78)
kit('modular_factory_facade','F',{'brick_doors':'fdoor','brick':'fwall','windows_glass':'pane','windows':'fwin','garage':'fgar','trim_01':'ftrim'},
    ['standard_standard_01','door_centered_large_01','window_tall_large_01','window_tall_large_02','window_tall_large_03','window_centered_double_01','window_centered_large_01','window_centered_large_02','door_garage_door_01','door_recessed_small_01','door_centered_small_01'],
    ['wall_pier_standard_01','dado_standard_standard_01','dado_door_centered_large_01','dado_garage_door_01','dado_door_recessed_small_01','dado_door_centered_small_01','cornice02_standard_standard_01','crown_standard_standard_01'])
kit('modular_urban_apartments_facade','A',{'plaster':'awall','objects':'awin','glass':'pane','trim_01':'atrim','trim_02':'atrim2'},
    ['standard_standard_01','door_centered_large_01','door_centered_small_01','window_centered_large_01','window_centered_double_01','window_centered_small_01','window_centered_large_02','window_centered_double_02'],
    ['wall_pier_standard_01','dado_standard_standard_01','dado_door_centered_large_01','dado_door_centered_small_01','cornice_standard_standard_01','crown_standard_standard_01'])
# ---- ground and sky
for n,k,s in (('asphalt_02','tarmac',1024),('concrete_pavement','paving',1024)):
    tex(k,Image.open(f'{TX}/{n}_diff.jpg'),s,80);tex(k+'_n',Image.open(f'{TX}/{n}_nor.jpg'),s,76)
for k in ('sky_grim','sky_nice'):im=Image.open(f'{TX}/{k}.jpg');tex(k,im,im.size,88)
h=json.dumps(out,separators=(',',':')).encode();h+=b' '*(-len(h)%4);data=struct.pack('<I',len(h))+h+b''.join(blob)
open('/tmp/ot/outside.bin','wb').write(data);open('/tmp/ot/outside.js','w').write('__asset("outside","'+base64.b64encode(data).decode()+'")');print('pack',len(data)//1024,'KB')
