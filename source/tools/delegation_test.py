"""Checks development delegation and specialist hiring without starting providers."""
import os, sys, tempfile
from pathlib import Path
box=tempfile.TemporaryDirectory()
os.environ['OFFICE_DATA']=box.name
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import office as o
o.TOOLS.update(claude='pretend',codex='pretend')
o.db['projects'].append(dict(id='p',name='Demo',folder=box.name,launch=''))
lead=o.new_worker('p','Lead','claude'); helper=o.new_worker('p','Helper','claude')
for w in (lead,helper): w['folder']=box.name
sent=[]
def start(w,spec):
    sent.append((w,spec))
    o.jobs[w['id']]=dict(spec=spec,team=spec['team'])
o.begin=start
t=dict(id='t',project='p',phase='build',parallel=2,budget=10,used=0,checkers=[],builders=[lead['id']],hires_left=1,tool='claude',log=[],requests={},director=True)
o.db['teams']=[t]
j={'folder':box.name,'where':box.name,'edit':True,'programs':True,'team':'t','director':True,'reviewer':helper['id'],'task':'Lead'}
o.jobs[lead['id']]={'p':None,'spec':j,'folder':box.name,'where':box.name,'edit':True,'stopped':False,'team':'t'}
job=o.jobs[lead['id']]
note=dict(action='message',to='Helper',text='Please review.')
assert 'No job started' in o.exchange(lead,job,note) and not sent
assert helper['told']==['Lead: Please review.']
assert 'Already delivered' in o.exchange(lead,job,note)
assert 'Job started' in o.exchange(lead,o.jobs[lead['id']],{'action':'develop','to':'Helper','text':'Implement the parser and run its tests.'})
assert sent[-1][0] is helper and sent[-1][1]['edit'] and sent[-1][1]['delegate_kind']=='develop'
assert 'running job inbox' in o.exchange(lead,job,dict(note,text='Update'))
assert 'worker busy' in o.exchange(lead,job,dict(note,action='help'))
assert len(sent)==1
o.jobs.pop(helper['id'])
o.dispatch_requests()
assert len(sent)==2 and not sent[-1][1]['edit']
o.jobs.pop(helper['id'])
def fail(w,spec): raise ValueError('Unavailable')
o.begin=fail
t['left']=[lead['id']]
assert 'Could not start' in o.exchange(lead,job,dict(note,action='test'))
assert 'Unavailable' in job['mail'][-1]['text']
print('Passed: idle note, duplicate, start, active inbox, queue, retry and failed start.')
o.requests_pending.clear(); o.jobs.clear(); o.db['workers']=[lead]
o.jobs[lead['id']]={'p':None,'spec':j,'folder':box.name,'where':box.name,'edit':True,'stopped':False,'team':'t'}
reply=o.exchange(lead,o.jobs[lead['id']],{'action':'hire','name':'Parser','role':'Parser specialist','tool':'claude','text':'Owns parsing and parser tests.'})
special=next(w for w in o.db['workers'] if w['name']=='Parser')
assert 'Hired Parser' in reply and special['specialty']=='Parser specialist' and t['hires_left']==0
o.jobs.clear()
print('Passed: delegated development starts an editing copy, and bounded specialist hiring preserves role and limit.')
# A desk permission is granted by the office, never by arguments from the worker.
o.LINK['claude']['state']='ready'
o.begin=start
lead['role']='checker'
spec=dict(edit=False,programs=False)
job=dict(spec=spec,edit=False,folder=box.name,where=box.name,stopped=False)
o.jobs[lead['id']]=job
def denied(reason,action='test'):
    before=len(sent),len(o.db['workers']),t['used']
    try:
        o.exchange(lead,job,dict(action=action,text='Run tests',independent=True,programs=True,edit=True))
    except ValueError as e:
        assert reason in str(e),e
        print('Blocked:',e)
    else: raise AssertionError(reason)
    assert before==(len(sent),len(o.db['workers']),t['used'])
denied('boss')
spec['independent']=True
denied('Read-only','develop')
denied('managing','hire')
spec['parent']='other'
denied('delegated')
del spec['parent']
special['state']='queued'
denied('May I hire')
assert 'May I hire' in lead['notes'][-1]
job['team']='t'
t.update(phase='check',checkers=[lead['id']],builders=[],programs=False)
denied('Programs')
t.update(programs=True,ceiling=1)
denied('spending cap')
t.update(ceiling=0,budget=t['used'])
denied('job limit')
t.update(budget=10,parallel=1)
denied('slots')
t.update(parallel=2)
denied('Hiring limit')
o.jobs.clear()
