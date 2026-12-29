"""The office's ears: Parakeet, a free listener that runs on this PC. office.py starts this with the Python in
voice/ears/env and sends it the microphone a bit at a time, so nothing you say leaves the PC or is kept.
Each piece is added to what came before and the whole phrase is heard again, which is why words can change as you talk."""
import base64, json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent / 'voice' / 'ears' / 'model'
RATE, FRAME = 16000, 800                                # 50 ms
FAINT = .0025                                           # quieter than this is an empty room
LONG, TOO_LONG = 10, 24                                 # seconds before a phrase is settled at a pause, or anywhere

class Engine:
    def __init__(self, threads=6):
        import numpy, onnx_asr, onnxruntime
        self.np, self.talks = numpy, {}
        o = onnxruntime.SessionOptions()
        o.intra_op_num_threads = threads
        o.add_session_config_entry('session.intra_op.allow_spinning', '0')
        self.m = onnx_asr.load_model('nemo-parakeet-tdt-0.6b-v2', str(HERE), quantization='int8', sess_options=o, providers=['CPUExecutionProvider'])

    def loud(self, a):
        n = len(a) // FRAME
        return self.np.sqrt((a[:n * FRAME].reshape(n, FRAME) ** 2).mean(axis=1)) if n else self.np.zeros(0)

    def words(self, a):
        np = self.np
        top = float(np.abs(a).max())
        a = np.concatenate([a * min(12, .5 / max(top, 1e-4)), np.zeros(RATE // 4)]).astype(np.float32)
        return str(self.m.recognize(a, sample_rate=RATE)).strip()

    def hear(self, q):
        np = self.np
        t = self.talks.pop(q['id'], None) or {'done': [], 'a': np.zeros(0, np.float32), 'now': ''}
        a = t['a'] = np.concatenate([t['a'], np.frombuffer(base64.b64decode(q['pcm']), '<i2').astype(np.float32) / 32768])
        if not q.get('more'):                           # more: another piece is right behind, so wait for it
            f = self.loud(a)
            if not len(f) or f.max() < FAINT:
                t['now'] = ''
                t['a'] = a[-RATE // 2:]                 # keep half a second, so the start of a word is not lost
            else:
                t['now'] = self.words(a)
                quiet, secs = f < max(FAINT, f.max() * .1), len(a) / RATE
                if not q.get('end') and not quiet[-8:].all():
                    t['now'] = t['now'].rstrip('.')         # still talking, so it is not the end of the sentence
                cut = 0
                if secs > LONG and quiet[-8:].all():
                    cut = len(a)
                elif secs > TOO_LONG:                   # no pause at all: split at the quietest moment near the end
                    near = np.convolve(f[-120:], np.ones(4) / 4, 'valid')
                    cut = (len(f) - len(f[-120:]) + int(near.argmin()) + 2) * FRAME
                if cut:
                    t['done'].append(t['now'] if cut == len(a) else self.words(a[:cut]))
                    t['a'] = a[cut:]
                    t['now'] = self.words(a[cut:]) if len(a) - cut > RATE // 4 else ''
        if not q.get('end'):
            self.talks[q['id']] = t
            while len(self.talks) > 4:
                self.talks.pop(next(iter(self.talks)))
        return ' '.join(x for x in [*t['done'], t['now']] if x)

def main():
    out, sys.stdout = sys.stdout, sys.stderr            # libraries may chat; only answers go out
    e = Engine()
    print('ready', file=out, flush=True)
    for line in sys.stdin:
        try:
            r = {'text': e.hear(json.loads(line))}
        except Exception as x:
            r = {'error': str(x)[:200] or 'failed'}
        print(json.dumps(r), file=out, flush=True)

if __name__ == '__main__':
    main()
