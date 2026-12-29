# The nice office's own front: a modern glass and panel building (kit by xFORTUNAx) and a sliding entrance (by Horrd).
# python3 nice.py <office kit .glb> <sliding entrance .glb> <folder of Poly Haven models>
import sys,re,os
KIT,DOOR,PH=sys.argv[-3:];src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'outside.py')).read()
sys.argv=[sys.argv[0],'x',PH,'x'];exec(src[:src.index('# ---- cars, by')])
exec(src[src.index('def ph(n,k'):src.index("ph('covered_car'")])
open_(KIT);ms={}
for o in list(bpy.data.objects):
    if o.type=='MESH':ms.setdefault(o.data.name,o.data)
atlas=next(iter(bpy.data.materials)).name;col,nor,orm=linked(atlas,'Base Color'),image(next(i.name for i in bpy.data.images if 'норм' in i.name)),linked(atlas,'Roughness')
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
TURN=X.Rotation(math.pi,4,'Z') # its front faces the other way to the brick kit
def piece(mesh,name,cut=None):
    me=ms[mesh].copy();bm=bmesh.new();bm.from_mesh(me)
    if cut:cut(bm)
    bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);keep(name,[o],TURN,lambda m,o:'natlas')
def above(z):return lambda bm:bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,z),plane_no=(0,0,1),clear_inner=True)
def canopy(bm):
    for f in [f for f in bm.faces if not(all(v.co.z>3.5 for v in f.verts) and max(v.co.y for v in f.verts)>.3)]:bm.faces.remove(f)
    for v in [v for v in bm.verts if not v.link_faces]:bm.verts.remove(v)
for k in 'BC':
    piece(f'bay_{k}_ground_s0',f'N{k}_ground');piece(f'bay_{k}_ground_s0',f'N{k}_high',above(3.0));piece(f'bay_{k}_floor0_s0',f'N{k}_floor0');piece(f'bay_{k}_floor1_s0',f'N{k}_floor1');piece(f'bay_{k}_top_s0',f'N{k}_top');piece(f'cor_{k}_ground',f'N{k}_cg');piece(f'cor_{k}_floor',f'N{k}_cf');piece(f'cor_{k}_top',f'N{k}_ct')
piece('bay_C_entry_s0','N_canopy',canopy);piece('hvac_a','N_hvac');piece('core_top','N_core')
tex('natlas',gain(col,1.28) if 'gain' in globals() else col,2048,82);tex('natlas_n',nor,1024,80);tex('natlas_orm',orm,1024,82)
# the entrance: fixed frame, and two leaves that slide
open_(DOOR);S={'fixed':[], 'l':[], 'r':[]}
for o in meshes():
    p=o.parent.name if o.parent else '';S['l' if re.search(r'L\s*/\s*Sliding',p) else 'r' if re.search(r'R\s*/\s*Sliding',p) else 'fixed'].append(o)
print({k:len(v) for k,v in S.items()})
def dm(m,o):
    if 'Clear_float' in m:return 'clear'
    c=next(n for n in bpy.data.materials[m].node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'];c=c.default_value;q=[x*12.92 if x<.0031308 else 1.055*x**(1/2.4)-.055 for x in c[:3]]
    if 'anodized' in m:q=[.72,.74,.76]
    if 'stainless' in m:q=[.84,.85,.86]
    if 'EPDM' in m or 'Charcoal' in m or 'Smoked' in m:q=[.13,.14,.15]
    if 'indicator' in m:q=[.35,1,.5]
    return 'door#%02x%02x%02x'%tuple(int(max(0,min(1,x))*255) for x in q)
for k,ob in S.items():
    for o in ob:dec(o,.42)
    keep('slide_'+k,ob,X.Translation((0,0,0)) if k=='fixed' else X.Translation((.54 if k=='l' else -.54,0,0)),dm)
ph('painted_wooden_bench','bench',1,512);ph('outdoor_table_chair_set_01','cafechair',.6,512,['outdoor_table_chair_set_01_chair_01']);ph('outdoor_table_chair_set_01','cafetable',.7,512,['outdoor_table_chair_set_01_table'])
h=json.dumps(out,separators=(',',':')).encode();h+=b' '*(-len(h)%4);data=struct.pack('<I',len(h))+h+b''.join(blob)
open('/tmp/ot/nice.js','w').write('__asset("nice","'+base64.b64encode(data).decode()+'")');print('pack',len(data)//1024,'KB')
