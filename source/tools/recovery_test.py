"""Check recovery, local planning and usage limits without any live services."""
import json, os, sys, tempfile
from pathlib import Path
from unittest.mock import patch

box = tempfile.TemporaryDirectory()
os.environ.update(OFFICE_DATA=box.name, OFFICE_HOME=box.name)
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import office as o
root = Path(box.name).resolve()/'studio'
root.mkdir()
o.BASE=root
o.git(root,'init','-q')
o.git(root,'config','office.saves','true')
file=root/'office.py'
file.write_text('x=1')
o.save_point(root,'first')
before=o.git(root,'rev-parse','HEAD')
file.write_text('x=')
w=o.new_worker('demo','Test','claude')
o.can_undo(w,root,before,'Change')
assert o.office_ok(['office.py'])
file.write_text('x=3')
assert not o.recover_build(w,before) and file.read_text()=='x=3'
file.write_text('x=')
assert o.recover_build(w,before) and file.read_text()=='x=1'
assert not o.recover_build(w,before)
print('Passed: bad office update restored once, intervening edits left alone.')

def refused(fn):
    try:
        fn()
    except ValueError:
        return
    raise AssertionError('Expected refusal')
with patch('http.client.HTTPConnection') as client:
    c=client.return_value
    c.getresponse.return_value.status=200
    c.getresponse.return_value.read.side_effect=[b'{"models":[{"name":"demo:1","size":50}]}',b'{"response":"Test the menu"}',b'{"models":[]}']
    b={'goal':'Change menu','model':'demo:1'}
    assert o.local_plan(b)['plan']=='Test the menu'
    client.assert_called_with('127.0.0.1',11434,timeout=60)
    refused(lambda:o.local_plan(b))
    refused(lambda:o.local_plan(dict(b,model='demo:cloud')))
    c.request.side_effect=TimeoutError()
    refused(lambda:o.local_plan(b))
print('Passed: local draft, missing model, cloud tag and timeout with simulated Ollama.')
seen={}
list(o.events('claude',[json.dumps(dict(type='result',total_cost_usd=1.23))],seen))
assert seen['cost']==1.23
t=dict(id='t',ceiling=1.2,spent=seen['cost'],parallel=1)
o.db['teams']=[t]
spec=dict(director=True,team='t',folder=str(root),edit=False)
refused(lambda:o.begin(w,spec))
t['spent']=0
with patch.object(o,'launch') as launch:
    o.begin(w,spec)
    assert launch.called and spec.get('metered')
print('Passed: reported cost read, next job blocked over limit and allowed below it.')
o.db['projects']=[dict(id='demo',folder=str(root))]
refused(lambda:o.github_review('demo'))
other=Path(box.name)/'another'
other.mkdir()
o.git(other,'init','-q')
o.git(other,'commit','--allow-empty','-qm','first')
o.db['projects'][0]['folder']=str(other)
t.update(project='demo',phase='done',verdict='passed')
with patch.object(o,'git',side_effect=(lambda original: lambda where,*a,**kw:'git@github.com:example/demo.git' if a[-1]=='remote.origin.url' else original(where,*a,**kw))(o.git)):
    info=o.github_review('demo')
    assert info['url']=='https://github.com/example/demo' and info['ready']
    (other/'new.txt').write_text('edit')
    assert not o.github_review('demo')['ready']
refused(lambda:o.github_review('demo'))
print('Passed: private office excluded, GitHub link from simulated address, pending edits block release link, absent remote refused.')
