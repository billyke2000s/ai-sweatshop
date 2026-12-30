"""Exercise the real copy lifecycle with a disposable repository."""
import os, sys, tempfile, json, subprocess
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp).resolve()
    os.environ.update(OFFICE_HOME=tmp, OFFICE_DATA=str(root/'data'))
    import office as o
    p = root/'project'
    p.mkdir()
    g = o.git
    g(p,'init')
    g(p,'commit','--allow-empty','-m','base')
    w = dict(id='w-a', name='Alex', tool='codex', folder=str(p), notes=['keep'])
    job = dict(folder=str(p), edit=True, task='test')
    o.who_does = lambda tool: tool
    launch = o.launch
    o.launch = lambda worker,spec,where,tool: o.jobs.update({worker['id']:dict(spec,where=where)})
    o.jobs['main'] = dict(job,where=str(p))
    o.begin(w,job)
    a = Path(o.jobs.pop(w['id'])['where'])
    b = o.separate_copy(dict(id='w-b',name='Bob'),p)
    assert a != b and a != p
    # Both workers use the same filename. Keep both alive until both have written.
    script = ("import pathlib,sys; pathlib.Path('saved').write_text(sys.argv[1]); "
              "print('ready',flush=True); sys.stdin.readline()")
    def writer(folder, value):
        return subprocess.Popen([sys.executable,'-c',script,value],cwd=folder,
                                stdin=subprocess.PIPE,stdout=subprocess.PIPE,**o.QUIET)
    with writer(a,'mine') as one, writer(b,'other') as two:
        assert one.stdout.readline().strip()==two.stdout.readline().strip()==b'ready'
        one.communicate()
        two.communicate()
    assert (a/'saved').read_text()=='mine' and (b/'saved').read_text()=='other'
    assert not (p/'saved').exists()
    print('Simultaneous writers kept separate')
    g(a,'add','saved')
    g(a,'commit','-m','work')
    w.update(branch=w['copy_branch'],session='chat',session_in=str(a))
    o.jobs.clear()
    o.bring_in(w)
    assert not a.exists() and (p/'saved').read_text()=='mine'
    assert Path(w.get('session_in') or w['folder']) == p
    print('Joined, chat points back to project')
    try:
        subprocess.run([sys.executable,'-V'],cwd=a,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    except OSError as exc:
        print('Control using removed folder:',exc)
    else:
        raise AssertionError('Removed folder still accessible')
    o.TOOLS['codex']='pretend'
    o.codex_hands=lambda exe: []
    o.test_mouse=lambda pics: None
    def start(tool, cmd, where):
        assert cmd[cmd.index('-C')+1] == where == str(p)
        assert cmd[-3:] == ['resume','chat','-']
        out = subprocess.check_output([sys.executable,'-c','import os;print(os.getcwd())'],cwd=where,**o.QUIET)
        assert Path(os.fsdecode(out.strip())) == p
        raise Started
    class Started(Exception):
        pass
    o.set_going=start
    try:
        launch(w,dict(job,programs=True),str(p),'codex')
    except Started:
        print('Resumed chat targets existing project, process started there')
    else:
        raise AssertionError('No launch')
    o.jobs['main'] = dict(job,where=str(p))
    o.begin(w,job)
    a = Path(o.jobs.pop(w['id'])['where'])
    (a/'pending').write_text('pending')
    g(a,'add','pending')
    g(a,'commit','-m','pending')
    w['branch']=w['copy_branch']
    g(p,'worktree','remove',str(a))
    w=json.loads(json.dumps(w))
    o.begin(w,job)
    recovered=Path(o.jobs.pop(w['id'])['where'])
    print('Recovered pending file:',(recovered/'pending').exists())
    assert (recovered/'pending').read_text()=='pending'
    o.begin(w,job)
    assert Path(o.jobs.pop(w['id'])['where'])==recovered
    o.jobs.clear()
    o.bring_in(w)
    assert (p/'pending').exists() and w['notes']==['keep'] and w['session']=='chat'
    print('Repeated jobs, isolation, recovery and join passed')
