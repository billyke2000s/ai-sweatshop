"""Letting a phone in from the menu.  python source/tools/phone_test.py
The pretend phone comes in on 127.0.0.2, so nothing is opened to the real network and Windows asks nothing."""
import http.client, json, os, sys, tempfile, threading
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
sys.stdout.reconfigure(encoding='utf8')
box = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ.update(OFFICE_DATA=str(Path(box.name) / 'data'), OFFICE_HOME=box.name, CODEX_HOME=box.name)
sys.path.insert(0, str(BASE))
import office as o
bad = []
def ok(what, true):
    print(('good  ' if true else 'BAD   ') + what)
    if not true:
        bad.append(what)
def ask(at, path='/state', cookie='', body=None):
    c = http.client.HTTPConnection(at, timeout=5)
    try:
        head = {'Cookie': cookie} if cookie else {}
        if body is not None:
            head.update({'X-Office': '1', 'Origin': 'http://' + at})
        c.request('POST' if body is not None else 'GET', path, json.dumps(body) if body is not None else None, head)
        r = c.getresponse()
        return r.status, r.getheader('Set-Cookie') or '', r.read()
    except OSError:
        return 0, '', b''
    finally:
        c.close()

pc_door = o.Server(('127.0.0.1', 0), o.Handler)
o.office_port = pc_door.server_address[1]
pc = '127.0.0.1:%d' % o.office_port
o.here = {pc}
threading.Thread(target=pc_door.serve_forever, daemon=True).start()
o.lan_address = lambda: '127.0.0.2'
switch = lambda on: ask(pc, '/action', body={'op': 'phone', 'on': on})[0]

ok('off to start with', not o.PHONE and json.loads(ask(pc)[2])['phone'] == '' and ask('127.0.0.2:%d' % o.office_port)[0] == 0)
ok('the PC can turn it on', switch(True) == 200 and o.PHONE)
phone, key = o.lan, o.KEY
ok('the PC is shown the address', json.loads(ask(pc)[2])['phone'] == o.phone_url)
ok('a phone without the key is refused', ask(phone)[0] == 403 and ask(phone, '/?key=wrong')[0] == 403)
code, cookie, _ = ask(phone, '/?key=' + key)
cookie = cookie.split(';')[0]
ok('a phone with the key gets in', code == 303 and ask(phone, cookie=cookie)[0] == 200)
ok('a phone cannot use the switch', ask(phone, '/action', cookie, {'op': 'phone', 'on': False})[0] == 400 and o.PHONE)
ok('off again shuts the door', switch(False) == 200 and ask(phone, cookie=cookie)[0] == 0)
ok('on again needs the new key', switch(True) == 200 and o.KEY != key and ask(o.lan, cookie=cookie)[0] == 403 and ask(o.lan, '/?key=' + key)[0] == 403)
o.lan_address = lambda: '127.0.0.1'
ok('no network says so and stays off', switch(True) == 400 and not o.PHONE)
print('ALL GOOD' if not bad else 'WRONG: ' + '; '.join(bad))
sys.stdout.flush()
os._exit(bool(bad))
