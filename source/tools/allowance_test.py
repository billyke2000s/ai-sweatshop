"""Offline allowance tests. All logs and processes are test doubles."""
import datetime, io, json, os, sys, tempfile, threading, time
from pathlib import Path
from unittest.mock import patch, MagicMock

box=tempfile.TemporaryDirectory()
root=Path(box.name)
os.environ.update(OFFICE_DATA=str(root/'data'), OFFICE_HOME=str(root), CODEX_HOME=str(root/'codex'))
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import office as o
o.TOOLS['codex']='pretend'
o.hands['pretend']=[]
day=root/'codex/sessions/2026/12/30'
day.mkdir(parents=True)
now=time.time()
until=int(now+4800)
def event(at, allowed, used=40, bucket='codex'):
    limits=dict(limit_id=bucket,primary=dict(used_percent=used,resets_at=until),
                secondary=dict(used_percent=53,resets_at=until+1000),
                ordinary_usage_allowed=allowed,credits=dict(has_credits=True))
    return json.dumps(dict(timestamp=datetime.datetime.fromtimestamp(at,datetime.timezone.utc).isoformat(),
                           type='event_msg',payload=dict(type='token_count',rate_limits=limits)))
def block(at,reset=until):
    o.db['limits']['codex']=dict(at=at,until=reset,guess=False,kind='')
def finish():
    end=time.monotonic()+3
    while (o.checking_usage or o.LINK['codex'].get('testing')) and time.monotonic()<end:
        time.sleep(.01)
    assert not o.checking_usage and not o.LINK['codex'].get('testing')
def refused(fn):
    try: fn()
    except ValueError: return
    raise AssertionError('Expected refusal')

f=day/'rollout-a.jsonl'
block(now-50)
f.write_text('\n'.join([event(now-100,True),event(now-1,True,bucket='other'),event(now-1,True,'40'),
                        event(now-1,None),event(now+900,True),event(now-1,True).replace('event_msg','message'),'{bad']))
refused(lambda:o.who_does('codex'))
assert o.out('codex')['at']==now-50
g=day/'rollout-b.jsonl'
g.write_text(event(now-15,True))
f.touch()
assert o.who_does('codex')=='codex'
o.db=o.load()
assert not o.out('codex')
f.write_text(event(now-2,False,100))
assert o.out('codex')['paid'] and o.meter('a')==(until,True)
print('Passed: event order across files, malformed, unrelated, old, missing, future and paid-only reports.')
def process(lines):
    p=MagicMock()
    p.stdout=io.BytesIO(('\n'.join(map(json.dumps,lines))+'\n').encode())
    p.stdin=io.BytesIO() if 'id' in lines[0] else io.StringIO()
    p.wait.return_value=0
    return p
with patch.object(o.subprocess,'Popen',return_value=process([dict(type='item.completed',item=dict(type='agent_message',text='Hello')),dict(type='turn.completed')])):
    o.say_hello('codex')
    finish()
o.db=o.load()
assert o.meter('a')==(None,False)
assert not o.out('codex') and o.db['codexEvidence']>now-2, o.LINK['codex']
print('Passed: successful test without session saved, older meter did not reinstate rejection.')
block(time.time(),time.time()-1)
jobs=[]
for state in ('queued','working','ready','stopped'):
    w=o.new_worker('test',state,'codex')
    w['state']=state
    o.waiting.append((w['id'],dict(wake=until,wakeTool='codex',folder=str(root))))
    if state=='working': o.jobs[w['id']]=dict(tool='codex',edit=False)
with patch.object(o,'native_usage') as read:
    o.check_usage()
    read.assert_not_called()
o.jobs.clear()
with patch.object(o,'native_usage',return_value=None):
    o.check_usage()
    finish()
    assert o.out('codex')
gate=threading.Event()
def recovered():
    gate.wait(2)
    return dict(at=time.time(),allowed=True)
o.last_usage=-1e9
with patch.object(o,'native_usage',side_effect=recovered) as read, patch.object(o,'begin',side_effect=lambda w,j:jobs.append(w['name'])):
    o.act(dict(op='recheck_usage'))
    o.act(dict(op='recheck_usage'))
    gate.set()
    finish()
    o.next_in_line()
    refused(lambda:o.check_usage(True))
    assert read.call_count==1 and jobs==['queued'] and not o.out('codex')
print('Passed: busy skipped, expired without confirmation held, single flight, cooldown and exactly one eligible retry.')
for flag in [True,False,None]:
    response=dict(ordinaryUsageAllowed=flag,rateLimits=dict(limitId='codex',primary=dict(usedPercent=40,resetsAt=until)))
    with patch.object(o.subprocess,'Popen',return_value=process([dict(id=1,result={}),dict(id=2,result=response)])):
        sample=o.native_usage()
        assert (sample is None if flag is None else sample['allowed'] is flag)
print('Passed: provider status responses allowed, denied and unknown.')
base=datetime.datetime(2026,12,31,23,55,tzinfo=datetime.timezone.utc).timestamp()
assert o.reset_in('resets Jan 1, 2027 12:15am (UTC)',base)==base+1200
assert o.reset_in('resets Jan 1, 2027 5:45am (UTC+05:30)',base)==base+1200
assert o.reset_in('resets 3:85pm',base) is None
assert o.reset_in('resets Feb 30, 9am',base) is None
print('Passed: UTC midnight, year boundary and invalid dates.')
assert o.meter('a',time.time())==(None,False)
assert o.usage_sample(dict(limit_id='codex',primary=dict(used_percent=100,resets_at=until)),now,True)['allowed'] is False
assert o.usage_sample(dict(limit_id='codex',primary=dict(used_percent=10,resets_at=until)),now,None) is None
assert o.usage_sample(dict(limit_id='codex',primary=dict(used_percent=10,resets_at=until),spend_control_reached=True),now,True)['allowed'] is False
r=o.ran_out('codex',dict(session='a',error='Usage limit reached. Try again in 2 hours'))
assert abs(r['until']-time.time()-7200)<5
o.reconcile(o.usage_sample(dict(limit_id='codex'),now-120,False),'old')
assert not o.out('codex')
print('Passed: stale paid report ignored, full and spend-control restrictions retained, explicit rejection time respected.')
