"""One project, one room.  python source/tools/rooms_test.py          tries it with made-up chats
                        python source/tools/rooms_test.py --real   only looks: which rooms the chats on this PC would get
Nothing in office-data is touched. Everything is made in a throwaway folder."""
import json, os, subprocess, sys, tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
sys.stdout.reconfigure(encoding='utf8')
real = '--real' in sys.argv
box = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
T = Path(os.path.realpath(box.name))
home = T / 'home'
home.mkdir()
os.environ['OFFICE_DATA'] = str(T / 'data')
if not real:
    os.environ['OFFICE_HOME'] = str(home)
    os.environ.pop('CLAUDE_CONFIG_DIR', None)
    os.environ['CODEX_HOME'] = str(home / '.codex')
sys.path.insert(0, str(BASE))
import office as o

def rooms():
    o.scan()
    return {p['name']: [w['title'] for w in p['workers']] for p in o.state()['projects']}

if real:
    saved = json.loads((BASE / 'office-data' / 'office.json').read_text('utf8'))
    o.db.update({k: saved[k] for k in ('projects', 'workers', 'hidden', 'own', 'home_room') if k in saved})
    o.save = lambda: None
    o.home_room()
    for name, who in rooms().items():
        print('%-28s %d desks: %s' % (name, len(who), ' / '.join(who)))
    print(o.trouble or 'No trouble')
    sys.exit()

def git(where, *a):
    subprocess.run(['git', '-C', str(where), '-c', 'user.name=t', '-c', 'user.email=t@t', *a], check=True, capture_output=True)

game, other = home / 'Game', home / 'Other'
for d in (game / 'source' / 'src', other):
    d.mkdir(parents=True)
(game / 'a.txt').write_text('a')
git(game, 'init', '-q')
git(game, 'add', '-A')
git(game, 'commit', '-qm', 'start')
apart, theirs = home / 'elsewhere' / 'quiet-fox-12', o.DATA / 'copies' / 'w-1234abcd-ef01'
git(game, 'worktree', 'add', '-q', '-b', 'x', str(apart))
theirs.parent.mkdir()
git(game, 'worktree', 'add', '-q', '-b', 'y', str(theirs))
trial = T / 'trial'
trial.mkdir()
o.throwaway = lambda f: bool(f) and o.inside(f, trial)

n = 0
def chat(cwd, title, files=()):
    global n
    n += 1
    d = home / '.claude' / 'projects' / ('p%d' % n)
    d.mkdir(parents=True)
    lines = [{'type': 'user', 'cwd': str(cwd), 'message': {'content': title}}]
    lines += [{'type': 'assistant', 'message': {'content': [{'type': 'tool_use', 'name': 'Edit', 'input': {'file_path': str(f)}}]}} for f in files]
    lines += [{'type': 'assistant', 'message': {'stop_reason': 'end_turn', 'content': [{'type': 'text', 'text': 'Done'}]}}]
    (d / ('chat-%d.jsonl' % n)).write_text('\n'.join(map(json.dumps, lines)), 'utf8')

chat(game, 'Main folder')
chat(game / 'source' / 'src', 'Folder inside it')
chat(apart, 'Git copy')
chat(game / '.claude' / 'worktrees' / 'gone', 'Copy that was deleted')
chat(theirs, 'Office copy')
chat(trial, 'A test')
chat(other, 'Second project')
chat(home, 'Loose chat')
chat(game, 'A copy of an office job' + o.RULES)

bad = 0
def same(what, got, want):
    global bad
    ok = got == want
    bad += not ok
    print('ok  ' if ok else 'BAD ', what, '' if ok else '\n   got  %s\n   want %s' % (got, want))
def tidy(r):
    return {k: sorted(v) for k, v in r.items()}

IN = ['Copy that was deleted', 'Folder inside it', 'Git copy', 'Main folder']
want = {'Game': IN, 'Other': ['Second project'], 'Claude chats': ['Loose chat']}
same('chats find their project', tidy(rooms()), want)

pid = o.act({'op': 'project', 'name': 'My best game', 'folder': str(game)})['id']
o.TOOLS['claude'] = o.TOOLS['claude'] or 'claude'
for name in ('Ann', 'Bob', 'Cat', 'Dan'):
    w = o.worker(o.act({'op': 'hire', 'project': pid, 'name': name, 'tool': 'claude', 'job': 'builder'})['id'])
    w['copy'] = str(theirs)
got = rooms()
same('a renamed project keeps all its chats, and hiring adds desks, not rooms', (sorted(got), len(got['My best game'])), (['Claude chats', 'My best game', 'Other'], 5 + len(IN)))

auto = next(p['id'] for p in o.state()['projects'] if p['name'] == 'Other')
o.act({'op': 'hire', 'project': auto, 'name': 'Eve', 'tool': 'claude'})
got = rooms()
same('hiring in a room found from chats stays in that room', (len(got), len(got['Other'])), (3, 2))

(other / 'inner').mkdir()
git(other / 'inner', 'init', '-q')
chat(other / 'inner', 'A project of its own')
same('a separate Git project inside another keeps its own room', rooms().get('inner'), ['A project of its own'])

o.db['projects'].append({'id': 'p-left', 'name': 'proj', 'folder': str(trial), 'launch': ''})
o.home_room()
same('an empty room left over from a test goes', 'proj' in rooms(), False)
o.db['projects'].append({'id': 'p-kept', 'name': 'kept', 'folder': str(trial), 'launch': ''})
o.new_worker('p-kept', 'Fay', 'claude')
o.home_room()
same('a room with somebody in it stays', 'kept' in rooms(), True)

seen = {}
feed = [json.dumps({'type': 'system', 'session_id': 'mine-1'}), json.dumps({'type': 'assistant', 'session_id': 'mine-1', 'message': {'content': []}})]
list(o.events('claude', feed, seen))
same('an office job is known as ours while it is still running', 'mine-1' in o.db['own'], True)
print('ALL GOOD' if not bad else '%d WRONG' % bad)
sys.exit(bool(bad))
