"""The office's voice: Kokoro, a free one that runs on this PC. office.py starts this with the Python in
voice/env and sends it one line at a time, so nothing anybody says leaves the PC. It closes with the office."""
import base64, json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent / 'voice'
BOSS, HR = 'bm_george', 'bf_emma'
MEN = ('bm_fable', 'am_michael', 'am_puck', 'am_fenrir')
WOMEN = ('af_heart', 'bf_isabella', 'af_bella', 'af_sarah')

def clean(t):
    t = re.sub(r'https?://\S+', 'a link', t).replace('’', "'").replace('£', ' pounds ')
    t = re.sub(r'[*_`#<>|\[\]{}]+', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()

class Engine:
    def __init__(self, threads=8):
        import numpy, onnxruntime
        from kokoro_onnx import Kokoro
        self.np = numpy
        o = onnxruntime.SessionOptions()
        o.intra_op_num_threads = threads
        o.add_session_config_entry('session.intra_op.allow_spinning', '0')
        self.k = Kokoro.from_session(onnxruntime.InferenceSession(str(HERE / 'kokoro-v1.0.onnx'), o, providers=['CPUExecutionProvider']), str(HERE / 'voices-v1.0.bin'))

    def speak(self, text, name):
        """16-bit sound, 24,000 a second, one channel. Silence trimmed and everybody equally loud."""
        np, text = self.np, clean(text)
        fast = 1.12 if text.count('!') > text.count('.') else 1.04
        a, _ = self.k.create(text, voice=name, speed=fast, lang='en-gb' if name[0] == 'b' else 'en-us')
        a = np.asarray(a, dtype=np.float32).reshape(-1)
        loud = np.flatnonzero(np.abs(a) > .012)
        if not len(loud):
            raise ValueError('nothing came out')
        a = a[max(0, loud[0] - 480):loud[-1] + 2400].copy()
        n = min(1200, len(a))
        a[-n:] *= np.linspace(1, 0, n)
        busy = a[np.abs(a) > .02]
        a *= .16 / max(1e-4, float(np.sqrt((busy ** 2).mean())))
        a = np.where(np.abs(a) > .8, np.sign(a) * (.8 + .18 * np.tanh((np.abs(a) - .8) / .18)), a)
        return (a * 32767).astype('<i2').tobytes()

def main():
    out, sys.stdout = sys.stdout, sys.stderr            # libraries may chat; only answers go out
    e = Engine()
    e.speak('Hello.', BOSS)
    print('ready', file=out, flush=True)
    for line in sys.stdin:
        try:
            q = json.loads(line)
            r = {'pcm': base64.b64encode(e.speak(q['text'], q['voice'])).decode()}
        except Exception as x:
            r = {'error': str(x)[:200] or 'failed'}
        print(json.dumps(r), file=out, flush=True)

if __name__ == '__main__':
    main()
