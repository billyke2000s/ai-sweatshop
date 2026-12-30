"""Disposable real Git project and independent scripted provider processes using the actual office tools."""
import os,sys,tempfile,time,subprocess, json
from pathlib import Path
box=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
root=Path(box.name).resolve()/'Sample'
root.mkdir()
os.environ['OFFICE_DATA']=str(root.parent/'data')
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import office as o
o.LINK['claude']['state']='ready'
o.test_mouse=lambda *a:None
o.look_at=lambda *a:None
o.TOOLS.update(claude='pretend',codex=None)
o.db['projects'].append(dict(id='demo',folder=str(root),name='Sample',launch=''))
r,a=[o.new_worker('demo',n,'claude') for n in ('Robin','Ash')]
r.update(folder=str(root),role='builder')
a.update(folder=str(root).swapcase() if os.name=='nt' else str(root),role='checker')
assert o.available_reviewer(r,a['id'],str(root/'sub'/'..')) is a
try: o.available_reviewer(r,a['id'],str(root.parent))
except ValueError: pass
else: raise AssertionError('wrong project')
print('Folder comparison passed',os.name)
(root/'sum.py').write_text('def add(a,b): return a-b\n')
(root/'check.py').write_text('from sum import add\nassert add(2,3)==5\n')
o.git(root,'init','-q')
o.git(root,'add','.')
o.git(root,'commit','-qm','first')
stub=root.parent/'provider.py'
stub.write_text(r"""
import sys,subprocess,json,uuid
from pathlib import Path
prompt=sys.stdin.read()
args=sys.argv
c=json.loads(args[args.index('--mcp-config')+1])['mcpServers']['office-team']
def call(action,**kw):
    req=dict(jsonrpc='2.0',id=1,method='tools/call',params=dict(name='colleagues',arguments=dict(action=action,**kw)))
    response=subprocess.check_output([c['command'],*c['args']],input=json.dumps(req).encode()+b'\n',timeout=20)
    return json.loads(response)['result']['content'][0]['text']
def event(t,**kw):
    print(json.dumps(dict(type=t,**kw)),flush=True)
def test():
    event('assistant',message={'content':[dict(type='tool_use',id='run',name='Bash',input={'command':'python check.py'})]})
    code=subprocess.run([sys.executable,'-B','check.py'],capture_output=True).returncode
    event('user',message={'content':[dict(type='tool_result',tool_use_id='run',is_error=bool(code))]})
    return code
if 'Independent test request' not in prompt and ('You are a checker in a team' in prompt or 'Desk handoff' in prompt):
    reply=call('test',text='Run check.py independently')
    assert 'Requested Taylor' in reply,reply
    msg=call('wait')
    assert 'Taylor (ready): passed' in msg,msg
    assert 'already used' in call('test',text='Repeat')
    if 'Desk handoff' in prompt:
        result='Desk received '+msg
    else:
        assert 'combined working folder' in prompt
        assert test()==0
        result='PROOF: ran check.py and received '+msg+'\nVERDICT: PASS'
elif 'You lead a team' in prompt:
    result='PART: repair addition'
elif 'You are a builder in a team' in prompt:
    assert 'Ash' in call('list')
    for kind,expected in [('help','subtract'),('test','failed'),('test','passed')]:
        reply=call(kind,to='Ash',text='Inspect addition' if kind=='help' else 'Run check.py')
        assert 'Requested' in reply,reply
        msg=call('wait')
        assert expected in msg,msg
        if expected=='failed': Path('sum.py').write_text('def add(a,b): return a+b\n')
    result='PROOF: retested addition'
elif 'Independent help request' in prompt:
    assert 'a-b' in Path('sum.py').read_text()
    assert 'cannot' in call('help',text='Loop')
    result='The function subtracts.'
elif 'Independent test request' in prompt:
    result='failed' if test() else 'passed'
else:
    assert 'combined working folder' in prompt
    assert test()==0
    result='PROOF: ran check.py on combined project\nVERDICT: PASS'
event('assistant',session_id=str(uuid.uuid4()),message={'content':[dict(type='text',text=result)]})
event('result',is_error=False,result=result)
""")
cmd=o.command
o.command=lambda *args,**kw:[sys.executable,str(stub),*cmd(*args,**kw)[1:]]
with o.lock:
    o.team_start(dict(project='demo',task='Check addition',director=True,tool='claude',builders=1,checkers=1,budget=8,parallel=2,hires=0,run=True,integrate=True))
    tester=o.new_worker('demo','Taylor','claude')
    tester.update(folder=str(root),role='checker')
t=o.db['teams'][0]
end=time.time()+75
while time.time()<end and t['phase'] not in ('done','stopped'):
    time.sleep(.2)
print(t['phase'],t['verdict'],t['trouble'],t['used'])
if t['verdict']!='passed':
    for w in (r,a):print(w['name'],w['notes'][-2:])
assert t['verdict']=='passed' and t['used']==7
subprocess.run([sys.executable,'-B','check.py'],cwd=root,check=True)
assert not o.git(root,'status','--porcelain')
print('Passed: live tool requests, help, blocked loop, failing test, repair, retest, combined verification and automatic integration.')

with o.lock:
    r['state']='queued'
    o.act(dict(op='run',id=a['id'],task='Desk handoff',independent=True),True)
    spec=o.jobs[a['id']]['spec']
    assert not spec['edit'] and not spec['programs'] and not spec['tests']
end=time.time()+30
while o.jobs and time.time()<end: time.sleep(.1)
assert not o.jobs and 'Desk received Taylor (ready): passed' in a['notes'][-1],a['notes'][-2:]
print(a['notes'][-1])
r['state']='ready'

# Two independent branches make a working pair only when combined.
def change(w,name,body):
    dest=o.separate_copy(w,str(root))
    (dest/name).write_text(body)
    o.git(dest,'add',name)
    o.git(dest,'commit','-qm',name)
    w['branch']=w['copy_branch']
    return dest
b=o.new_worker('demo','Second','claude')
t.update(builders=[r['id'],b['id']],parts=['lib','client'])
change(r,'value.py','answer=42')
change(b,'read.py','from value import answer\nassert answer==42')
combined=o.stage_team(t,[r,b])
subprocess.run([sys.executable,'-B','read.py'],cwd=combined,check=True)
assert not (root/'value.py').exists()
o.promote_team(t)
o.clear_stage(t)
subprocess.run([sys.executable,'-B','read.py'],cwd=root,check=True)
print('Passed: two independent changes tested together before integration.')
x=change(r,'value.py','answer=1')
y=change(b,'value.py','answer=2')
try: o.stage_team(t,[r,b])
except RuntimeError: pass
else: raise AssertionError('Conflict should block integration')
assert (x/'value.py').read_text()=='answer=1' and (y/'value.py').read_text()=='answer=2'
assert (root/'value.py').read_text()=='answer=42'
print('Passed: conflict preserved both copies and main.')
o.drop_copy(b)
t.update(builders=[r['id']],parts=['lib'])
o.stage_team(t,[r])
o.BASE=root
o.office_ok=lambda changed:'broken update'
o.rebuild=lambda folder:''
try: o.promote_team(t)
except ValueError: pass
else: raise AssertionError('Broken update accepted')
assert (root/'value.py').read_text()=='answer=42' and (x/'value.py').read_text()=='answer=1'
print('Passed: simulated failed build rolled back, worker copy preserved.')
o.clear_stage(t)
o.drop_copy(r)
