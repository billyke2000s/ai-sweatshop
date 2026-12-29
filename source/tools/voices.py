# Records every line in lines.json that a voice has not said yet with Kokoro and packs one file per voice into assets/voice_<name>.js.
#   node lines.mjs > lines.json, then:  ../../voice/env/Scripts/python voices.py [voice names]     Needs ffmpeg.
import base64, json, pathlib, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
import voice
def mp3(a):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-b:a', '48k', '-map_metadata', '-1', '-f', 'mp3', '-'], input=a, capture_output=True, check=True)
    return p.stdout
lines = json.loads((HERE / 'lines.json').read_text('utf8'))
who = {n: 'boss' if n == voice.BOSS else 'hr' if n == voice.HR else 'staff' for n in (voice.BOSS, voice.HR, *voice.MEN, *voice.WOMEN)}
if sys.platform == 'win32':
    import ctypes
    ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)      # below normal, so the PC stays usable
engine = voice.Engine(4)

def recorded(n):
    """What this voice has already said. Delete assets/voice_<name>.js to record everything again."""
    f = ROOT / 'assets' / f'voice_{n}.js'
    if not f.is_file():
        return {}
    s = f.read_text('utf8')
    u = base64.b64decode(s[s.index(',"') + 2:-2])
    k = 4 + struct.unpack('<I', u[:4])[0]
    return {t: (u[k + o:k + o + l], d) for t, (o, l, d) in json.loads(u[4:k])['lines'].items()}
for n in sys.argv[1:] or who:
    have = recorded(n)
    new = [t for t in lines[who[n]] if t not in have]
    said = [engine.speak(t, n) for t in new]
    with ThreadPoolExecutor(6) as ex:
        have.update({t: (c, round(len(pcm) / 48000, 2)) for t, pcm, c in zip(new, said, ex.map(mp3, said))})
    head, blob = {}, b''
    for t in lines[who[n]]:
        c, d = have[t]
        head[t] = [len(blob), len(c), d]
        blob += c
    h = json.dumps({'lines': head}, ensure_ascii=False).encode()
    h += b' ' * (-len(h) % 4)
    (ROOT / 'assets' / f'voice_{n}.js').write_text(f'__asset("voice_{n}","' + base64.b64encode(struct.pack('<I', len(h)) + h + blob).decode() + '")', 'utf8')
    print(n, len(head), 'lines,', len(new), 'new,', round(sum(v[2] for v in head.values())), 'seconds', len(blob) // 1024, 'KB', flush=True)
