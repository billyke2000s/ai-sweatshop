"""Disposable real Git project and independent scripted provider processes using the actual office tools."""
import os,sys,tempfile,time,subprocess, json
from pathlib import Path
box=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
root=Path(box.name).resolve()/'Sample'
root.mkdir()
os.environ['OFFICE_DATA']=str(root.parent/'data')
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import office as o
o.test_mouse=lambda *a:None
o.apart=lambda cmd:cmd  # Only the disposable scripted provider; production isolation unchanged.
o.look_at=lambda *a:None
o.TOOLS.update(claude='pretend',codex=None)
o.db['projects'].append(dict(id='demo',folder=str(root),name='Sample',launch=''))
r,a,b=[o.new_worker('demo',n,'claude') for n in ('Robin','Ash','Bob')]
r.update(folder=str(root),role='builder')
a.update(folder=str(root).swapcase() if os.name=='nt' else str(root),role='checker')
b.update(folder=str(root),role='builder')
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
if 'You are a builder in a team' in prompt:
    req=dict(jsonrpc='2.0',id=1,method='tools/list')
    response=subprocess.check_output([c['command'],*c['args']],input=json.dumps(req).encode()+b'\n',timeout=20)
    schema=json.loads(response)['result']['tools'][0]['inputSchema']['properties']
    assert {'develop','hire'} <= set(schema['action']['enum']) and {'role','tool','name'} <= set(schema)
    assert 'Bob' in call('list')
    for i in range(24): assert 'Delivered' in call('message',to='Ash',text='Status note '+str(i))
    assert 'Already delivered' in call('message',to='Ash',text='Status note 0')
    for i in range(9): assert 'Hired' in call('hire',role='Specialty '+str(i),name='Specialist '+str(i),tool='claude',text='Own distinct specialty '+str(i))
    assert 'Existing specialist' in call('hire',role='Specialty 0',tool='claude',text='Duplicate role')
    reply=call('develop',to='Bob',text='Repair addition in sum.py')
    assert 'Requested' in reply,reply
    msg=call('wait');assert 'fixed addition' in msg,msg
    reply=call('hire',role='Formatter',name='Formatter',tool='claude',text='Own formatting code')
    assert 'Hired Formatter' in reply,reply
    reply=call('develop',to='Formatter',text='Add formatter.py')
    assert 'Requested' in reply,reply
    msg=call('wait');assert 'added formatter' in msg,msg
    Path('check.py').write_text('from sum import add\nfrom formatter import format_number\nassert format_number(add(2,3))=="5"\n')
    Path('progress.txt').write_text('0')
    result='PROOF: lead added combined check'
elif 'Independent develop request' in prompt:
    assert 'cannot' in call('develop',text='Loop')
    if 'Repair addition' in prompt:
        Path('sum.py').write_text('def add(a,b): return a+b\n')
        result='fixed addition'
    else:
        assert 'Your specialty: Formatter' in prompt
        Path('formatter.py').write_text('def format_number(n): return str(n)\n')
        result='added formatter'
elif 'The checkers found problems' in prompt:
    if Path('progress.txt').exists():
        count=int(Path('progress.txt').read_text())
        Path('progress.txt').write_text(str(count+1))
    result='PROOF: updated distinct repair progress'
else:
    assert 'combined working folder' in prompt
    assert test()==0
    count=int(Path('progress.txt').read_text())
    result='PROOF: ran check.py on combined project\n'+('VERDICT: PASS' if count>=3 else 'BUG: advance project progress\nVERDICT: FIX')
event('assistant',session_id=str(uuid.uuid4()),message={'content':[dict(type='text',text=result)]})
event('result',is_error=False,result=result)
""")
cmd=o.command
o.command=lambda *args,**kw:[sys.executable,str(stub),*cmd(*args,**kw)[1:]]
with o.lock:
    o.team_start(dict(project='demo',task='Check addition',director=True,tool='claude',builders=1,checkers=1,budget=None,parallel=None,hires=None,run=True,integrate=True,lead=r['id']))
t=o.db['teams'][0]
end=time.time()+75
while time.time()<end and t['phase'] not in ('done','stopped'):
    time.sleep(.2)
print(t['phase'],t['verdict'],t['trouble'],t['used'])
if t['verdict']!='passed':
    for w in (r,a):print(w['name'],w['notes'][-2:])
assert t['verdict']=='passed' and t['used']>8 and t['round']==3 and t['hires_left'] is None and t['budget'] is None and t['parallel'] is None and t['builders']==[r['id']]
subprocess.run([sys.executable,'-B','check.py'],cwd=root,check=True)
assert not o.git(root,'status','--porcelain')
print('Passed: >8 jobs, >8 hires, >20 messages, 3 repair rounds, duplicate protection, verified integration, no provider calls.')


# Same failed tree must stop instead of retrying forever, even if review wording varies.
original_send=o.send
o.send=lambda *args,**kw:None
t.update(phase='check',round=0,left=[a['id']],said={},failed_reviews=[],verdict='')
o.team_step(t['id'],a,True,'PROOF: test ran\nVERDICT: FIX')
assert t['phase']=='build' and t['round']==1
t.update(phase='check',left=[a['id']],said={})
o.team_step(t['id'],a,True,'PROOF: same tree, test still fails\nVERDICT: FIX')
assert t['phase']=='stopped' and 'without progress' in t['trouble']
o.send=original_send
# Prove the scheduler no longer rejects a fifth concurrent worker, using mock launches only.
t.update(phase='build',parallel=None,budget=None,hires_left=None)
o.separate_copy=lambda w,folder:Path(folder)
o.launch=lambda w,spec,where,tool:o.jobs.update({w['id']:dict(team=t['id'],spec=spec,folder=str(root),edit=True)})
for w in [x for x in o.db['workers'] if x.get('role')=='specialist'][:6]:
    o.begin(w,dict(director=True,team=t['id'],parent=r['id'],edit=True,programs=True,folder=str(root),task='Independent assignment'))
assert len(o.jobs)==6 and not o.waiting
o.jobs.clear()
print('Passed: same-tree failure stopped and six concurrent assignments accepted.')
