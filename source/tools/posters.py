# Packs the owner's photo posters for the nice office into assets/posters.js.  python -I posters.py <folder of pictures> <assets/posters.js> [--leave "slogan" ...]
# A picture goes up if its file name holds the whole slogan, such as "03 Work smarter, not harder.png". A slogan with no picture keeps its old poster.
# --leave keeps the old poster for a slogan whose picture is wrong. Nothing is guessed: a name that fits no slogan, or two pictures for one, is listed and left out.
import sys,site,re,io,json,struct,base64
from pathlib import Path
sys.path.append(site.getusersitepackages())
from PIL import Image,ImageOps
W,H=720,998 # the shape of the poster on the wall, .62 by .86
plain=lambda t:re.sub(r'[^a-z0-9]','',t.lower())
line=re.search(r'^export const OFFICE=\[(.*)\]\r?$',(Path(__file__).resolve().parent.parent/'src'/'posters.js').read_text('utf8'),re.M).group(1)
SLOGANS=[a or b for a,b in re.findall(r"'([^']*)'|\"([^\"]*)\"",line)]
args=sys.argv[1:];leave=[]
while '--leave' in args:
    i=args.index('--leave');leave.append(plain(args[i+1]));del args[i:i+2]
odd=[x for x in leave if x not in map(plain,SLOGANS)]
if odd:sys.exit('No such slogan to leave: '+', '.join(odd))
if len(args)!=2:sys.exit('posters.py <folder of pictures> <assets/posters.js> [--leave "slogan" ...]')
files=sorted(f for f in Path(args[0]).rglob('*') if f.suffix.lower() in ('.png','.jpg','.jpeg','.webp'))
if not files:sys.exit('No pictures in that folder. Nothing was changed.')
found={s:[f for f in files if plain(s) in plain(f.stem)] for s in SLOGANS}
pics,blob,old={},b'',[]
for s in SLOGANS:
    fs,name=found[s],s.replace('|',' ')
    if plain(s) in leave:old.append(name+': left on purpose');continue
    if not fs:old.append(name+': no picture');continue
    if len(fs)>1:old.append(name+': more than one picture, '+', '.join(f.name for f in fs));continue
    try:
        im=ImageOps.exif_transpose(Image.open(fs[0])).convert('RGBA');flat=Image.new('RGBA',im.size,'white');flat.alpha_composite(im);im=flat.convert('RGB')
    except Exception as e:old.append(f'{name}: the picture will not open ({e})');continue
    if min(im.size)<400:print('Small, may look soft:',fs[0].name,im.size)
    if abs(im.width/im.height/(W/H)-1)<=.03:page=im.resize((W,H),Image.LANCZOS)
    else: # never cropped, or words would be cut off
        print('Wrong shape, so it gets a white border:',fs[0].name,im.size)
        fit=ImageOps.contain(im,(W,H),Image.LANCZOS);page=Image.new('RGB',(W,H),'white');page.paste(fit,((W-fit.width)//2,(H-fit.height)//2))
    b=io.BytesIO();page.save(b,'JPEG',quality=88);pics[s]=[len(blob),len(b.getvalue())];blob+=b.getvalue()
h=json.dumps({'pics':pics},separators=(',',':')).encode()
Path(args[1]).write_text('__asset("posters","'+base64.b64encode(struct.pack('<I',len(h))+h+blob).decode()+'")',encoding='utf8')
print(len(pics),'of',len(SLOGANS),'new posters packed,',len(blob)//1024,'KB')
for x in old:print('Old poster stays:',x)
for f in files:
    if not any(f in v for v in found.values()):print('Fits no slogan:',f.name)
