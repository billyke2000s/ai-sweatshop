"""When Claude's allowance runs out, ChatGPT carries on.  python source/tools/limits_test.py
Uses a pretend Claude and a pretend ChatGPT, so it costs no allowance. Everything is made in a throwaway folder."""
import datetime, json, os, subprocess, sys, tempfile, time
from pathlib import Path

FAKE = r'''
import json, os, sys, time, uuid
from pathlib import Path
tool, args = sys.argv[1], sys.argv[2:]
prompt = sys.stdin.buffer.read().decode('utf8')
box = Path(os.environ['PRETEND'])
plan = json.loads((box / 'plan.json').read_text())
mode = plan[tool]
if isinstance(mode, dict):
    mode = next((v for k, v in mode.items() if k in prompt), 'ok')
with (box / 'log.jsonl').open('a', encoding='utf8') as f:
    f.write(json.dumps({'tool': tool, 'mode': mode, 'args': args, 'cwd': os.getcwd(), 'prompt': prompt}) + '\n')
def say(o): print(json.dumps(o), flush=True)
sid = next((args[args.index(k) + 1] for k in ('--resume', 'resume') if k in args), str(uuid.uuid4()))
edit = 'acceptEdits' in args or 'auto' in args or 'workspace-write' in args
hour = 'You\u2019ve hit your 5-hour limit' if plan.get('curly') else "You've hit your 5-hour limit"
if tool == 'claude':
    def talk(t, **k): say({'type': 'assistant', 'session_id': sid, 'message': {'content': [{'type': 'text', 'text': t}]}, **k})
    say({'type': 'system', 'subtype': 'init', 'session_id': sid})
    if mode == 'ok':
        talk('PART: one\nPART: two' if 'You lead a team' in prompt else 'Claude did it.\nVERDICT: PASS\nSAY: Done.')
        say({'type': 'result', 'session_id': sid, 'is_error': False, 'result': 'x'}); sys.exit()
    talk('I made the first half. A user might hit your 5-hour limit, I said in the text.')
    if edit: Path('half-%s.txt' % os.getpid()).write_text('first half')
    if mode == 'slow': time.sleep(60)
    words = {'five': '%s \u00b7 resets %s (Europe/London) \u00b7 out of usage credits' % (hour, plan['clock']), 'commas': '%s, resets %s (Europe/London), out of usage credits' % (hour, plan['clock']),
             'weekly': "You've hit your weekly limit \u00b7 resets %s (Europe/London)" % plan['date'], 'silent': "You've hit your 5-hour limit", 'fault': 'API Error: 500 Internal server error', 'busy': 'API Error: 429 Too many requests, slow down', 'signin': 'Not logged in \u00b7 Please run /login'}
    if mode == 'credits':
        say({'type': 'rate_limit_event', 'session_id': sid, 'rate_limit_info': {'status': 'allowed', 'resetsAt': plan['epoch'], 'rateLimitType': 'five_hour', 'isUsingOverage': True}}); time.sleep(60)
    if mode == 'event':
        say({'type': 'rate_limit_event', 'session_id': sid, 'rate_limit_info': {'status': 'rejected', 'resetsAt': plan['epoch'], 'rateLimitType': 'seven_day'}})
        words['event'] = "You've hit your weekly limit"
    talk(words[mode], error='rate_limit' if mode not in ('fault', 'signin') else 'server_error')
    say({'type': 'result', 'session_id': sid, 'is_error': True, 'result': words[mode]}); sys.exit(1)
say({'type': 'thread.started', 'thread_id': sid})
if mode == 'slow': time.sleep(60)
if mode == 'out':
    say({'type': 'turn.failed', 'error': {'message': "You\u2019ve hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit https://chatgpt.com/settings/usage to purchase more credits or try again at %s." % plan['codexclock']}}); sys.exit(1)
if mode == 'fault':
    say({'type': 'turn.failed', 'error': {'message': 'stream disconnected'}}); sys.exit(1)
if edit: Path('rest-%s.txt' % os.getpid()).write_text('second half')
say({'type': 'item.completed', 'item': {'type': 'agent_message', 'text': 'PART: one\nPART: two' if 'You lead a team' in prompt else 'ChatGPT finished it.\nVERDICT: PASS\nSAY: Done.'}})
say({'type': 'turn.completed'})
'''
BASE = Path(__file__).resolve().parents[2]
sys.stdout.reconfigure(encoding='utf8')
box = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
T = Path(os.path.realpath(box.name))
(T / 'home').mkdir()
(T / 'fake.py').write_text(FAKE, 'utf8')
os.environ.update(OFFICE_DATA=str(T / 'data'), OFFICE_HOME=str(T / 'home'), CODEX_HOME=str(T / 'home' / '.codex'), PRETEND=str(T), GIT_CONFIG_COUNT='2', GIT_CONFIG_KEY_0='user.name', GIT_CONFIG_VALUE_0='t', GIT_CONFIG_KEY_1='user.email', GIT_CONFIG_VALUE_1='t@t')
os.environ.pop('CLAUDE_CONFIG_DIR', None)
sys.path.insert(0, str(BASE))
import office as o

o.TOOLS.update(codex='pretend-codex', claude='pretend-claude')
o.hands['pretend-codex'] = ['--disable', 'computer_use']
o.hands['pretend-codex', 'known'] = 'shell_tool  stable true\nunified_exec  stable true\napps  stable true\n'
o.hands['pretend-codex', 'conf'] = '[mcp_servers.pencil]\n[mcp_servers.node_repl]\n[mcp_servers.node_repl.env]\n'
o.test_mouse = lambda pics: None
o.look_at = lambda *a, **k: None
real_command = o.command
o.command = lambda tool, *a, **k: [sys.executable, str(T / 'fake.py'), tool] + real_command(tool, *a, **k)[1:]

bad, n = [], [0]
def ok(what, true, more=''):
    n[0] += 1
    print(('good  ' if true else 'BAD   ') + what + ('' if true else '   ' + str(more)[:700]))
    if not true:
        bad.append(what)
def git(where, *a):
    return subprocess.run(['git', '-C', str(where), *a], check=True, capture_output=True, text=True).stdout.strip()
def plan(claude='ok', codex='ok', **k):
    soon = datetime.datetime.now() + datetime.timedelta(hours=2)
    far = datetime.datetime.now() + datetime.timedelta(days=3)
    c = lambda d: '%d:%02d%s' % (d.hour % 12 or 12, d.minute, 'am' if d.hour < 12 else 'pm')
    (T / 'plan.json').write_text(json.dumps({'claude': claude, 'codex': codex, 'clock': c(soon), 'date': far.strftime('%b %d, ') + c(far), 'epoch': int(time.time() + 5 * 86400), 'codexclock': c(datetime.datetime.now() + datetime.timedelta(hours=3)).upper().replace('AM', ' AM').replace('PM', ' PM'), **k}))
def log():
    f = T / 'log.jsonl'
    return [json.loads(x) for x in f.read_text('utf8').splitlines()] if f.exists() else []
def fresh(claude='ok', codex='ok', saves=True, **k):
    for j in list(o.jobs.values()):
        j['stopped'] = True
        o.kill(j['p'])
    quiet()
    (T / 'log.jsonl').unlink(missing_ok=True)
    folder = T / 'home' / ('Game%d' % time.time_ns())
    folder.mkdir()
    (folder / 'a.txt').write_text('a')
    if saves:
        git(folder, 'init', '-q')
        git(folder, 'add', '-A')
        git(folder, 'commit', '-qm', 'start')
        git(folder, 'config', 'office.saves', 'true')
    o.db.clear()
    o.db.update(o.blank())
    o.waiting.clear()
    o.LINK.update(codex={'state': 'ready'}, claude={'state': 'ready'})
    o.TOOLS['codex'] = 'pretend-codex'
    p = {'id': 'p-1', 'name': 'Game', 'folder': str(folder), 'launch': ''}
    o.db['projects'].append(p)
    plan(claude, codex, **k)
    return folder
def quiet(t=30):
    end = time.time() + t
    while time.time() < end:
        with o.lock:
            if not o.jobs and not o.asking and not o.waiting:
                return True
        time.sleep(.05)
    return False
def hire(name, tool='claude'):
    with o.lock:
        return o.new_worker('p-1', name, tool)
def run(w, task='Make a game', edit=True, programs=True):
    with o.lock:
        return o.act({'op': 'run', 'id': w['id'], 'task': task, 'edit': edit, 'run': programs})
def told(w):
    return ' '.join(w['notes'])
def who():
    return [x['tool'] for x in log()]

# ---- reading the time
london = datetime.datetime(2026, 12, 28, 15, 0).timestamp()
at = lambda s, now=london: (lambda r: r and datetime.datetime.fromtimestamp(r).strftime('%Y-%m-%d %H:%M'))(o.reset_in(s, now))
for s, want in (("You've hit your 5-hour limit, resets 5:30pm (Europe/London), out of usage credits", '2026-12-28 17:30'), ("You've hit your 5-hour limit \u00b7 resets 5:30pm (Europe/London) \u00b7 out of usage credits", '2026-12-28 17:30'),
                ("You've hit your session limit \u00b7 resets 7pm (Europe/London)", '2026-12-28 19:00'),
                ("You've hit your weekly limit \u00b7 resets Jan 2, 9am (Europe/London)", '2027-01-02 09:00'), ("You've hit your weekly limit, resets Thu 5pm (Europe/London)", '2026-12-31 17:00'),
                ("You've hit your usage limit. Upgrade to Pro or try again at 8:10 PM.", '2026-12-28 20:10'), ("You've hit your usage limit. Try again at Jan 2nd, 2027 6:20 AM.", '2027-01-02 06:20'), ('try again in 2 hours 5 minutes', '2026-12-28 17:05'), ('Claude AI usage limit reached|1798479000', datetime.datetime.fromtimestamp(1798479000).strftime('%Y-%m-%d %H:%M')), ("You've hit your limit", None)):
    ok('time in: ' + s[:70], at(s) == want, at(s))
ok('time that has just gone by is now, not tomorrow', o.reset_in("You've hit your 5-hour limit, resets 5:30pm (Europe/London)", datetime.datetime(2026, 12, 28, 17, 30, 20).timestamp()) == int(datetime.datetime(2026, 12, 28, 17, 31, 20).timestamp()))

# ---- the main thing, in the project itself
for mode, word in (('five', '5-hour'), ('commas', '5-hour'), ('weekly', 'weekly'), ('event', 'weekly')):
    folder = fresh(mode, curly=mode == 'commas')
    w = hire('Sam')
    people = len(o.db['workers'])
    run(w)
    quiet()
    L = log()
    ok(mode + ': ChatGPT took over at once', who() == ['claude', 'codex'] and w['state'] == 'ready', (who(), told(w)))
    ok(mode + ': same folder, nobody new, no new room', L[1]['cwd'] == L[0]['cwd'] == str(folder) and len(o.db['workers']) == people and len(o.state()['projects']) == 1)
    ok(mode + ': both halves are there', len(list(folder.glob('half-*'))) == 1 and len(list(folder.glob('rest-*'))) == 1)
    ok(mode + ': told the job, what was said and what changed', all(x in L[1]['prompt'] for x in ('Make a game', 'I made the first half', 'half-', 'First look at what is already changed')), L[1]['prompt'][:1500])
    ok(mode + ': says so plainly', word + ' allowance has run out' in told(w) and 'ChatGPT has taken over' in told(w) and 'Claude is back' in told(w), told(w))
    ok(mode + ': still a Claude worker', w['tool'] == 'claude' and w['cover']['half'] and o.state()['out']['claude']['back'])
# afterwards
run(w, 'Second job')
quiet()
ok('while Claude is out, the next job goes straight to ChatGPT', who()[2:] == ['codex'] and 'resume' in log()[2]['args'], who())
o.db['limits']['claude']['until'] = time.time() - 1
plan()
run(w, 'Third job')
quiet()
L = log()
ok('once it is back, Claude does it and hears what ChatGPT did', who()[3:] == ['claude'] and 'ChatGPT stood in for you' in L[3]['prompt'] and 'ChatGPT finished it' in L[3]['prompt'] and 'Second job' in L[3]['prompt'], L[3]['prompt'][:900])
ok('Claude picks up its own chat again', '--resume' in L[3]['args'] and 'cover' not in w and 'covered' not in w)
run(w, 'Fourth job')
quiet()
ok('and is only told once', 'stood in for you' not in log()[4]['prompt'])

# ---- when it must not switch
for mode in ('fault', 'busy', 'signin'):
    fresh(mode)
    w = hire('Sam')
    run(w)
    quiet()
    ok('no switch for: ' + mode, who() == ['claude'] and w['state'] == 'stuck' and not o.db['limits'], (who(), told(w)))
fresh('slow')
w = hire('Sam')
run(w)
time.sleep(1)
with o.lock:
    o.act({'op': 'stop', 'id': w['id']})
quiet()
ok('no switch when he presses Stop', who() == ['claude'] and w['state'] == 'stopped', (who(), w['state']))
fresh('five', 'slow')
w = hire('Sam')
run(w)
end = time.time() + 15
while len(log()) < 2 and time.time() < end:
    time.sleep(.05)
with o.lock:
    o.act({'op': 'stop', 'id': w['id']})
quiet()
ok('Stop also stops ChatGPT', who() == ['claude', 'codex'] and w['state'] == 'stopped', (who(), w['state']))
for what, words in (('off', 'switched off'), ('missing', 'not on this PC'), ('signed-out', 'not signed in')):
    fresh('five')
    if what == 'off':
        o.act({'op': 'setup', 'cover': False})
    else:
        o.LINK['codex'] = {'state': what}
        o.TOOLS['codex'] = None if what == 'missing' else 'pretend-codex'
    w = hire('Sam')
    run(w)
    quiet()
    ok('no switch when ChatGPT is ' + what, who() == ['claude'] and w['state'] == 'stuck' and words in told(w) and 'Claude is back' in told(w), told(w))
    try:
        run(w, 'Again')
        ok('  and the next job is not started', False)
    except ValueError as e:
        ok('  and the next job is not started', words in str(e) and who() == ['claude'], e)

# ---- both out, and faults while standing in
fresh('five', 'out')
w = hire('Sam')
run(w)
quiet()
ok('both out: stops, says when each is back, no bouncing', who() == ['claude', 'codex'] and w['state'] == 'stuck' and 'both run out' in told(w) and 'Claude is back' in told(w) and 'The saved reset time is' in told(w), told(w))
try:
    run(w, 'Again')
    ok('both out: next job is not started', False)
except ValueError as e:
    ok('both out: next job is not started', 'Claude is back' in str(e) and 'The saved reset time is' in str(e), e)
fresh('five', 'fault')
w = hire('Sam')
run(w)
quiet()
ok('ChatGPT breaks while standing in: no bouncing', who() == ['claude', 'codex'] and w['state'] == 'stuck' and 'standing in' in told(w), told(w))
fresh('ok', 'out')
w = hire('Cody', 'codex')
run(w)
quiet()
ok('a ChatGPT worker who runs out is not given to Claude', who() == ['codex'] and 'The saved reset time is' in told(w), told(w))
fresh('silent')
w = hire('Sam')
run(w)
quiet()
ok('no time given: says so, tries again in an hour', who() == ['claude', 'codex'] and 'did not say when' in told(w) and 3000 < o.db['limits']['claude']['until'] - time.time() < 3700, told(w))
fresh('credits')
w = hire('Sam')
t0 = time.time()
run(w)
quiet()
ok('paid credits are never used: stopped at once, ChatGPT carries on', who() == ['claude', 'codex'] and time.time() - t0 < 20, who())
day = T / 'home' / '.codex' / 'sessions' / '2026' / '12' / '28'
day.mkdir(parents=True)
roll = day / 'rollout-x.jsonl'
roll.write_text(json.dumps({'timestamp': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'type':'event_msg', 'payload': {'type':'token_count','rate_limits': {'limit_id': 'codex', 'primary': {'used_percent': 100.0, 'resets_at': int(time.time()) + 7200}, 'secondary': {'used_percent': 40.0, 'resets_at': int(time.time()) + 90000}, 'credits': {'has_credits': True}}}}, separators=(',', ':')) + '\n')
fresh('five')
w = hire('Sam')
run(w)
quiet()
ok('ChatGPT with only paid credits left is not started', who() == ['claude'] and 'both run out' in told(w), (who(), told(w)))
roll.unlink()

# ---- what ChatGPT may do
def flags(edit, programs, kit=None):
    fresh('five')
    w = hire('Sam')
    if kit:
        w['job'] = kit
    run(w, edit=edit, programs=programs)
    quiet()
    a = log()[1]['args']
    return a, ' '.join(a), told(w)
a, s, t = flags(True, False)
ok('no "run programs": commands are off, only this folder, no internet', 'workspace-write' in a and '--disable shell_tool' in s and '--disable unified_exec' in s and 'office_looker' in s and 'network_access=false' in s and 'web_search="disabled"' in s and 'cannot run any either' in t, (s, t))
ok('none of his own extras', 'mcp_servers.pencil.enabled=false' in s and '--disable apps' in s and 'approval_policy="never"' in s and 'danger' not in s, s)
a, s, t = flags(True, True)
ok('with "run programs": may run them, inside the project', 'workspace-write' in a and 'shell_tool' not in s and 'cannot run' not in t, (s, t))
a, s, t = flags(False, True)
ok('looking only: read-only and no commands', 'read-only' in a and '--disable shell_tool' in s and 'only for looking' in t, (s, t))
tester = next(k for k, j in o.JOBS.items() if j['power'] == 'test')
a, s, t = flags(False, False, tester)
ok('a tester: can run the tests, cannot change files', 'read-only' in a and 'shell_tool' not in s and 'cannot change any files' in t, (s, t))
o.hands['pretend-codex', 'known'] = ''
a, s, t = flags(True, False)
ok('an older ChatGPT that cannot be held back: says so plainly', 'network_access=false' in s and 'cannot be stopped from running them' in t, t)
o.hands['pretend-codex', 'known'] = 'shell_tool  stable true\nunified_exec  stable true\napps  stable true\n'

# ---- two at once: the second one's own copy
folder = fresh({'First': 'slow', 'Second': 'five'})
a, b = hire('Ann'), hire('Bob')
run(a, 'First')
time.sleep(.5)
run(b, 'Second')
end = time.time() + 20
while time.time() < end:
    with o.lock:                                    # wait for the saving too
        if b['id'] not in o.jobs:
            break
    time.sleep(.05)
L = [x for x in log() if 'Second' in x['prompt']]
ok('own copy: ChatGPT carries on in the same copy', [x['tool'] for x in L] == ['claude', 'codex'] and L[0]['cwd'] == L[1]['cwd'] == b['copy'] and b.get('branch'), L and [x['cwd'] for x in L])
ok('own copy: both halves are saved for bringing in', {f.split('-')[0] for f in git(folder, 'diff', '--name-only', 'HEAD', b['branch']).splitlines()} == {'half', 'rest'})
ok('own copy: the other worker was left alone', a['id'] in o.jobs and a['state'] == 'working')

# ---- in line (no Git, so they take turns)
fresh({'First': 'five', 'Second': 'ok'}, {'First job': 'ok'}, saves=False)
a, b = hire('Ann'), hire('Bob')
run(a, 'First job')
run(b, 'Second job')
ok('in line: waits', b['state'] == 'queued')
quiet()
L = log()
ok('in line: first is finished by ChatGPT, then the second starts with ChatGPT', [(x['tool'], 'Second job' in x['prompt'].split('The job from your boss')[-1] and b['name'] in x['prompt']) for x in L][:2] == [('claude', False), ('codex', False)] and len(L) == 3 and L[2]['tool'] == 'codex' and 'Second job' in L[2]['prompt'] and b['state'] == 'ready', [(x['tool'], x['prompt'][:60]) for x in L])
ok('no Git: still told which files changed', 'half-' in L[1]['prompt'])

# ---- a team, with the limit in the middle of building
folder = fresh({'You are a builder': 'five'})
with o.lock:
    o.team_start({'project': 'p-1', 'task': 'Team job', 'tool': 'claude', 'builders': 2, 'checkers': 1, 'run': True})
end = time.time() + 40
while o.db['teams'][0]['phase'] not in ('done', 'stopped') and time.time() < end:
    time.sleep(.1)
quiet()
t = o.db['teams'][0]
ok('team: carries on to the end', t['phase'] == 'done' and t['verdict'] == 'passed', (t['phase'], t['trouble'], who()))
ok('team: planned by Claude, the rest by ChatGPT, nobody new', who()[0] == 'claude' and who()[-1] == 'codex' and len(o.db['workers']) == 3, who())
fresh('five', 'out')
with o.lock:
    o.team_start({'project': 'p-1', 'task': 'Team job', 'tool': 'claude', 'builders': 1, 'checkers': 1, 'run': True})
quiet()
time.sleep(.3)
t = o.db['teams'][0]
ok('team: both out, so it stops and says why', t['phase'] == 'stopped' and 'ran out of allowance' in t['trouble'], t['trouble'])

# ---- a meeting
fresh('ok')
w = hire('Sam')
run(w)
quiet()
plan('five')
with o.lock:
    o.act({'op': 'meeting', 'ids': [w['id']], 'kind': 'progress'})
time.sleep(.2)
quiet()
ok('meeting: ChatGPT answers instead', who() == ['claude', 'claude', 'codex'] and 'ChatGPT finished' in o.db['answers'][w['id']]['text'], (who(), o.db['answers']))

# ---- closing the office half way
fresh('five', 'slow')
w = hire('Sam')
run(w)
end = time.time() + 15
while len(log()) < 2 and time.time() < end:
    time.sleep(.05)
o.save()
saved = json.loads(o.STORE.read_text('utf8'))
ok('saved: the limit and who stood in are remembered', saved['limits']['claude']['until'] and saved['workers'][0]['cover'] and saved['workers'][0]['covered'])
fresh()
print('\n%d checks. %s' % (n[0], 'All good.' if not bad else 'WRONG: ' + '; '.join(bad)))
sys.stdout.flush()
os._exit(bool(bad))
