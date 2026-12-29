"""Putting a job back how it was, and the safety copy.  python source/tools/undo_test.py
Uses a pretend Claude, so it costs no allowance. Everything is made in a throwaway folder."""
import json, os, subprocess, sys, tempfile, time, zipfile
from pathlib import Path

FAKE = r'''
import json, re, sys
from pathlib import Path
p = sys.stdin.buffer.read().decode('utf8')
Path(sys.argv[1], 'prompt.txt').write_text(p, 'utf8')
for k, f, t in re.findall(r'(WRITE|LINE|REMOVE) (\S+) ?(\S*)', re.sub(r'(?m)^- .*', '', p)):
    if k == 'REMOVE': Path(f).unlink()
    elif k == 'WRITE': Path(f).write_bytes(t.encode() + b'\r\n')
    else: a, b = t.split('>'); q = Path(f); q.write_bytes(q.read_bytes().replace(a.encode(), b.encode()))
print(json.dumps({'type': 'assistant', 'session_id': 's', 'message': {'content': [{'type': 'text', 'text': 'Done.'}]}}))
print(json.dumps({'type': 'result', 'session_id': 's', 'is_error': False, 'result': 'x'}))
'''
BASE = Path(__file__).resolve().parents[2]
sys.stdout.reconfigure(encoding='utf8')
box = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
T = Path(os.path.realpath(box.name))
(T / 'home').mkdir()
(T / 'fake.py').write_text(FAKE, 'utf8')
os.environ.update(OFFICE_DATA=str(T / 'data'), OFFICE_HOME=str(T / 'home'), CODEX_HOME=str(T / 'home' / '.codex'))
sys.path.insert(0, str(BASE))
import office as o
o.TOOLS.update(claude='pretend', codex=None)
o.LINK.update(claude={'state': 'ready'})
o.test_mouse = lambda pics: None
o.look_at = lambda *a, **k: None
o.command = lambda *a, **k: [sys.executable, str(T / 'fake.py'), str(T)]
bad, n = [], 0
def ok(what, true, more=''):
    global n
    n += 1
    print(('good  ' if true else 'BAD   ') + what + ('' if true else '   ' + str(more)[:500]))
    if not true:
        bad.append(what)
def git(where, *a):
    return subprocess.run(['git', '-C', str(where), '-c', 'user.name=t', '-c', 'user.email=t@t', *a], check=True, capture_output=True, text=True).stdout.strip()
def quiet():
    end = time.time() + 30
    while time.time() < end:
        with o.lock:
            if not o.jobs and not o.waiting:
                return
        time.sleep(.05)
def run(w, task):
    with o.lock:
        o.act({'op': 'run', 'id': w['id'], 'task': task, 'edit': True, 'run': True})
    quiet()
def undo(w, k=-1):
    with o.lock:
        return o.act({'op': 'undo', 'id': w['id'], 'n': w['undo'][k]['n']})
def files(d):
    # Git writes line ends its own way in projects the office saves by itself, so those are compared without them
    ends = (lambda b: b.replace(b'\r\n', b'\n')) if 'saves' in d.name else (lambda b: b)
    return {f.relative_to(d).as_posix(): ends(f.read_bytes()) for f in sorted(d.rglob('*')) if f.is_file() and '.git' not in f.parts}

for kind in ('no Git', 'his own Git project', 'a project the office saves'):
    d = T / 'home' / kind.replace(' ', '-')
    d.mkdir()
    (d / 'a.txt').write_bytes(b'one\r\n' + b'two\r\n' * 9 + b'three\r\n')
    (d / 'old.txt').write_bytes(b'keep me\n')
    (d / 'pic.png').write_bytes(bytes(range(256)))
    (d / '.gitattributes').write_text('* text=auto\n')
    (d / '.gitignore').write_text('.env\n')
    (d / '.env').write_text('secret')
    if kind != 'no Git':
        git(d, 'init', '-q')
        git(d, 'config', 'core.autocrlf', 'false')
        git(d, 'add', '-A')
        git(d, 'commit', '-qm', 'start')
        if 'saves' in kind:
            git(d, 'config', 'office.saves', 'true')
        (d / 'mine.txt').write_text('his own unsaved work')
    log = git(d, 'log', '--oneline') + git(d, 'status', '--porcelain') if kind != 'no Git' else ''
    with o.lock:
        p = {'id': 'p-' + kind[:4], 'name': kind, 'folder': str(d), 'launch': ''}
        o.db['projects'].append(p)
        w = o.new_worker(p['id'], 'Sam', 'claude')
    start = files(d)
    run(w, 'First: LINE a.txt one>ONE WRITE new.txt hello REMOVE old.txt')
    first = files(d)
    ok(kind + ': the job changed things', first != start and 'new.txt' in first and 'old.txt' not in first and len(w['undo']) == 1, w.get('undo'))
    r = undo(w)
    ok(kind + ': put back exactly, to the last letter', files(d) == start, set(files(d).items()) ^ set(start.items()))
    ok(kind + ': says so', 'back how it was' in r['note'] and w['undo'][0]['back'])
    undo(w)
    ok(kind + ': and brought back again', files(d) == first and not w['undo'][0]['back'])
    run(w, 'Second: LINE a.txt three>THREE')
    told = (T / 'prompt.txt').read_text('utf8')
    ok(kind + ': the worker is told', 'brought this job' in told, told[:300])
    undo(w, 0)
    now = files(d)
    ok(kind + ': an older job comes out, the newer one stays', b'THREE' in now['a.txt'] and b'one' in now['a.txt'] and 'new.txt' not in now and now['old.txt'] == start['old.txt'], now)
    undo(w, 0)
    run(w, 'Third: LINE a.txt ONE>uno')
    was = files(d)
    try:
        undo(w, 0)
        ok(kind + ': a clash changes nothing', False)
    except ValueError as e:
        ok(kind + ': a clash changes nothing', files(d) == was and 'Nothing was changed' in str(e), e)
    if kind == 'his own Git project':
        ok(kind + ': his own history was not touched', git(d, 'log', '--oneline') in log and git(d, 'stash', 'list') == '' and len(git(d, 'log', '--oneline').splitlines()) == 1)
    k = len(w['undo'])
    run(w, 'Nothing to do')
    ok(kind + ': no button when nothing changed', len(w['undo']) == k)
    ok(kind + ': passwords files were not copied', kind.startswith('a project') or not any(b'secret' in x.read_bytes() for x in (T / 'data' / 'undo').rglob('*') if x.is_file()) and '.env' not in git(d, '--git-dir=' + str(o.album_of(str(d))[1][0].split('=', 1)[1]), 'ls-files').splitlines())

# a safety copy of a small pretend office
B = T / 'Office'
for f, t in (('office.py', 'x'), ('voice/big.bin', 'x'), ('source/node_modules/a.js', 'x'), ('office-data/office.json', '{}'), ('office-data/copies/w/a.txt', 'x'), ('office-data/undo/x', 'x')):
    (B / f).parent.mkdir(parents=True, exist_ok=True)
    (B / f).write_text(t)
git(B, 'init', '-q')
git(B, 'add', 'office.py')
git(B, 'commit', '-qm', 'start')
if o.WINDOWS:
    import _winapi
    _winapi.CreateJunction(str(B / 'source' / 'node_modules'), str(B / 'office-data' / 'copies' / 'w' / 'node_modules'))
o.BASE, usb = B, T / 'usb'
usb.mkdir()
o.keep_safe(str(usb))
z = list(usb.rglob('*.zip'))
ok('safety copy: made', len(z) == 1 and 'fault' not in o.keeping and o.db['kept']['where'] == str(z[0]), o.keeping)
names = zipfile.ZipFile(z[0]).namelist()
ok('safety copy: has the office, the staff, the copies and the history', all('Obskyra Studio/' + x in names for x in ('office.py', 'office-data/office.json', 'office-data/copies/w/a.txt', '.git/HEAD')) and 'READ ME FIRST.txt' in names, names)
ok('safety copy: leaves out what is easy to get again', not any('node_modules' in x or '/voice/' in x or '/undo/' in x for x in names), names)
zipfile.ZipFile(z[0]).extractall(T / 'back')
ok('safety copy: opens again with its history', git(T / 'back' / 'Obskyra Studio', 'log', '--format=%s') == 'start' and git(T / 'back' / 'Obskyra Studio', 'fsck') is not None)
o.shutil.disk_usage = lambda p: type('d', (), {'free': 10})
o.keep_safe(str(usb))
ok('safety copy: a full drive says so and leaves nothing half made', 'not enough room' in o.keeping.get('fault', '') and len(list(usb.rglob('*.*'))) == 1, o.keeping)
try:
    o.act({'op': 'keep', 'to': 'C:\\'}, False)
    ok('safety copy: not from a phone', False)
except ValueError:
    ok('safety copy: not from a phone', True)
print('\n%d checks. %s' % (n, 'All good.' if not bad else 'WRONG: ' + '; '.join(bad)))
sys.stdout.flush()
os._exit(bool(bad))
