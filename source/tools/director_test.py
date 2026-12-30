"""Director workflow with simulated workers and disposable storage."""
import os, sys, tempfile
from pathlib import Path
box = tempfile.TemporaryDirectory()
os.environ.update(OFFICE_DATA=box.name, OFFICE_HOME=box.name)
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
import office as o
o.TOOLS['codex'] = 'pretend'
real_begin, real_root = o.begin, o.repo_root
o.repo_root = lambda path: Path(path)
o.db['projects'].append(dict(id='p', name='Example', folder=box.name, launch=''))
b = dict(project='p', task='Check search', director=True, tool='codex', builders=1, checkers=1, budget=5, parallel=1, hires=0)
def rejected(fn):
    try:
        fn()
    except ValueError:
        return
    raise AssertionError('Expected a refusal')
rejected(lambda:o.team_start(b))
assert not o.db['workers']
r = o.new_worker('p','Robin','codex')
a = o.new_worker('p','Ash','codex')
sent = []
o.begin = lambda w,job: sent.append((w['name'],job))
t = o.team_of(o.team_start(b)['id'])
rejected(lambda:o.team_start(b))
def finish(w, answer):
    assert sent[-1][0] == w['name']
    o.team_step(t['id'],w,True,answer)
finish(r,'PART: Search')
finish(r,'TEST: Ash | Check empty results')
assert 'Check empty results' in sent[-1][1]['task'] and not sent[-1][1]['edit']
finish(a,'BUG: Blank page\nVERDICT: FIX')
assert 'Blank page' in sent[-1][1]['task']
finish(r,'PROOF: Search passed')
finish(a,'PROOF: Tested search again\nVERDICT: PASS')
assert t['verdict']=='passed' and t['used']==5 and len(t['log'])==5
t = o.team_of(o.team_start(dict(b,budget=3))['id'])
finish(r,'PART: Search')
finish(r,'Done')
finish(a,'VERDICT: PASS')
assert t['phase']=='stopped' and t['used']==3
rejected(lambda:o.act(dict(op='pause_company',paused=True)))
o.act(dict(op='pause_company',paused=True), True)
rejected(lambda:o.team_start(b))
o.act(dict(op='pause_company',paused=False), True)
print('Passed: hiring cap, reuse, duplicate start, named test request, issue, repair, review, budget, PC pause.')
job = dict(spec={'reviewer':a['id']},folder=box.name)
o.hand_off(r,job,'REVIEW: Check pagination')
assert sent[-1][0]=='Ash' and 'pagination' in sent[-1][1]['task'] and not sent[-1][1]['edit']
a['state']='queued'
n=len(sent)
o.hand_off(r,job,'REVIEW: Check pagination')
assert len(sent)==n and 'not started' in r['notes'][-1]
print('Passed: independent review, busy colleague, no pass without evidence.')
o.begin, o.repo_root = real_begin, real_root
root = Path(box.name)/'demo'
root.mkdir()
o.git(root,'init','-q')
(root/'example.txt').write_text('original')
o.git(root,'add','example.txt')
o.git(root,'commit','-qm','Initial')
def launched(w, spec, where, tool):
    assert Path(where).resolve() != root.resolve()
    (Path(where)/'example.txt').write_text('changed')
    o.jobs[w['id']] = dict(spec,where=where)
o.launch = launched
t.update(phase='build')
work = dict(director=True,team=t['id'],folder=str(root),edit=True,task='Edit example')
o.begin(r,work)
o.begin(a,work)
assert a['state']=='queued' and len(o.waiting)==1
o.jobs.clear()
o.next_in_line()
assert a['id'] in o.jobs and not o.waiting
assert a['copy']!=r['copy'] and (root/'example.txt').read_text()=='original'
o.jobs.clear()
for w in (a,r):
    o.drop_copy(w)
print('Passed: two real separate copies, one slot, queue, original file unchanged.')
issue=o.project('p')['issues'][0]
assert issue['owner']=='Robin' and issue['reporter']=='Ash'
for closed in (True,True,False):
    o.act(dict(op='issue_status',project='p',id=issue['id'],closed=closed))
    assert issue['closed']==closed
print('Passed: issue assignment, close, duplicate close and reopen.')
o.begin = lambda w,spec: sent.append((w['name'],spec))
r['state']='queued'
retry=dict(work,wake=o.time.time()+3600)
o.waiting.append((r['id'],retry))
n=len(sent)
o.next_in_line()
assert len(sent)==n and o.waiting
retry['wake']=0
o.next_in_line()
o.next_in_line()
assert len(sent)==n+1 and not o.waiting
print('Passed: delayed job waits and restarts once after reset.')
