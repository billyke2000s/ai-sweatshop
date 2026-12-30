"""Opt-in smoke test with signed-in Claude workers in a disposable project."""
import os, sys, tempfile, time
from pathlib import Path
box=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
root=Path(box.name)/'sample'
root.mkdir()
os.environ['OFFICE_DATA']=str(root.parent/'data')
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import office as o
o.test_mouse=lambda *a:None
o.look_at=lambda *a:None
tool=sys.argv[1] if len(sys.argv)>1 else 'claude'
if tool=='claude': o.TOOLS['codex']=None
o.db['projects'].append(dict(id='demo',folder=str(root),name='Sample',launch=''))
r,a=[o.new_worker('demo',n,tool) for n in ('Robin','Ash')]
for w in [r,a]: w.update(folder=str(root))
(root/'sum.py').write_text('def add(a,b): return a-b\n')
(root/'check.py').write_text('from sum import add\nassert add(2,3)==5\n')
with o.lock:
    o.begin(r,dict(folder=str(root),reviewer=a['id'],reviewer_name='Ash',edit=True,programs=True,task='In this disposable sample use the colleagues tool to request action test from Ash with text "Run python check.py and explain the defect". Wait for the reply using wait. Then repair sum.py and rerun check.py. Do not change check.py. No external services.'))
end=time.time()+150
while o.jobs and time.time()<end:
    time.sleep(5)
    print([(w['name'],w['state'],len(o.steps.get(w['id'],[]))) for w in (r,a)])
with o.lock:
    for j in list(o.jobs.values()):
        j['stopped']=True
        o.kill(j['p'])
    for w in (r,a): print(w['name'],w['state'],str(w['notes'])[-350:])
    assert a['state']==r['state']=='ready' and r.get('visit') and 'a+b' in (root/'sum.py').read_text().replace(' ','')
