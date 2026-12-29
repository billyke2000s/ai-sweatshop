"""Obskyra Studio helper. Serves the office and connects it to Codex and Claude Code.

Runs on this computer only. Uses nothing outside Python's standard library, apart
from the optional 'zstandard' package that reads older, compressed Codex chats.
"""
import atexit, base64, collections, contextlib, datetime, hashlib, http.server, io, json, os, pathlib, re, secrets, shutil, signal, socket, subprocess, sys, tempfile, threading, time, urllib.parse, webbrowser, zipfile, zoneinfo

Path = pathlib.Path
VERSION = '8.12'
BASE = Path(__file__).resolve().parent
DATA = Path(os.environ.get('OFFICE_DATA') or BASE / 'office-data')
STORE, PICS = DATA / 'office.json', DATA / 'pictures'
WINDOWS = os.name == 'nt'
HOME = Path(os.environ.get('OFFICE_HOME') or Path.home())
PHONE = False                                       # off every time the office opens. let_phone() changes it, from the menu
MAX_ROOM, DAYS, MAX_CHATS, MAX_FILES = 8, 90, 40, 400
sys.path.insert(0, str(DATA / 'libs'))
PICS.mkdir(parents=True, exist_ok=True)
lock = threading.RLock()

# ---------------------------------------------------------------- saved state
def blank():
    return {'projects': [], 'workers': [], 'hidden': [], 'own': [], 'answers': {}, 'setup': {}, 'teams': [], 'limits': {}}

def load():
    if not STORE.exists():
        return blank()
    try:
        return {**blank(), **json.loads(STORE.read_text('utf8'))}
    except (ValueError, OSError):
        # Never overwrite a file we could not read.
        STORE.replace(STORE.with_name('office-unreadable-%d.json' % time.time()))
        return blank()

db = load()
for w in db['workers']:
    if w['state'] in ('working', 'queued'):
        w['state'], w['why'] = 'stopped', ''
for t in db['teams']:
    if t['phase'] in ('plan', 'build', 'check'):
        t.update(phase='stopped', trouble='The office was closed while they were working.')

def save():
    tmp = STORE.with_suffix('.tmp')
    tmp.write_text(json.dumps(db, indent=1), 'utf8')
    tmp.replace(STORE)

def project(pid):
    p = next((p for p in db['projects'] if p['id'] == pid), None)
    if not p:
        raise ValueError('That project is no longer here')
    return p

def worker(wid):
    w = next((w for w in db['workers'] if w['id'] == wid), None)
    if not w:
        raise ValueError('They no longer work here')
    return w

def folder_of(text, needed=True):
    text = (text or '').strip().strip('"')
    if not text:
        if needed:
            raise ValueError('Tell me which folder the project is in')
        return ''
    p = Path(text).expanduser()
    if not p.is_absolute() or not p.is_dir():
        raise ValueError('I cannot find that folder. Copy the full address from File Explorer.')
    return str(p.resolve())

# ---------------------------------------------------------------- command-line tools
def find_tool(name):
    """Looks everywhere the installers put it, and last of all inside the Claude desktop app."""
    extra = [HOME / '.local' / 'bin', HOME / '.codex' / 'bin', HOME / '.bun' / 'bin', HOME / '.claude' / 'local']
    roaming, local = os.environ.get('APPDATA'), os.environ.get('LOCALAPPDATA')
    if roaming:
        extra.append(Path(roaming) / 'npm')
    if local:
        extra += [Path(local) / 'Microsoft' / 'WinGet' / 'Links', Path(local) / 'pnpm']
    for d in [*os.environ.get('PATH', '').split(os.pathsep), *map(str, extra)]:
        hit = shutil.which(name, path=d) if d else None
        # Some versions of the Claude desktop app answer to the name "claude". That opens the app, it cannot do jobs.
        if hit and not (name == 'claude' and 'windowsapps' in hit.lower()):
            return hit
    if name == 'claude':                            # the desktop app keeps its own copy in a numbered folder
        spots = []
        for root in filter(None, [roaming and Path(roaming) / 'Claude' / 'claude-code', *(Path(local).glob('Packages/Claude_*/LocalCache/Roaming/Claude/claude-code') if local else [])]):
            with contextlib.suppress(OSError):
                spots += [f for f in root.glob('*/claude' + ('.exe' if WINDOWS else '')) if f.is_file()]
        if spots:
            return str(max(spots, key=lambda f: [int(x) for x in re.findall(r'\d+', f.parent.name)]))
    return None

TOOLS = {n: find_tool(n) for n in ('codex', 'claude')}
signing_in = {}
LABELS = {'codex': 'Codex', 'claude': 'Claude'}
# What we know about each tool: missing, checking, signed-out, ready, or unsure
LINK = {n: {'state': 'checking' if TOOLS[n] else 'missing'} for n in TOOLS}
def look_again():
    """Codex or Claude Code may be installed, moved or updated while the office is open."""
    for n in TOOLS:
        if TOOLS[n] and Path(TOOLS[n]).exists():
            gap = 6 if time.time() - signing_in.get(n, 0) < 900 else 180
            if LINK[n]['state'] in ('signed-out', 'unsure') and time.time() - LINK[n].get('at', 0) > gap:
                check(n)                            # they may have signed in since
            continue
        TOOLS[n] = find_tool(n)
        if not TOOLS[n]:
            LINK[n] = {'state': 'missing'}
            continue
        check(n)

def give_home_to_claude():
    with lock:                                      # nobody has worked in the office's own room yet, so Claude can have it
        for w in db['workers']:
            if w['project'] == db.get('home_room') and w['tool'] == 'codex' and not w['stamp'] and w['state'] == 'idle':
                w['tool'] = 'claude'
                save()

def clean_env():
    return {k: v for k, v in os.environ.items() if k not in ('CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT')}

SIGN_IN = re.compile(r'not logged in|please run /login|codex login|claude auth login|invalid api key|authentication_error|oauth token|refresh token|log ?in again|sign ?in again|\b401\b', re.I)
def plain_fault(tool, words):
    """Says what went wrong in ordinary words, and keeps the original underneath."""
    if SIGN_IN.search(words or ''):
        LINK[tool] = {**LINK[tool], 'state': 'signed-out', 'at': time.time()}
        return '%s is not signed in on this PC. Open the menu and pick %s under Connected. (%s)' % (LABELS[tool], 'ChatGPT' if tool == 'codex' else 'Claude', words[:160])
    return words

def check(tool):
    """Asks the tool itself whether it is signed in. This does not use any allowance."""
    exe = TOOLS.get(tool)
    if not exe:
        LINK[tool] = {'state': 'missing'}
        return
    def ask_it():
        keep = {k: LINK[tool][k] for k in ('said', 'took') if k in LINK[tool]}
        app = 'app' if tool == 'claude' and 'claude-code' in Path(exe).parts else 'own'
        try:
            r = subprocess.run([exe, 'auth', 'status'] if tool == 'claude' else [exe, 'login', 'status'], capture_output=True, text=True, encoding='utf8', errors='replace', timeout=40, stdin=subprocess.DEVNULL, env=clean_env(), **QUIET)
            words = (r.stdout + r.stderr).strip()
            if not r.returncode:
                found = {'state': 'ready', **keep}
            elif r.returncode == 1 and re.search(r'not logged in|"loggedIn"\s*:\s*false', words, re.I):
                found = {'state': 'signed-out'}
            else:
                found = {'state': 'unsure', 'why': words[-300:] or 'It stopped with code %s' % r.returncode}
        except subprocess.TimeoutExpired:
            found = {'state': 'unsure', 'why': 'It did not answer in 40 seconds.'}
        except OSError as e:
            found = {'state': 'unsure', 'why': 'Windows would not start it: %s' % e}
        LINK[tool] = {**found, 'from': app, 'at': time.time()}
        if tool == 'claude' and found['state'] == 'ready':
            give_home_to_claude()
    if LINK[tool].get('busy'):
        return
    LINK[tool] = {**LINK[tool], 'busy': True, 'state': LINK[tool]['state'] if LINK[tool]['state'] != 'missing' else 'checking'}
    threading.Thread(target=ask_it, daemon=True).start()

def say_hello(tool):
    """One tiny real message, start to finish, so you know jobs will work."""
    def go():
        began, seen, last = time.time(), {}, ''
        p = None
        try:
            p = subprocess.Popen(command(tool, False, False, None, False, PICS), cwd=str(DATA), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace', env=clean_env(), **QUIET)
            asking['hello-' + tool] = p
            threading.Timer(150, lambda: kill(p)).start()
            threading.Thread(target=feed, args=(p, 'This is a connection test. Do not use any tools. Reply with one short, cheerful sentence that says hello to your new boss.'), daemon=True).start()
            for words in events(tool, p.stdout, seen, p=p):
                last = words
            code = p.wait()
            if last and not code and not seen.get('error'):
                LINK[tool] = {**LINK[tool], 'state': 'ready', 'said': last.strip()[:240], 'took': round(time.time() - began), 'at': time.time()}
                LINK[tool].pop('fault', None)
                with lock:
                    db['limits'].pop(tool, None)
            else:
                spent = ran_out(tool, seen)
                if spent:
                    with lock:
                        db['limits'][tool] = spent
                        seen['error'] = out_words(tool) + ' ' + back(tool)
                LINK[tool] = {**LINK[tool], 'fault': plain_fault(tool, seen.get('error') or seen.get('tail') or 'It stopped without saying why.')}
        except (OSError, ValueError) as e:
            LINK[tool] = {**LINK[tool], 'fault': str(e)}
        finally:
            asking.pop('hello-' + tool, None)
            LINK[tool] = {k: v for k, v in LINK[tool].items() if k != 'testing'}
            if seen.get('session'):
                with lock:
                    remember(seen['session'])       # do not give the test its own desk
                    save()
    LINK[tool] = {k: v for k, v in {**LINK[tool], 'testing': True}.items() if k not in ('said', 'fault', 'took')}
    threading.Thread(target=go, daemon=True).start()

QUIET = {'creationflags': subprocess.CREATE_NO_WINDOW} if WINDOWS else {'start_new_session': True}

def apart(cmd):
    """Puts a program in a place of its own, so nothing it opens can reach the owner's mouse, keyboard or screen. See apart.py."""
    return [sys.executable, '-I', str(BASE / 'apart.py'), *cmd] if WINDOWS and cmd else cmd

def set_going(tool, cmd, where):
    """Starts Claude or Codex. the owner's own programs come first, so whatever a worker runs waits its turn.
    Codex cannot start its own sandbox when it is set apart, so for Codex only the test browser is (see launch)."""
    calm = {'creationflags': subprocess.CREATE_NO_WINDOW | subprocess.BELOW_NORMAL_PRIORITY_CLASS} if WINDOWS else QUIET
    return subprocess.Popen(cmd if tool == 'codex' else apart(cmd), cwd=where, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace', env=clean_env(), **calm)

# A worker must never take over the mouse, the keyboard or the windows on the owner's screen
HANDS_OFF = ['mcp__computer-use', 'mcp__Claude_Browser', 'mcp__claude-in-chrome', 'mcp__remote-devices']

hands = {}
def codex_hands(exe):
    """Codex can drive the mouse and Chrome through its plug-ins. That is switched off for office jobs only; his own Codex settings are not touched."""
    if exe not in hands:
        off, known, conf = [], '', ''
        with contextlib.suppress(OSError, subprocess.SubprocessError):
            known = subprocess.run([exe, 'features', 'list'], capture_output=True, text=True, encoding='utf8', errors='replace', timeout=20, env=clean_env(), **QUIET).stdout
        with contextlib.suppress(OSError):
            conf = (Path(os.environ.get('CODEX_HOME') or HOME / '.codex') / 'config.toml').read_text('utf8', errors='replace')
        for f in ('computer_use', 'plugins'):
            if re.search(r'(?m)^%s\s' % f, known):
                off += ['--disable', f]
        if '[mcp_servers.node_repl]' in conf:
            off += ['-c', 'mcp_servers.node_repl.enabled=false']
        if not known:
            return off                              # it did not answer, so ask again next time
        hands[exe], hands[exe, 'known'], hands[exe, 'conf'] = off, known, conf
    return hands[exe]

def covering_codex(exe):
    """When ChatGPT stands in for Claude it gets none of the owner's own Codex extras, and it can never ask to step outside its limits."""
    codex_hands(exe)
    known, conf = hands.get((exe, 'known'), ''), hands.get((exe, 'conf'), '')
    c = ['-c', 'approval_policy="never"']
    for f in ('apps', 'browser_use', 'browser_use_external', 'in_app_browser'):
        if re.search(r'(?m)^%s\s' % f, known):
            c += ['--disable', f]
    for n in sorted(set(re.findall(r'(?m)^\[mcp_servers\.([\w-]+)\]', conf))):
        c += ['-c', 'mcp_servers.%s.enabled=false' % n]
    return c

LOOKER = BASE / 'looker.py'
def strict_codex(exe, where, pics=None, also=()):
    """For a job without "run programs". Codex reads files by running commands, so commands go and looker.py reads for it.
    Returns the settings and whether they really take commands away. If not, it stays in its sandbox without the internet."""
    codex_hands(exe)
    c = []
    for k in ('network_access=false', 'exclude_tmpdir_env_var=true', 'exclude_slash_tmp=true'):
        c += ['-c', 'sandbox_workspace_write.' + k]
    if not re.search(r'(?m)^shell_tool\s', hands.get((exe, 'known'), '')) or not LOOKER.is_file():
        return c, False
    for f in ('shell_tool', 'unified_exec'):
        if re.search(r'(?m)^%s\s' % f, hands[exe, 'known']):
            c += ['--disable', f]
    for k, v in (('command', sys.executable), ('args', [str(LOOKER), str(where)] + [str(d) for d in ([pics] if pics else []) + list(also)]), ('default_tools_approval_mode', 'approve')):
        c += ['-c', 'mcp_servers.office_looker.%s=%s' % (k, json.dumps(v))]
    return c, True

# ---------------------------------------------------------------- the test browser
# A hidden browser with a mouse of its own, so work can be tried out by hand without going near the owner's mouse.
# It is Microsoft's Playwright MCP, kept in mouse/. 'Add test mouse.cmd' puts it back if it is lost.
MOUSE_KIT = BASE / 'mouse' / 'node_modules' / '@playwright' / 'mcp' / 'cli.js'
def node():
    return find_tool('node')

def browser_kind():
    spots = [Path(r) for r in filter(None, map(os.environ.get, ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA')))]
    if any((d / 'Google/Chrome/Application/chrome.exe').is_file() for d in spots) or shutil.which('google-chrome'):
        return 'chrome'
    if any((d / 'Microsoft/Edge/Application/msedge.exe').is_file() for d in spots) or shutil.which('microsoft-edge'):
        return 'msedge'

def test_mouse(pics):
    """The command that starts the test browser for one worker, or None if it cannot run here."""
    exe, kind = node(), browser_kind()
    if not (exe and kind and MOUSE_KIT.is_file()):
        return None
    shut = ';'.join('http://%s:%d' % (h, p) for h in ('127.0.0.1', 'localhost') for p in {8777, office_port})
    return [exe, str(MOUSE_KIT), '--headless', '--isolated', '--browser', kind, '--caps', 'vision', '--viewport-size', '1280x720', '--blocked-origins', shut, '--output-dir', str(pics / 'browser')]
office_port = 8777

SHOW_TYPES = {'.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml'}
def front_page(folder):
    """Where a project's own page is, if it has one that opens without being built."""
    for d in ('', 'dist', 'public', 'build', 'site', 'docs', 'www', 'app'):
        f = Path(folder) / d / 'index.html'
        with contextlib.suppress(OSError):
            if f.is_file() and not re.search(rb'src="/?(src/)?[\w./-]+\.(tsx?|jsx)"', f.read_bytes()[:20000]):
                return (d + '/' if d else '')
    return None

def show_folder(folder):
    """Lets the test browser open a project's files. This PC only, looking only, and never hidden or private files."""
    root = Path(folder).resolve()
    class Show(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass
        def do_GET(self):
            path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
            bits = [x for x in path.split('/') if x]
            f, code = root.joinpath(*bits) if not any(re.search(r'[\\:\0]', x) or x.startswith('.') or x.lower() in ('office-data', 'node_modules') and root == BASE for x in bits) else root / '.no', 200
            if f.is_dir():
                f = f / 'index.html'
            try:
                if self.headers.get('Host') != '127.0.0.1:%d' % self.server.server_address[1] or not f.resolve().is_relative_to(root) or f.suffix.lower() not in SHOW_TYPES:
                    raise OSError
                blob = f.read_bytes()
            except (OSError, ValueError):
                blob, code = b'Not here', 404
            self.send_response(code)
            self.send_header('Content-Type', SHOW_TYPES.get(f.suffix.lower(), 'text/plain') if code == 200 else 'text/plain')
            self.send_header('Content-Length', str(len(blob)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            with contextlib.suppress(OSError):
                self.wfile.write(blob)
    s = Server(('127.0.0.1', 0), Show)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, 'http://127.0.0.1:%d/' % s.server_address[1]

snapping = threading.Lock()
def snap(url, to):
    """Takes one real picture of a page with nobody watching. Returns True if it worked."""
    exe, kind, tool = node(), browser_kind(), BASE / 'mouse' / 'snap.mjs'
    if not (exe and kind and MOUSE_KIT.is_file()):
        return False
    slow = {'creationflags': subprocess.CREATE_NO_WINDOW | subprocess.BELOW_NORMAL_PRIORITY_CLASS} if WINDOWS else {}
    with snapping, contextlib.suppress(OSError, subprocess.SubprocessError):
        return not subprocess.run(apart([exe, str(tool), kind, url, str(to)]), capture_output=True, timeout=60, stdin=subprocess.DEVNULL, **slow).returncode
    return False

def snap_project(p, folder=None):
    """A picture of the project itself, as it is now. None if it has no page we can open safely."""
    folder = folder or p.get('folder')
    if not folder or not Path(folder).is_dir() or Path(folder).resolve() == BASE:
        return None                                 # the office is far too heavy to open a second time
    to = PICS / ('snap-%s.png' % secrets.token_hex(4))
    here_url = p.get('launch', '') if re.match(r'https?://(127\.0\.0\.1|localhost)[:/]', p.get('launch') or '', re.I) else ''
    server = None
    try:
        page = front_page(folder)
        if page is not None:
            server, url = show_folder(folder)
            url += page
        elif here_url:
            url = here_url
        else:
            return None
        return to.read_bytes() if snap(url, to) and whole(to.read_bytes()) else None
    except OSError:
        return None
    finally:
        with contextlib.suppress(OSError):
            to.unlink()
        if server:
            threading.Thread(target=server.shutdown, daemon=True).start()

def command(tool, edit, programs, session, fork, pics, tests=False, also=(), web=False, browser=None, cover=None):
    exe = TOOLS.get(tool)
    if not exe:
        raise ValueError(('Codex' if tool == 'codex' else 'Claude Code') + ' is not installed on this PC')
    if tool == 'codex':
        c = [exe, 'exec', '--json', '--skip-git-repo-check', '-s', 'workspace-write' if edit else 'read-only']
        if edit:
            c += ['--add-dir', str(pics)]
        c += codex_hands(exe)
        if cover:                                   # standing in for Claude: no more than that job was allowed
            c += covering_codex(exe)
            if not (edit and programs) and not tests:
                c += strict_codex(exe, cover, pics, also)[0] + ([] if web else ['-c', 'web_search="disabled"'])
        if web:
            c += ['-c', 'web_search="live"']
        if browser:
            for k, v in (('command', browser[0]), ('args', browser[1:]), ('default_tools_approval_mode', 'approve'), ('startup_timeout_sec', 40)):
                c += ['-c', 'mcp_servers.office_mouse.%s=%s' % (k, json.dumps(v))]
        return c + ([('fork' if fork else 'resume'), session] if session else []) + ['-']
    c = [exe, '--no-chrome', '--disallowedTools', ','.join(HANDS_OFF)]
    for d in ([pics] if edit or tests else []) + list(also):
        c += ['--add-dir', str(d)]
    if tests:                                       # can run things, has no tools for editing files
        c += ['--tools', 'Read,Glob,Grep,Bash,PowerShell']
    elif not edit:
        c += ['--tools', 'Read,Glob,Grep' + (',WebSearch,WebFetch' if web else '')]
    allow = (['WebSearch', 'WebFetch'] if web else []) + (['mcp__office-mouse'] if browser else [])
    if browser:
        f = Path(pics) / 'browser.json'
        f.write_text(json.dumps({'mcpServers': {'office-mouse': {'command': browser[0], 'args': browser[1:]}}}), 'utf8')
        c += ['--mcp-config', str(f)]
    if allow:
        c += ['--allowedTools', ','.join(allow)]
    c += ['-p', '--output-format', 'stream-json', '--verbose']
    if edit or tests:
        c += ['--permission-mode', 'auto' if programs or tests else 'acceptEdits']
    if session:
        c += ['--resume', session] + (['--fork-session'] if fork else [])
    return c

OURS = 'You are talking to your boss, who does not write code.'     # every office job says this, so a copy of its chat can be told apart from his own
RULES = """

""" + OURS + """ Use short, plain English with no code, no commands and no jargon.
When you finish, say what you did, what you checked and what happened, what you could not check, and what they should click to see it.
Be straight about anything that failed or that you did not test. Never claim a test you did not run.
End with one last line that starts with SAY: followed by one short sentence, under 20 words, that you would say out loud to them."""
PICTURE = "\nIf the result is something you can see, run it and save one real screenshot as a PNG to this exact path: %s\nNever draw a mock-up. If you could not take a real screenshot, say so."
MOUSE = "\nYour boss is using this PC while you work. Never move the mouse, type for them, take focus, or open a window on their screen. Test only in a hidden (headless) browser or without a window. If something can only be tested on screen, do not test it: say so and tell them what to try."
TEST_MOUSE = "\nYou have the office's own test browser, called office-mouse. It is hidden and has its own mouse and keyboard, so it never touches your boss's. Use its tools to open the work and try it by hand: move, click, drag, scroll, type, press keys, change the window size and take pictures. Call its screenshot tool often, because those pictures go on the wall board, and give no file name so they are kept in the right place. %s It cannot open the running office, and it must not sign in anywhere, buy anything or send anything to anybody."
TEST_AT = 'The project in this folder is open to it at %s'
TEST_NOT_AT = 'This project has no page that opens by itself. If it needs starting or building first, do that without opening a window, then open its local address.'
OWN_COPY = "\nYou are working in your own copy of the project, because other people are changing it at the same time. Work only in this folder. Do not change version numbers, and do not join, commit or switch copies yourself: the office saves your work and your boss brings it in. Add-ons are shared with the main project, so do not remove any."
LIVE = "\nThey watch your progress on a wall board. Whenever there is something new to see, save a real screenshot over this file: %s"
LOOK = "\nOnly look. Do not change any files."

CODE = re.compile(r'[{}<>=;|\\$]|\w\(|--?\w+=|&&|::|=>|\w_\w|\b[a-z]+[A-Z]\w*|\S/\S+/|[0-9a-f]{8,}')
FILE_NAME = re.compile(r'(?<!\w)[\w./\\:-]*\w\.(?:py|jsx?|tsx?|mjs|css|scss|html?|json|md|txt|toml|ya?ml|cmd|bat|sh|ps1|png|jpe?g|svg|lock|sql|rs|go|java|cs|cpp|h|php|rb|vue|svelte|log|env)\b', re.I)
def in_plain(text):
    """The wall board never shows code. Takes out file names and code; gives back nothing if there is no plain sentence left."""
    text = re.sub(r'```.*?(```|$)', ' ', text or '', flags=re.S)
    text = FILE_NAME.sub('a file', text.replace('**', ''))
    text = re.sub(r'`([^`]*)`', lambda m: m.group(1) if re.fullmatch(r"[A-Za-z][a-z' -]*", m.group(1)) else 'it', text)
    text = re.sub(r'[*#_`]+(?=\w)|(?<=\w)[*`]+|^\s*#+\s*', '', text, flags=re.M)
    good = [s for s in re.split(r'(?<=[.!?])\s+|\n+', text) if s.strip() and not CODE.search(re.sub(r'https?://\S+', '', s))]
    return re.sub(r'\s+', ' ', ' '.join(good)).strip()

def part_of(f):
    """Which part of a project a file is, in a word anybody knows."""
    f = f.replace('\\', '/').lower()
    if re.search(r'(^|/)(tests?|spec|__tests__)/|[._-](test|spec)\.|(^|/)test_', f):
        return 'the tests'
    if re.search(r'\.(css|scss|less|html?|svg|vue|svelte)$', f):
        return 'how it looks'
    if re.search(r'\.(png|jpe?g|webp|gif|ico)$', f):
        return 'a picture'
    if re.search(r'\.(mp3|wav|ogg)$', f):
        return 'a sound'
    if re.search(r'\.(md|txt|rst|docx?)$', f):
        return 'the notes'
    if re.search(r'\.(json|toml|ya?ml|ini|env|lock|cfg)$', f):
        return 'the settings'
    return 'how it works'

def hand_step(name, i):
    """What somebody is doing with the test browser and its own mouse."""
    what = in_plain(str(i.get('element') or ''))[:44]
    n = name.replace('browser_', '')
    if n.startswith('mouse_click') or n == 'click':
        return 'Clicking ' + (what or 'with the test mouse')
    if n.startswith('mouse_drag') or n in ('drag', 'drop'):
        return 'Dragging with the test mouse'
    if n.startswith('mouse_wheel'):
        return 'Scrolling with the test mouse'
    if n.startswith('mouse') or n == 'hover':
        return 'Moving the test mouse' + (' over ' + what if what else '')
    return {'navigate': 'Opening the project in the test browser', 'navigate_back': 'Pressing the back button', 'type': 'Typing' + (' into ' + what if what else ' something in'), 'fill_form': 'Typing into a form', 'press_key': 'Pressing keys', 'select_option': 'Choosing from a list', 'resize': 'Checking it at another screen size', 'take_screenshot': 'Taking a picture of it', 'snapshot': 'Looking over the page', 'find': 'Looking over the page', 'console_messages': 'Checking for hidden errors', 'network_requests': 'Checking that everything loads', 'wait_for': 'Waiting for the page', 'evaluate': 'Checking the page', 'handle_dialog': 'Answering a message box'}.get(n, '' if n in ('close', 'tabs', 'install') else 'Using the test browser')

def step_of(name, i):
    """One plain line for the wall board about what a worker is doing. Never a file name, a command or any code."""
    i, name = i if isinstance(i, dict) else {}, str(name or '')
    f = str(i.get('file_path') or i.get('path') or i.get('notebook_path') or '')
    m = re.fullmatch(r'mcp__office[-_]mouse__(\w+)', name)
    if m:
        return hand_step(m.group(1), i)
    name = {'mcp__office_looker__read_file': 'Read', 'mcp__office_looker__list_files': 'Glob', 'mcp__office_looker__search': 'Grep'}.get(name, name)
    if name in ('Edit', 'Write', 'MultiEdit', 'NotebookEdit'):
        return 'Changing ' + part_of(f)
    if name == 'Read':
        k = part_of(f)
        return 'Looking at a picture' if k == 'a picture' else 'Reading ' + k
    if name in ('Grep', 'Glob'):
        return 'Searching the project'
    if name in ('Bash', 'PowerShell'):
        said, c = str(i.get('description') or '').strip(), str(i.get('command') or '')
        said = in_plain(said) if not FILE_NAME.search(said) else ''
        return said[:70] if said else 'Running the tests' if re.search(r'\b(test|pytest|jest|vitest)\b', c) else 'Building it' if re.search(r'\bbuild\b', c) else 'Running a program'
    if name in ('WebSearch', 'WebFetch'):
        return 'Looking something up online'
    if name in ('Task', 'Agent'):
        return 'Asking a helper'
    if name in ('TodoWrite', 'TaskCreate', 'TaskUpdate'):
        return 'Planning the next step'
    return ''

def events(tool, stream, seen, step=lambda t: None, picture=lambda b: None, p=None):
    """Reads one job's output. Yields plain messages and notes the chat id and any failure."""
    known = None
    for raw in stream:
        if seen.get('session') != known:            # ours from the first moment, or it would get a second desk while it runs
            known = seen['session']
            with lock:
                remember(known)
                save()
        try:
            e = json.loads(raw)
        except ValueError:
            if raw.strip():
                seen['tail'] = raw.strip()[-300:]
            continue
        if not isinstance(e, dict):
            continue
        t = e.get('type')
        if t == 'rate_limit_event' and tool == 'claude':
            q = e.get('rate_limit_info') or {}
            if q.get('status') == 'rejected' or q.get('isUsingOverage'):
                seen['limit'] = {'until': q.get('resetsAt'), 'kind': q.get('rateLimitType')}
            if q.get('isUsingOverage') and p:       # the allowance is gone and it has started on paid credits. Never do that
                seen['credits'] = True
                kill(p)
            continue
        if tool == 'codex':
            if t == 'thread.started':
                seen['session'] = e.get('thread_id')
            elif t == 'item.started':
                i = e.get('item') or {}
                k = i.get('type')
                step(step_of('mcp__%s__%s' % (i.get('server'), i.get('tool')), i.get('arguments')) if k == 'mcp_tool_call' else 'Running a program' if k == 'command_execution' else 'Looking something up online' if k == 'web_search' else 'Planning the next step' if k == 'todo_list' else '')
            elif t == 'item.completed':
                i = e.get('item') or {}
                if i.get('type') == 'file_change':
                    for c in (i.get('changes') or [])[:3]:
                        step(step_of('Edit', c))
                if i.get('type') == 'agent_message' and i.get('text'):
                    yield i['text']
            elif t in ('turn.failed', 'error'):
                x = e.get('error') or e
                seen['error'] = str(x.get('message') if isinstance(x, dict) else x)[:400]
            elif t == 'turn.completed':
                seen['done'] = True
                seen.pop('error', None)
        else:
            if e.get('session_id') and t in ('system', 'assistant', 'result'):
                seen['session'] = e['session_id']
            if t == 'assistant' and e.get('error'):  # the tool talking about itself, not the worker
                said = ' '.join(c.get('text', '') for c in (e.get('message') or {}).get('content') or [] if isinstance(c, dict))
                seen['limited'] = e['error'] == 'rate_limit' and bool(RAN_OUT.search(said))
                seen['fault'] = said[:400]
            elif t == 'assistant' and not e.get('parent_tool_use_id'):
                for c in (e.get('message') or {}).get('content') or []:
                    if isinstance(c, dict) and c.get('type') == 'text' and c.get('text', '').strip():
                        yield c['text']
                    elif isinstance(c, dict) and c.get('type') == 'tool_use':
                        step(step_of(c.get('name'), c.get('input')))
            elif t == 'user':                       # a picture they are looking at goes on the board too
                body = (e.get('message') or {}).get('content')
                for c in body if isinstance(body, list) else []:
                    inner = c.get('content') if isinstance(c, dict) and c.get('type') == 'tool_result' else None
                    for o in inner if isinstance(inner, list) else []:
                        s = o.get('source') if isinstance(o, dict) and o.get('type') == 'image' else None
                        if isinstance(s, dict) and s.get('type') == 'base64':
                            with contextlib.suppress(ValueError, TypeError):
                                picture(base64.b64decode(s.get('data') or ''))
            elif t == 'result':
                seen['done'] = not e.get('is_error')
                if e.get('is_error'):
                    seen['error'] = str(e.get('result') or ' '.join(map(str, e.get('errors') or [])) or seen.get('fault') or e.get('subtype'))[:400]

def spoken(text):
    m = re.search(r'(?im)^\W*SAY:\s*(.+?)\s*$', text)
    clean = re.sub(r'(?im)^\W*SAY:.*$', '', text).strip()
    return clean, (m.group(1).strip('*_" ')[:220] if m else '')

# ---------------------------------------------------------------- jobs
jobs = {}      # worker id -> {'p': process, 'stopped': bool, 'edit': bool, 'where': folder}
waiting = []   # jobs that cannot start until a folder is free

def git(where, *a, check=True):
    r = subprocess.run(['git', '-C', str(where), '-c', 'user.name=Obskyra Studio', '-c', 'user.email=studio@localhost', *a], capture_output=True, text=True, encoding='utf8', errors='replace', **({'creationflags': subprocess.CREATE_NO_WINDOW} if WINDOWS else {}))
    if check and r.returncode:
        raise RuntimeError((r.stderr or r.stdout).strip()[-300:])
    return r.stdout.strip()

def repo_root(where):
    if not shutil.which('git'):
        return None
    try:
        root = git(where, 'rev-parse', '--show-toplevel')
        git(root, 'rev-parse', 'HEAD')
        return Path(root).resolve()
    except (RuntimeError, OSError):
        return None

def saves(root):
    """Is this a project the office may save by itself? Only ones it was set up in."""
    try:
        return bool(root) and git(root, 'config', '--get', 'office.saves', check=False) == 'true'
    except OSError:
        return False

def save_point(root, words):
    """Keeps everything as it is now, so separate copies start from the newest work and nothing is lost when they join."""
    if saves(root) and not Path(git_dir(root) / 'MERGE_HEAD').exists():
        git(root, 'add', '-A')
        if git(root, 'status', '--porcelain'):
            git(root, 'commit', '-m', words[:200])

def git_dir(where):
    return Path(git(where, 'rev-parse', '--absolute-git-dir'))

def is_link(p):
    p = os.path.abspath(p)
    return os.path.lexists(p) and os.path.normcase(os.path.realpath(p)) != os.path.normcase(os.path.join(os.path.realpath(os.path.dirname(p)), os.path.basename(p)))

def addon_spots(root):
    with contextlib.suppress(OSError):
        for d in [Path(root), *(x for x in Path(root).iterdir() if x.is_dir() and not x.name.startswith('.') and x.name not in ('node_modules', 'office-data', 'voice'))]:
            yield d / 'node_modules'

def lend_addons(root, home):
    """Downloaded add-ons are not kept in Git. The copy is pointed at the main project's instead of downloading them again."""
    if not saves(root):
        return
    for spot in addon_spots(root):
        to = Path(home) / spot.relative_to(root)
        if spot.is_dir() and to.parent.is_dir() and not os.path.lexists(to):
            with contextlib.suppress(OSError):
                if WINDOWS:
                    import _winapi
                    _winapi.CreateJunction(str(spot), str(to))
                else:
                    to.symlink_to(spot, target_is_directory=True)

def drop_copy(w):
    """Removes a copy that has nothing left in it. The pointers to the add-ons go first, or the real ones would be deleted."""
    root, home = w.get('copy_root'), w.get('copy')
    if home and Path(home).is_dir():
        for to in addon_spots(home):
            if is_link(to):
                os.rmdir(to) if WINDOWS else os.unlink(to)
        if any(is_link(to) for to in addon_spots(home)):
            return
        git(root, 'worktree', 'remove', '--force', home, check=False)
    if root and w.get('copy_branch') and Path(root).is_dir():
        git(root, 'branch', '-d', w['copy_branch'], check=False)
    for k in ('branch', 'copy', 'copy_branch', 'copy_root', 'clash', 'broke'):
        w.pop(k, None)

def rebuild(root):
    """Makes the office's own page again from its source. Returns what went wrong, or nothing."""
    exe = node()
    if not exe or not (Path(root) / 'source' / 'node_modules').is_dir():
        return 'Node.js or the building tools are missing'
    try:
        r = subprocess.run([exe, 'build.mjs'], cwd=str(Path(root) / 'source'), capture_output=True, text=True, encoding='utf8', errors='replace', timeout=90, stdin=subprocess.DEVNULL, **({'creationflags': subprocess.CREATE_NO_WINDOW} if WINDOWS else {}))
        return (r.stderr or r.stdout or 'It stopped')[-300:] if r.returncode else ''
    except (OSError, subprocess.SubprocessError) as e:
        return str(e)[-300:]

def someone_in(root, but=None):
    """Who is changing the main project itself right now, not a separate copy."""
    return next((i for i, j in jobs.items() if i != but and j['edit'] and j['where'] == j['folder'] and Path(j['folder']).resolve().is_relative_to(Path(root).resolve())), None)

# ---------------------------------------------------------------- putting a job back how it was
# The office photographs a project's files before and after each job. In projects it may save by itself that is their own Git history.
# Everywhere else it keeps a private history in office-data/undo, so nothing is ever added to the owner's other projects.
BIG_FILES, BIG_SIZE = 30000, 1_500_000_000
LEAVE = ('node_modules', '__pycache__', '.venv', 'venv')

def album_of(folder):
    """Where this project's history is kept: (its folder, what to tell Git first), or None if there cannot be one."""
    root = repo_root(folder)
    if saves(root):
        return str(root), []
    if not shutil.which('git'):
        return None
    folder = str(Path(folder).resolve())
    home = DATA / 'undo' / hashlib.sha256(os.path.normcase(folder).encode()).hexdigest()[:16]
    a = ['--git-dir=' + str(home), '--work-tree=' + folder, '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'core.longpaths=true', '-c', 'core.hooksPath=' + str(home / 'none'), '-c', 'gc.auto=0', '-c', 'commit.gpgsign=false']
    if not (home / 'HEAD').is_file():
        n = size = 0
        for here_, dirs, names in os.walk(folder):
            dirs[:] = [d for d in dirs if d != '.git' and d not in LEAVE]
            for f in names:
                n += 1
                with contextlib.suppress(OSError):
                    size += os.stat(os.path.join(here_, f)).st_size
            if n > BIG_FILES or size > BIG_SIZE:
                return None                         # too big to photograph every time
        home.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'init', '-q', '--bare', str(home)], capture_output=True, check=True, **({'creationflags': subprocess.CREATE_NO_WINDOW} if WINDOWS else {}))
        (home / 'info').mkdir(exist_ok=True)
        (home / 'info' / 'exclude').write_text('\n'.join(x + '/' for x in LEAVE) + '\n.env\n.env.*\n', 'utf8')
        (home / 'info' / 'attributes').write_text('* -text -filter -ident\n', 'utf8')   # keep every file exactly as it is
        git(folder, *a, 'config', 'core.bare', 'false')
    return folder, a

def photograph(folder, words):
    """Remembers how the project is right now. Returns the number of the photograph, or None. Never stops a job from starting."""
    try:
        q = album_of(folder)
        if not q:
            return None
        root, a = q
        if a:
            git(root, *a, 'add', '-A')
            if git(root, *a, 'status', '--porcelain') or not git(root, *a, 'rev-parse', '--verify', '-q', 'HEAD', check=False):
                git(root, *a, 'commit', '-q', '--allow-empty', '-m', words[:200])
        elif not (git_dir(root) / 'MERGE_HEAD').exists():
            save_point(root, words)
        return git(root, *a, 'rev-parse', 'HEAD')
    except (RuntimeError, OSError, subprocess.SubprocessError):
        return None

def can_undo(w, folder, before, title):
    """Called when a job has changed the project itself. Remembers what to put back, for the last five."""
    after = photograph(folder, '%s: %s' % (w['name'], title)) if before else None
    if not after or after == before:
        return
    root, a = album_of(folder)
    if git(root, *a, 'rev-parse', before + '^{tree}') != git(root, *a, 'rev-parse', after + '^{tree}'):
        n = max([u['n'] for u in w.get('undo') or []] + [0]) + 1
        w['undo'] = ((w.get('undo') or []) + [{'n': n, 'folder': str(folder), 'title': title, 'before': before, 'after': after, 'at': int(time.time()), 'back': False}])[-5:]

def put_back(w, n):
    """Takes one job's changes out again and leaves everything done since alone. Doing it twice brings them back."""
    u = next((u for u in w.get('undo') or [] if u['n'] == n), None)
    q = album_of(u['folder']) if u and Path(u['folder']).is_dir() else None
    if not q:
        raise ValueError('That can no longer be put back')
    root, a = q
    if someone_in(root) or any(j['edit'] and j['where'] == j['folder'] and Path(root).is_relative_to(Path(j['folder']).resolve()) for j in jobs.values()):
        raise ValueError('Someone is changing the project right now. Try again when they finish.')
    words = ('Brought back: ' if u['back'] else 'Put back: ') + u['title']
    now = photograph(root, 'Before: ' + words)
    if not now:
        raise ValueError('The project could not be saved first, so nothing was changed.')
    try:
        one = git(root, *a, 'commit-tree', u['after'] + '^{tree}', '-p', u['before'], '-m', u['title'])
    except RuntimeError:
        raise ValueError('That can no longer be put back. Nothing was changed.')
    try:
        git(root, *a, 'revert', '--no-commit', one)
    except RuntimeError:
        git(root, *a, 'reset', '--hard', now)
        raise ValueError('Something done since then builds on this, so it cannot be taken out by itself. Nothing was changed. Put the newer job back first, or ask %s to undo it by hand.' % w['name'])
    changed, note = git(root, *a, 'diff', '--name-only', now).splitlines(), ''
    if Path(root).resolve() == BASE:
        wrong = office_ok(changed)
        if wrong:
            git(root, *a, 'reset', '--hard', now)
            rebuild(root)
            raise ValueError('The office would not start without it, so nothing was changed.')
        note = ' Refresh the page to see it.' + (' When nobody is working, close the black window and open Start.cmd again too.' if 'office.py' in changed or 'jobs.json' in changed else '')
    git(root, *a, 'commit', '-q', '--allow-empty', '--no-verify', '-m', words[:200])
    u.update(before=now, after=git(root, *a, 'rev-parse', 'HEAD'), back=not u['back'], at=int(time.time()))
    w['told'] = ((w.get('told') or []) + ['Your boss %s: %s' % ('took this job\'s changes out of the project again' if u['back'] else 'brought this job\'s changes back into the project', u['title'])])[-5:]
    w['notes'] = ((w.get('notes') or []) + ['You %s "%s".' % ('put the project back how it was before' if u['back'] else 'brought back', u['title'])])[-10:]
    save()
    return {'note': ('Done. The project is back how it was before that job.' if u['back'] else 'Done. That job is back in the project.') + note}

def office_ok(changed):
    """Builds the office again if it needs it. Returns what went wrong, or nothing."""
    wrong = rebuild(BASE) if any(f.startswith('source/') for f in changed) else ''
    if not wrong and 'office.py' in changed:
        try:
            compile((BASE / 'office.py').read_text('utf8'), 'office.py', 'exec')
        except SyntaxError as e:
            wrong = 'The office program has a mistake in it: %s' % e
    return wrong

# ---------------------------------------------------------------- a safety copy on another drive
keeping = {}
def drives():
    """USB sticks and other drives, never the one the office is on."""
    found = []
    if WINDOWS:
        import ctypes
        k = ctypes.windll.kernel32
        k.SetErrorMode(1)                           # no "please insert a disk" window
        for i in range(26):
            at = '%s:\\' % chr(65 + i)
            if k.GetLogicalDrives() >> i & 1 and k.GetDriveTypeW(at) in (2, 3) and at[0].lower() != str(BASE)[0].lower():
                name = ctypes.create_unicode_buffer(261)
                with contextlib.suppress(OSError):
                    room = shutil.disk_usage(at).free
                    k.GetVolumeInformationW(at, name, 261, None, None, None, None, 0)
                    found.append({'at': at, 'name': name.value or ('USB stick' if k.GetDriveTypeW(at) == 2 else 'Drive'), 'free': room})
    return found

def copy_files():
    """Everything worth keeping. Git's pointers go before the work they point to, so work saved half way through is never half there."""
    first, rest = [], []
    for here_, dirs, names in os.walk(BASE):
        at = Path(here_)
        top = at.relative_to(BASE).parts
        dirs[:] = [d for d in dirs if d not in ('node_modules', '__pycache__') and not is_link(at / d) and not (not top and d == 'voice') and not (top == ('office-data',) and d == 'undo')]
        for n in names:
            (first if top[:1] == ('.git',) and top[1:2] != ('objects',) else rest).append(at / n)
    return first + rest

RESTORE = """This is a safety copy of the office, made %s.

To use it: unzip it somewhere normal, such as Documents, and open Start.cmd. If the old folder is gone, put it back in the same place and nothing else needs changing:
%s

Not in here, because they are easy to get again: the voices (open "Add voices.cmd"), the test mouse ("Add test mouse.cmd") and the building tools.
Your other projects and your Claude and ChatGPT chats are not in here either.
"""
def keep_safe(to):
    """Zips the whole office onto another drive, reads it back to check it, and only then gives it its proper name."""
    part = None
    try:
        files = copy_files()
        size = sum(f.stat().st_size for f in files if f.is_file())
        if shutil.disk_usage(to).free < size * 1.05:
            raise ValueError('There is not enough room on that drive. It needs %.1f GB.' % (size * 1.05 / 1e9))
        home = Path(to) / 'Obskyra Studio safety copies'
        home.mkdir(exist_ok=True)
        done = home / time.strftime('Obskyra Studio %Y-%m-%d %H.%M.%S.zip')
        part, did = done.with_suffix('.part'), 0
        with zipfile.ZipFile(part, 'w', zipfile.ZIP_DEFLATED, compresslevel=1, strict_timestamps=False) as z:
            z.writestr('READ ME FIRST.txt', RESTORE % (time.strftime('%d/%m/%Y at %H:%M'), BASE))
            for f in files:
                try:
                    with lock if f == STORE else contextlib.nullcontext():
                        n = f.stat().st_size
                        z.write(f, Path('Obskyra Studio') / f.relative_to(BASE))
                    did += n
                except FileNotFoundError:
                    continue                        # a worker tidied it away while we were copying
                keeping['part'] = int(did / max(1, size) * 90)
        with zipfile.ZipFile(part) as z:
            if z.testzip():
                raise ValueError('The copy did not read back properly. Try another drive.')
        part.replace(done)
        with lock:
            db['kept'] = {'at': int(time.time()), 'where': str(done), 'size': done.stat().st_size}
            save()
    except Exception as e:                          # whatever happens, say so: a safety copy must never fail quietly
        keeping['fault'] = str(e) if isinstance(e, ValueError) else 'The copy did not work: %s' % e
        if part:
            with contextlib.suppress(OSError):
                part.unlink(missing_ok=True)
    finally:
        keeping.pop('part', None)

def bring_in(w):
    """Joins a worker's copy to the main project. If it clashes or will not build, the main project is left as it was."""
    root = w['copy_root']
    if someone_in(root):
        raise ValueError('Someone is changing the project right now. Try again when they finish.')
    save_point(root, 'Before bringing in the work from %s' % w['name'])
    before, ours = git(root, 'rev-parse', 'HEAD'), Path(root).resolve() == BASE
    try:
        git(root, 'merge', '--no-ff', '--no-edit', '-m', 'Brought in the work from %s: %s' % (w['name'], w.get('title', '')), w['branch'])
    except RuntimeError:
        both = git(root, 'diff', '--name-only', '--diff-filter=U', check=False).splitlines()
        git(root, 'merge', '--abort', check=False)
        if not both:
            raise ValueError('That could not be joined because the main project has changes that are not saved yet. Nothing was changed.')
        w['clash'] = True
        save()
        raise ValueError('%s and somebody else changed the same part, so nothing was changed. Press "Ask %s to sort it out".' % (w['name'], w['name']))
    changed, note = git(root, 'diff', '--name-only', before, 'HEAD').splitlines(), ''
    if ours:
        wrong = office_ok(changed)
        if wrong:
            if saves(root):
                git(root, 'reset', '--hard', before)
                rebuild(root)
            w['broke'] = wrong
            save()
            raise ValueError('The joined office would not start, so it was put back as it was. Tell %s to fix it. They will be told what went wrong.' % w['name'])
        note = ' Refresh the page to see them.' + (' When nobody is working, close the black window and open Start.cmd again too.' if 'office.py' in changed or 'jobs.json' in changed else '')
    can_undo(w, root, before if saves(root) else None, w.get('title', ''))
    drop_copy(w)
    if w['tool'] == 'claude':
        w.pop('session', None)
    save()
    return {'note': 'Done. The changes from %s are in the main project.%s' % (w['name'], note)}

MARKS = re.compile(rb'(?m)^(<{7}|>{7}) ')
def untangle(w):
    """Two people changed the same part. The worker joins both versions in their own copy, so the main project stays safe."""
    root, copy = w['copy_root'], w['copy']
    if someone_in(root):
        raise ValueError('Someone is changing the project right now. Try again when they finish.')
    save_point(root, 'Before sorting out a clash with %s' % w['name'])
    head = git(root, 'rev-parse', 'HEAD')
    try:
        git(copy, 'merge', '--no-ff', '--no-edit', head)
        w.pop('clash', None)
        return bring_in(w)
    except RuntimeError:
        files = git(copy, 'diff', '--name-only', '--diff-filter=U', check=False).splitlines()
        if not files:
            git(copy, 'merge', '--abort', check=False)
            raise ValueError('That could not be sorted out by itself. Nothing was changed.')
    task = 'You and somebody else changed the same parts of this project. The main version has just been joined to yours in this folder, and these files hold both versions, between lines that start with <<<<<<< and >>>>>>>:\n%s\n\nWork out what each person was trying to do. The history can tell you. Join them so that both changes work together. Do not simply throw one side away. If the two really cannot both be true, keep the main version and tell your boss what was lost. Take out every marker line, then check the project still works. Do not run any Git command that changes anything: the office saves it when you finish.' % '\n'.join('- ' + f for f in files)
    try:
        begin(w, {'task': task, 'title': 'Joining two people\'s work', 'edit': True, 'programs': True, 'folder': w['folder'], 'untangle': {'head': head, 'files': files}})
    except (ValueError, OSError, RuntimeError):
        git(copy, 'merge', '--abort', check=False)
        raise
    if w['id'] not in jobs:
        git(copy, 'merge', '--abort', check=False)
    save()
    return {'note': '%s is joining the two versions. Bring the changes in when they finish.' % w['name']}

def untangled(w, job, good):
    """Called when that job ends. Half-joined work is thrown away; their own work is safe either way."""
    copy, u = w['copy'], job['untangle']
    left = [f for f in u['files'] if (Path(copy) / f).is_file() and MARKS.search((Path(copy) / f).read_bytes())]
    joining = (git_dir(copy) / 'MERGE_HEAD').exists()
    if joining and (not good or left):
        git(copy, 'merge', '--abort', check=False)
        w['notes'].append('The two versions are not joined yet. Nothing was lost. Ask again to have another go.')
    elif joining:
        git(copy, 'add', '-A')
        git(copy, 'commit', '--no-edit')
    if not left and git(copy, 'merge-base', u['head'], 'HEAD', check=False) == u['head']:
        w.pop('clash', None)

def separate_copy(w, folder):
    """Gives a second worker their own git worktree so two people never edit the same files."""
    root = repo_root(folder)
    if not root:
        return None
    fresh = False
    if w.get('copy') and Path(w['copy']).is_dir():
        home = Path(w['copy'])
        if not w.get('branch') and str(root) == w.get('copy_root'):   # nothing of theirs is waiting, so start from the newest version
            git(home, 'merge', '--ff-only', git(root, 'rev-parse', 'HEAD'))
    else:
        home = DATA / 'copies' / (w['id'] + '-' + secrets.token_hex(2))
        home.parent.mkdir(exist_ok=True)
        fresh = True
        branch = 'office/%s-%s' % (re.sub(r'[^a-z0-9]+', '-', w['name'].lower()).strip('-') or 'worker', home.name[-4:])
        git(root, 'worktree', 'add', '-b', branch, str(home), 'HEAD')
        w['copy'], w['copy_branch'], w['copy_root'] = str(home), branch, str(root)
    lend_addons(root, home)
    if fresh and root == BASE:
        rebuild(home)                               # the finished page is not kept in Git, so a new copy needs its own
    return home / Path(folder).resolve().relative_to(root)

# ---------------------------------------------------------------- when an allowance runs out
# Claude and ChatGPT each have an allowance that comes back by itself. When Claude's runs out half way through a job,
# ChatGPT carries on at the same desk, in the same folder. It never goes the other way, and never twice in one job.
COMPANY = {'codex': 'ChatGPT', 'claude': 'Claude'}
RAN_OUT = re.compile(r"\b(?:hit|reached) your\b[^.\n]{0,60}\blimit\b|\busage limit (?:reached|exceeded)|\bout of (?:extra )?usage\b|\bout of (?:usage )?credits\b|\bspend cap\b", re.I)
MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split()
DAYS_ = 'mon tue wed thu fri sat sun'.split()

def reset_in(words, now=None):
    """Reads 'resets 5:30pm (Europe/London)', 'resets Jan 2, 9am', 'try again at 3:10 PM' or 'try again in 2 hours 5 minutes'. None if it does not say."""
    now = now or time.time()
    m = re.search(r'\|(\d{10})\b', words)
    if m:
        return int(m.group(1))
    m = re.search(r'\b(?:resets?|try again|available again)\b(.{0,80})', words, re.I | re.S)
    if not m:
        return None
    said = m.group(1)
    if re.match(r'\s*in\b', said, re.I):
        n = sum(float(a) * {'d': 86400, 'h': 3600, 'm': 60, 's': 1}[b.lower()] for a, b in re.findall(r'(\d+(?:\.\d+)?)\s*([dhms])', said, re.I))
        return int(now + n) if n else None
    zone = None
    z = re.search(r'\(([A-Za-z_]+(?:/[A-Za-z_+-]+)*)\)', said)
    if z:
        with contextlib.suppress(Exception):        # Windows may not have the list of time zones. The tool uses this PC's own zone anyway
            zone = zoneinfo.ZoneInfo(z.group(1))
    here_now = datetime.datetime.fromtimestamp(now, zone)
    clock = re.search(r'\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b', said, re.I) or re.search(r'\b(\d{1,2}):(\d\d)()\b', said)
    if not clock:
        return None
    hour = int(clock.group(1))
    if clock.group(3):
        hour = hour % 12 + (12 if clock.group(3).lower() == 'p' else 0)
    if hour > 23:
        return None
    at = here_now.replace(hour=hour, minute=int(clock.group(2) or 0), second=0, microsecond=0)
    date = re.search(r'\b(%s)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?' % '|'.join(MONTHS), said, re.I) or None
    back = re.search(r'\b(\d{1,2})(?:st|nd|rd|th)?\s+(%s)[a-z]*\b' % '|'.join(MONTHS), said, re.I) if not date else None
    day = re.search(r'\b(%s)(?:[a-z]*day)?\b' % '|'.join(DAYS_), said, re.I)
    try:
        if date or back:
            month, d = (MONTHS.index(date.group(1).lower()[:3]) + 1, int(date.group(2))) if date else (MONTHS.index(back.group(2).lower()[:3]) + 1, int(back.group(1)))
            at = at.replace(year=int(date.group(3)) if date and date.group(3) else at.year, month=month, day=d)
            if at.timestamp() < now - 86400 * 180:
                at = at.replace(year=at.year + 1)
        elif day:
            at += datetime.timedelta(days=(DAYS_.index(day.group(1).lower()) - at.weekday()) % 7)
            if at.timestamp() <= now:
                at += datetime.timedelta(days=7)
        elif at.timestamp() <= now:
            at += datetime.timedelta(days=1)
            if re.search(r'5.hour|session', words, re.I) and at.timestamp() - now > 5.5 * 3600:
                return int(now + 60)                # it came back while the message was on its way
    except ValueError:
        return None
    return int(at.timestamp())

def meter(session=None):
    """What Codex last wrote down about its own allowance. Only reads. Returns (used up until or None, is it spending credits)."""
    top, best = Path(os.environ.get('CODEX_HOME') or HOME / '.codex') / 'sessions', None
    with contextlib.suppress(OSError):
        days = sorted((d for d in top.glob('*/*/*') if d.is_dir()), reverse=True)[:8]
        for f in (f for d in days for f in d.glob('*%s.jsonl' % session if session else '*.jsonl')):
            m = f.stat().st_mtime
            if time.time() - m < 8 * 86400 and (not best or m > best[0]):
                best = (m, f)
    if not best:
        return None, False
    with contextlib.suppress(OSError, ValueError, AttributeError, TypeError):
        with best[1].open('rb') as h:
            h.seek(max(0, best[1].stat().st_size - 2_000_000))
            rows = [r for r in h.read().split(b'\n') if b'"rate_limits":{' in r]
        for r in reversed(rows):
            try:
                q = json.loads(r)['payload']['rate_limits']
            except (ValueError, KeyError, TypeError):
                continue
            if q.get('limit_id') not in (None, 'codex'):
                continue
            full = [x['resets_at'] for x in (q.get('primary'), q.get('secondary')) if x and (x.get('used_percent') or 0) >= 100 and (x.get('resets_at') or 0) > time.time()]
            money = q.get('credits') or {}
            return (max(full) if full else None), bool(full and money.get('has_credits'))
    return None, False

def when(at):
    """5:30pm, tomorrow at 9am, or Thursday 31 December at 5pm."""
    d, now = datetime.datetime.fromtimestamp(at), datetime.datetime.now()
    clock = '%d%s%s' % (d.hour % 12 or 12, ':%02d' % d.minute if d.minute else '', 'am' if d.hour < 12 else 'pm')
    gap = (d.date() - now.date()).days
    return clock if gap <= 0 else 'tomorrow at ' + clock if gap == 1 else '%s %d %s at %s' % (d.strftime('%A'), d.day, d.strftime('%B'), clock)

def ran_out(tool, seen):
    """What a tool said about its allowance when a job failed, or None if it failed for any other reason. Never looks at what the worker wrote."""
    words, told = seen.get('error') or ('' if seen.get('done') else seen.get('tail')) or '', seen.get('limit') or {}
    if SIGN_IN.search(words) or not (RAN_OUT.search(words) or seen.get('credits') or told and seen.get('limited')):
        return None
    until, guess = told.get('until') or reset_in(words), False
    if tool == 'codex' and not told.get('until'):
        until = meter(seen.get('session'))[0] or until
    if not until or until > time.time() + 40 * 86400:
        until, guess = int(time.time() + 3600), True    # it did not say, so try it again in an hour
    kind = str(told.get('kind') or '')
    kind = 'weekly' if 'seven' in kind or re.search(r'week', words, re.I) else '5-hour' if 'five' in kind or re.search(r'5.hour|session', words, re.I) else ''
    return {'until': int(max(until, time.time() + 30)), 'kind': kind, 'guess': guess, 'at': time.time()}

def out(tool):
    """Is this one's allowance used up right now?"""
    q = db['limits'].get(tool)
    if q and q['until'] <= time.time():
        q = None
        db['limits'].pop(tool)
    if not q and tool == 'codex':
        until = meter()[0]
        if until:
            q = db['limits'][tool] = {'until': until, 'kind': '', 'guess': False, 'at': time.time()}
    return q

def back(tool):
    q = db['limits'].get(tool)
    if not q:
        return ''
    return 'It did not say when %s is back, so the office will try it again after %s.' % (COMPANY[tool], when(q['until'])) if q['guess'] else '%s is back %s%s.' % (COMPANY[tool], '' if when(q['until']).startswith('tomorrow') else 'at ' if when(q['until'])[0].isdigit() else 'on ', when(q['until']))

def out_words(tool):
    q = db['limits'].get(tool) or {}
    return "%s's %sallowance has run out." % (COMPANY[tool], q['kind'] + ' ' if q.get('kind') else '')

def cover_on():
    return (db.get('setup') or {}).get('cover') is not False

def no_cover():
    """Why ChatGPT cannot step in, in plain words. Nothing if it can."""
    if not cover_on():
        return '"Carry on with ChatGPT" is switched off in the menu.'
    if not TOOLS['codex'] or LINK['codex']['state'] == 'missing':
        return 'ChatGPT could not take over because it is not on this PC yet.'
    if LINK['codex']['state'] == 'signed-out':
        return 'ChatGPT could not take over because it is not signed in. Open the menu and pick ChatGPT under Connected.'
    if LINK['codex']['state'] != 'ready':
        return 'ChatGPT could not take over because the office could not tell if it is signed in. Open the menu and pick ChatGPT under Connected.'
    if out('codex'):
        return out_words('codex') + ' ' + back('codex')
    return ''

def who_does(tool):
    """Who really does the next job for somebody on this tool. Says so if nobody can, before anything is started."""
    if not out(tool):
        return tool
    why = no_cover() if tool == 'claude' else ''
    if tool == 'claude' and not why:
        return 'codex'
    raise ValueError(' '.join(x for x in (out_words(tool), back(tool), why, 'Nothing was started. If you think it is back sooner, open the menu, pick %s under Connected and send a test message.' % COMPANY[tool]) if x))

def changed_so_far(where, start):
    """What a stopped job had already changed, for the one who takes over."""
    with contextlib.suppress(RuntimeError, OSError):
        if repo_root(where):
            names = git(where, 'status', '--porcelain', '--', '.')
            return names[:3000] + ('\n\nThe changes to files that were there before:\n' + git(where, 'diff', 'HEAD', '--', '.')[:9000] if names else '')
    new, n = [], 0
    for here_, dirs, names in os.walk(where):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules', '__pycache__')]
        for f in names:
            n += 1
            with contextlib.suppress(OSError):
                if (Path(here_) / f).stat().st_mtime >= start:
                    new.append(str((Path(here_) / f).relative_to(where)))
        if n > 20000 or len(new) > 200:
            break
    return '\n'.join(new[:200])

def handover(w, job):
    """What ChatGPT is told when it takes over half way."""
    did = '\n'.join('- ' + s['text'] for s in steps.get(w['id'], []) if not s['text'].startswith('“'))
    return ('You are taking over a job from another assistant, who had to stop half way because its allowance ran out. To your boss you are the same worker, called %s, at the same desk.\n'
            'First look at what is already changed in this folder and compare it with the job. Keep what is good and carry on from there. Do not start again, do not undo work, and do not do anything twice. Another assistant said the things below, so check them yourself before you repeat them.\n\n'
            'What was said before this job:\n%s\n\nWhat was said during this job:\n%s\n\nThe last things that were done:\n%s\n\nWhat this job has already changed:\n%s\n\nThe job itself follows.\n\n') % (
            w['name'], '\n\n'.join(job['before'])[-4000:] or 'Nothing.', '\n\n'.join(job['said'])[-9000:] or 'Nothing yet.', did or 'Nothing yet.', changed_so_far(job['where'], job['start']) or 'Nothing yet.')

def take_over(w, job, seen):
    """Claude ran out half way. ChatGPT carries on in the same place. Call with the lock held. True if it did."""
    if job['tool'] != 'claude' or no_cover():
        return False
    collect(w, job)
    try:
        launch(w, job['spec'], job['where'], 'codex', job)
    except (ValueError, OSError, RuntimeError) as e:
        w['notes'].append('ChatGPT could not take over: %s' % e)
        return False
    if job.get('shown'):
        threading.Thread(target=job['shown'].shutdown, daemon=True).start()
    return True

def begin(w, job):
    """Starts a job, or puts it in line. Call with the lock held."""
    tool, folder = who_does(w['tool']), job['folder']
    clash = job['edit'] and any(j['edit'] and j['folder'] == folder for j in jobs.values())
    where = folder
    # Unmerged work lives in the worker's own copy, so they carry on there.
    if job['edit'] and (clash or w.get('branch')):
        own = separate_copy(w, folder)
        if own:
            where = str(own)
        elif clash:
            busy = next(worker(i)['name'] for i, j in jobs.items() if j['edit'] and j['folder'] == folder)
            w.update(state='queued', why='%s is changing this project right now. %s starts when they finish.' % (busy, w['name']))
            waiting.append((w['id'], job))
            return
    elif job['edit'] and not clash:
        root = repo_root(folder)
        if root and not someone_in(root):
            save_point(root, 'Before %s started: %s' % (w['name'], title_of(job.get('title') or job['task'])))
        job['before'] = photograph(folder, 'Before %s started' % w['name'])
    launch(w, job, where, tool)

def launch(w, job, where, tool, old=None):
    """Starts the tool itself. old is the job that ran out of allowance, when ChatGPT is taking over half way."""
    folder, cover = job['folder'], tool != w['tool']
    session, fork = (w.get('cover_session'), False) if cover else (w.get('session'), w.get('fork', False))
    # Claude keeps chats per folder, so a chat cannot follow a worker into a separate copy.
    if session and tool == 'claude' and w.get('session_in') not in (None, where):
        session = None
    if old:
        session = None                              # a fresh start, told everything that matters
    pics = PICS / w['id']
    pics.mkdir(exist_ok=True)
    picture = pics / 'latest.png'
    tests = bool(job.get('tests')) and not job['edit']
    kit = job_kit(w)
    mouse = test_mouse(pics) if job['edit'] or tests else None
    before = (old['before'] if old else [n[:1500] for n in (w.get('notes') or [])[-3:]])
    first = ''
    if old:
        first = handover(w, old)
    elif cover and not session:
        first = 'You are standing in for another assistant whose allowance has run out. To your boss you are the same worker, called %s, at the same desk. This is what was said at this desk before. Check anything you rely on.\n%s\n\n' % (w['name'], '\n\n'.join(before) or 'Nothing yet.')
    elif not cover and w.get('covered'):
        first = 'While your allowance was used up, ChatGPT stood in for you at this desk. This is what it did. Things may have changed since you last looked, so look before you rely on what you remember.\n%s\n\n' % '\n\n'.join('Job: %s\nIt said: %s' % (c['task'], c['said'] or 'Nothing. It was stopped before it finished.') for c in w['covered'])
    if w.get('told') and not old:
        first += 'Since you last worked here:\n%s\nLook at the project as it is now before you rely on what you remember.\n\n' % '\n'.join('- ' + x for x in w.pop('told'))
    if tool == 'codex':
        mouse = apart(mouse)
    cmd = command(tool, job['edit'], job['programs'], session, fork, pics, tests, job.get('also') or (), kit.get('power') == 'look', mouse, where if cover else None)
    start = old['start'] if old else time.time()
    if not old:
        shutil.rmtree(pics / 'browser', ignore_errors=True)
    p = set_going(tool, cmd, where)
    jobs[w['id']] = {'p': p, 'stopped': False, 'edit': job['edit'], 'folder': folder, 'where': where, 'start': start, 'team': job.get('team'), 'untangle': job.get('untangle'), 'tool': tool, 'spec': job, 'before': before, 'said': [], 'seen': {}}
    if not old:
        steps[w['id']] = [{'at': start, 'text': 'Started: ' + title_of(job.get('title') or job['task'])}]
        w.update(state='working', why='', title=title_of(job.get('title') or job['task']), stamp=int(start), say='', notes=(w.get('notes') or [])[-3:], goal=in_plain(re.sub(r'\s+', ' ', job.get('title') or job['task']))[:170], began=int(start), did={})
    if cover:
        steps[w['id']].append({'at': time.time(), 'text': 'Claude ran out, so ChatGPT is carrying on' if old else 'Claude has run out, so ChatGPT is doing this one'})
        may = '' if job['edit'] and job['programs'] else ' This job is only for looking, so ChatGPT cannot change files or run programs.' if not job['edit'] and strict_codex(TOOLS['codex'], where)[1] else ' You did not tick "run programs", so ChatGPT cannot run any either.' if strict_codex(TOOLS['codex'], where)[1] else ' You did not tick "run programs". This version of ChatGPT cannot be stopped from running them, so it is kept %s, with no internet.' % ('inside the project folder' if job['edit'] else 'to looking only')
        if tests:
            may = ' ChatGPT can run the tests but cannot change any files.'
        w['notes'] = ((w.get('notes') or []) + ['%s %s %s%s' % (out_words('claude'), 'ChatGPT has taken over this job and is carrying on from where it stopped.' if old else 'ChatGPT is doing this job instead.', back('claude'), may)])[-10:]
        w['cover'] = {'half': bool(old), 'at': int(time.time())}
        w['covered'] = ((w.get('covered') or []) + [{'task': (job.get('title') or job['task'])[:600], 'said': '', 'at': int(time.time())}])[-5:]
        save()
    else:
        w.pop('cover', None)
    say_so = ''
    if mouse:
        with contextlib.suppress(OSError):
            page = front_page(where)
            if page is not None:
                jobs[w['id']]['shown'], at = show_folder(where)
            say_so = TEST_MOUSE % (TEST_AT % (at + page) + '.' if page is not None else TEST_NOT_AT)
    if tests and any(j['edit'] and j['folder'] == folder and j['where'] == folder for i, j in jobs.items() if i != w['id']):
        say_so += '\nSomebody is changing this project while you test it, so it may change under you. Reload before each test, and if it changes half way, say so and test that part again.'
    if w.get('broke') and where != folder:
        say_so += '\nLast time your work was joined to the main project it would not start, so it was taken out again. This is what it said:\n%s' % w.pop('broke')
    prompt = first + (kit['brief'] + "\n\nThe job from your boss:\n" if kit.get('brief') else '') + job['task'] + RULES + MOUSE + say_so + (OWN_COPY if where != folder else '') + (PICTURE % picture + LIVE % (pics / 'live.png') if job['edit'] else LOOK + (LIVE % (pics / 'live.png') if tests else ''))
    threading.Thread(target=follow, args=(w['id'], p, prompt, start, picture), daemon=True).start()

def feed(p, prompt):
    with contextlib.suppress(OSError, ValueError):
        p.stdin.write(prompt)
        p.stdin.close()

def follow(wid, p, prompt, start, picture):
    threading.Thread(target=feed, args=(p, prompt), daemon=True).start()
    with lock:
        w = worker(wid)
        running = jobs[wid]
        seen = running['seen']
    threading.Thread(target=gather, args=(w, running), daemon=True).start()
    last, tool = '', running['tool']
    def step(text):
        if text:
            with lock:
                count(w, text)
                s = steps.setdefault(wid, [])
                if not s or s[-1]['text'] != text:
                    s.append({'at': time.time(), 'text': text})
                    del s[:-12]
    def show(raw):
        if kind_of(raw[:12]) and len(raw) < 15_000_000:
            with contextlib.suppress(OSError):
                new = picture.with_name('live.new')
                new.write_bytes(raw)
                new.replace(picture.with_name('live.png'))
    for text in events(tool, p.stdout, seen, step, show, p):
        last = text
        running['said'].append(spoken(text)[0][:6000])
        clean, say = spoken(text)
        clean = re.sub(r'(?im)^\W*VERDICT:\W*(PASS|FIX).*$', lambda m: 'Verdict: ' + ('it passes.' if m.group(1).upper() == 'PASS' else 'it needs fixing.'), clean)
        if in_plain(clean):
            step('“%s”' % title_of(in_plain(clean)))
        with lock:
            if clean:
                w['notes'] = ((w.get('notes') or []) + [clean[:6000]])[-10:]
            w['say'], w['stamp'] = say or w.get('say', ''), int(time.time())
    code = p.wait()
    with lock:
        job = jobs[wid]
        good = not code and seen.get('done') and not seen.get('error')
        spent = None if good or job['stopped'] else ran_out(tool, seen)
        if spent:
            db['limits'][tool] = spent
            if tool == 'claude' and seen.get('session'):
                remember(seen['session'])           # so Claude can pick its own chat up again when it is back
                w.update(session=seen['session'], fork=False, session_in=job['where'])
            if take_over(w, job, seen):
                return
        elif good and (db['limits'].get(tool) or {}).get('at', start) < job['start']:
            db['limits'].pop(tool, None)
        jobs.pop(wid)
        collect(w, job)
        if job.get('shown'):
            threading.Thread(target=job['shown'].shutdown, daemon=True).start()
        if seen.get('session'):
            remember(seen['session'])
            if tool != w['tool']:
                w['cover_session'] = seen['session']
            elif good or not w.get('session'):
                w.update(session=seen['session'], fork=False, session_in=job['where'])
        if tool != w['tool'] and w.get('covered'):
            w['covered'][-1]['said'] = ('' if good else 'It did not finish. ') + '\n\n'.join(job['said'])[-2500:]
        elif good:                                  # they have been told what ChatGPT did
            for k in ('covered', 'cover_session'):
                w.pop(k, None)
        w['state'] = 'stopped' if job['stopped'] else 'ready' if good else 'stuck'
        if w['state'] == 'stuck':
            fault = plain_fault(tool, seen.get('error') or seen.get('tail') or 'The tool stopped without saying why.')
            if spent:
                both = tool == 'codex' and tool != w['tool']
                fault = ('Claude and ChatGPT have both run out. %s %s' % (back('claude'), back('codex')) if both or tool == 'claude' and cover_on() and out('codex') else ' '.join(x for x in (out_words(tool), back(tool), no_cover() if tool == 'claude' else '') if x)) + ' What was done so far is safe. Give them the job again then.'
            elif tool != w['tool']:
                fault = 'ChatGPT was standing in because Claude has run out, and it stopped too. %s %s' % (fault, back('claude'))
            w['notes'] = ((w.get('notes') or []) + ['This job did not finish. ' + fault.strip()])[-10:]
        w['stamp'] = int(time.time())
        if job['edit']:
            with contextlib.suppress(OSError):
                s = picture.stat()
                if s.st_mtime >= start - 1 and s.st_size < 15_000_000 and kind_of(picture.read_bytes()[:12]):
                    w['shot'] = int(s.st_mtime)
        if job['edit'] and job['where'] == job['folder']:
            with contextlib.suppress(RuntimeError, OSError):
                root = repo_root(job['folder'])
                if root and not someone_in(root):
                    save_point(root, '%s: %s' % (w['name'], w['title']))
            with contextlib.suppress(RuntimeError, OSError):
                can_undo(w, job['folder'], job['spec'].get('before'), w['title'])
        if job['where'] != job['folder']:
            try:
                if job.get('untangle'):
                    untangled(w, job, good)
                git(w['copy'], 'add', '-A')
                if git(w['copy'], 'status', '--porcelain'):
                    git(w['copy'], 'commit', '-m', '%s: %s' % (w['name'], w['title']))
                if git(w['copy_root'], 'rev-list', '--count', 'HEAD..' + w['copy_branch']) != '0':
                    w['branch'] = w['copy_branch']
            except (RuntimeError, OSError) as e:
                w['notes'].append('Their separate copy could not be saved: %s' % e)
        steps.setdefault(wid, []).append({'at': time.time(), 'text': {'ready': 'Finished', 'stopped': 'Stopped'}.get(w['state'], 'Got stuck')})
        w['past'] = steps[wid][-8:]                 # so the board still has news after a restart
        save()
        next_in_line()
        if job.get('team'):
            team_step(job['team'], w, w['state'] == 'ready', last, bool(spent))
    if job['edit']:
        look_at(w, job['where'], 'How the project looks after this job')

# ---------------------------------------------------------------- pictures for the wall board
KEEP = 8
def whole(raw):
    """Is this a picture, and has all of it been written?"""
    k = kind_of(raw[:12])
    return 2000 < len(raw) < 15_000_000 and (k == 'image/png' and raw[-8:-4] == b'IEND' or k == 'image/jpeg' and raw[-2:] == b'\xff\xd9' or k in ('image/webp', 'image/gif'))

def keep_picture(w, raw, words, at=None):
    """Adds a real picture to this worker's last few. The same picture is never kept twice. Call with the lock held."""
    if not whole(raw):
        return
    sum_, roll = hashlib.sha1(raw).hexdigest()[:12], w.setdefault('roll', [])
    if any(q.get('sum') == sum_ for q in roll):
        return
    n = max(int((at or time.time()) * 1000), roll[-1]['n'] + 1 if roll else 0)
    d = PICS / w['id'] / 'roll'
    d.mkdir(parents=True, exist_ok=True)
    (d / ('%d.png' % n)).write_bytes(raw)
    roll.append({'n': n, 'text': words[:90], 'sum': sum_})
    did = w.setdefault('did', {})
    did['pictures'] = did.get('pictures', 0) + 1
    for old in roll[:-KEEP]:
        with contextlib.suppress(OSError):
            (d / ('%d.png' % old['n'])).unlink()
    del roll[:-KEEP]

DULL = re.compile(r'^(Taking|Looking|Started|Running a program|Searching|Reading|Waiting|Checking (for|that|the)|Sav(e|ing)\b|“)')
def collect(w, job):
    """Picks up every new picture a job has made. Call with the lock held."""
    d, known = PICS / w['id'], job.setdefault('known', {})
    found = [d / 'live.png', d / 'latest.png']
    with contextlib.suppress(OSError):
        found += [f for f in (d / 'browser').iterdir() if f.suffix.lower() in ('.png', '.jpg', '.jpeg')]
    fresh = []
    for f in found:
        with contextlib.suppress(OSError):
            m = f.stat().st_mtime
            if m >= job['start'] and known.get(f.name) != m:
                fresh.append((m, f))
    for m, f in sorted(fresh)[-KEEP:]:
        with contextlib.suppress(OSError):
            raw = f.read_bytes()
            if whole(raw):
                known[f.name] = m
                lately = [s['text'] for s in steps.get(w['id'], []) if s['at'] <= m + 1 and not DULL.match(s['text'])]
                keep_picture(w, raw, lately[-1] if lately else w.get('title', ''), m)

def gather(w, job):
    last, seen_changes, turn = time.time(), 0, 0
    while job['p'].poll() is None:
        time.sleep(2)
        with lock:
            if jobs.get(w['id']) is not job:
                return
            collect(w, job)
            n = (w.get('did') or {}).get('changes', 0)
        turn += 1
        chat = job['seen'].get('session')
        if job['tool'] == 'codex' and chat and turn % 8 == 0 and meter(chat)[1]:
            job['seen']['credits'] = True           # the allowance is gone and it has started on paid credits. Never do that
            kill(job['p'])
            return
        if job['edit'] and n > seen_changes and time.time() - last > 150:
            seen_changes, last = n, time.time()     # they are busy changing things, so see how it is coming along
            look_at(w, job['where'], 'How the project looks right now', job)

def look_at(w, folder, words, job=None):
    with lock:
        p = next((dict(p) for p in db['projects'] if p['id'] == w['project']), None)
    raw = snap_project(p, folder) if p else None
    if raw:
        with lock:
            if (not job or jobs.get(w['id']) is job) and w in db['workers']:
                keep_picture(w, raw, words)
                save()

def look_round():
    """Once, a little after opening: a picture of each project as it is now, so no board is empty."""
    time.sleep(25)
    for p in state()['projects']:
        key = re.sub(r'[^\w-]', '', p['id'])
        with lock:
            old = db.setdefault('looks', {}).get(key, {})
        if time.time() - old.get('n', 0) / 1000 < 6 * 3600 and (PICS / key / 'look.png').is_file():
            continue
        raw = snap_project(p)
        if raw:
            with contextlib.suppress(OSError), lock:
                (PICS / key).mkdir(exist_ok=True)
                (PICS / key / 'look.png').write_bytes(raw)
                db['looks'][key] = {'n': int(time.time() * 1000), 'text': 'How the project looks now'}
                save()

def count(w, text):
    """Small tallies for the board, from what the tool really did."""
    k = 'changes' if text.startswith('Changing') else 'presses' if re.match(r'(Clicking|Dragging|Typing|Pressing|Scrolling|Moving|Choosing)\b', text) else 'checks' if re.match(r'(Running the tests|Testing|Checking)\b', text) else ''
    if k:
        did = w.setdefault('did', {})
        did[k] = did.get(k, 0) + 1

# ---------------------------------------------------------------- jobs people are hired for
JOBS = {}
with contextlib.suppress(OSError, ValueError, KeyError):
    JOBS = {j['id']: j for j in json.loads((BASE / 'jobs.json').read_text('utf8'))['jobs']}
def job_kit(w):
    return JOBS.get(w.get('job')) or {}

steps = {}     # worker id -> the last few things they did, for the wall board. Not saved.
def live_picture(wid):
    """The newest picture from the job that is running now."""
    j = jobs.get(wid)
    best = None
    for n in ('live.png', 'latest.png') if j else ():
        with contextlib.suppress(OSError):
            f = PICS / wid / n
            m = f.stat().st_mtime
            if m >= j['start'] and (not best or m > best[0]):
                best = (m, f)
    return best

# ---------------------------------------------------------------- teams: several people on one job
# Builders do the work, then checkers look at it. If a checker finds a problem it goes back to the builders, twice at most.
FIXES = 2
CHECKS = ['Read what was changed and look for mistakes: things that are wrong, missing, or broken by the change.',
          'Try to prove that it does not do what the boss asked. Run the tests, or the thing itself, if you can.',
          'Look at it as the person who will use it: is anything confusing, ugly, unfinished or left out?',
          'Look for anything risky: lost files or data, passwords left in files, things that will be slow, and old features that no longer work.']
def team_of(tid):
    return next((t for t in db['teams'] if t['id'] == tid), None)

def send(t, ids, make):
    """Gives each person their job. make(worker, number) returns the job."""
    t['left'], t['said'] = list(ids), {}
    for n, i in enumerate(ids):
        w = worker(i)
        if i in jobs or w['state'] == 'queued':
            return team_stop(t, '%s was already busy.' % w['name'])
        try:
            begin(w, {'folder': t['folder'], 'team': t['id'], 'title': t['task'], 'programs': t['programs'], **make(w, n)})
        except (ValueError, OSError, RuntimeError) as e:
            w.update(state='stuck', why='', notes=(w.get('notes') or []) + ['Could not start: %s' % e])
            return team_stop(t, '%s could not start.' % w['name'])
    save()

def team_stop(t, why):
    if t['phase'] not in ('plan', 'build', 'check'):
        return
    t.update(phase='stopped', trouble=why, stamp=int(time.time()))
    who = t['builders'] + t['checkers']
    waiting[:] = [x for x in waiting if x[0] not in who]
    for w in db['workers']:
        if w['id'] in who:
            if w['state'] == 'queued':
                w.update(state='stopped', why='')
            elif jobs.get(w['id'], {}).get('team') == t['id']:
                jobs[w['id']]['stopped'] = True
                kill(jobs[w['id']]['p'])
    save()

def build(t, parts):
    t.update(phase='build', parts=parts)
    names = [worker(i)['name'] for i in t['builders'][:len(parts)]]
    def job(w, n):
        others = '\n'.join('- %s: %s' % (names[k], q) for k, q in enumerate(parts) if k != n)
        return {'edit': True, 'task': 'You are a builder in a team working on this job from your boss:\n%s\n\n%s' % (t['task'],
            'Your part is:\n%s\n\nOther people are doing these parts at the same time, so leave them alone:\n%s' % (parts[n], others) if others else 'Do all of it.')
            + ('\n\nWhen you finish, someone else will check your work.' if t['checkers'] else '')}
    send(t, t['builders'][:len(parts)], job)

def check_work(t):
    t['phase'] = 'check'
    who = [worker(i) for i in t['builders'][:len(t['parts'])]]
    report = '\n\n'.join('%s worked in %s\nTheir part: %s\nThey said: %s' % (w['name'], w.get('copy') if w.get('branch') else t['folder'], t['parts'][n], t['built'].get(w['id'], '')[:3000]) for n, w in enumerate(who))
    also = [w['copy'] for w in who if w.get('branch')]
    send(t, t['checkers'], lambda w, n: {'edit': False, 'tests': t['programs'], 'also': also, 'task':
        'You are a checker in a team. You did not do this work and you must not change it. The job from your boss was:\n%s\n\n%s\n\nYour check: %s\nDo not take their word for it. Look for yourself, and only report problems you can point to.\nJust before your last line, write one line that is exactly VERDICT: PASS if it is good enough, or VERDICT: FIX if something must be put right. If it is FIX, list what must change and where.' % (t['task'], report, CHECKS[n % len(CHECKS)])})

def team_step(tid, w, good, text, spent=False):
    """Somebody in a team has finished. Works out what happens next. Call with the lock held."""
    t = team_of(tid)
    if not t or t['phase'] not in ('plan', 'build', 'check') or w['id'] not in t['left']:
        return
    if not good:
        return team_stop(t, '%s %s, so the team has stopped.' % (w['name'], 'was stopped' if w['state'] == 'stopped' else 'ran out of allowance' if spent else 'got stuck'))
    t['left'].remove(w['id'])
    t['said'][w['id']] = spoken(text)[0][:6000]
    t['stamp'] = int(time.time())
    if t['phase'] == 'plan':
        parts = [x.strip()[:1500] for x in re.findall(r'(?m)^\W*PART:\s*(.+)$', text)][:len(t['builders'])]
        return build(t, parts or [t['task']])
    if t['left']:
        return save()
    if t['phase'] == 'build':
        t['built'] = dict(t['said'])
        if t['checkers']:
            return check_work(t)
        t.update(phase='done', verdict='unchecked')
        return save()
    marks = {i: re.findall(r'(?im)^\W*VERDICT:\W*(PASS|FIX)', s) for i, s in t['said'].items()}
    t['passed'] = sum(m[-1:] == ['PASS'] or m[-1:] == ['pass'] for m in marks.values())
    if t['passed'] == len(t['checkers']):
        t.update(phase='done', verdict='passed')
        return save()
    if t['round'] >= FIXES:
        t.update(phase='done', verdict='failed')
        return save()
    t['round'] += 1
    found = '\n\n'.join('%s said:\n%s' % (worker(i)['name'], s) for i, s in t['said'].items() if marks[i][-1:] not in (['PASS'], ['pass']))
    t['phase'] = 'build'
    send(t, t['builders'][:len(t['parts'])], lambda w, n: {'edit': True, 'task': 'Your team is working on this job from your boss:\n%s\n\nYour part was:\n%s\n\nThe checkers found problems. Put right the ones in your part. If one is wrong, say why instead. If none are yours, change nothing and say so.\n\n%s' % (t['task'], t['parts'][n], found)})

def team_start(b):
    p = adopt(b.get('project'))
    task = text(b, 'task', 12000, 'Tell them what you want done first')
    tool = b.get('tool')
    if not TOOLS.get(tool):
        raise ValueError('That tool is not installed here')
    who_does(tool)
    if any(t['project'] == p['id'] and t['phase'] in ('plan', 'build', 'check') for t in db['teams']):
        raise ValueError('A team is already working on this project. Stop them first, or wait.')
    many = {}
    for k, low in (('builders', 1), ('checkers', 0)):
        many[k] = b.get(k)
        if type(many[k]) is not int or not low <= many[k] <= 4:
            raise ValueError('Pick how many people you want')
    if not p['folder']:
        p['folder'] = folder_of(text(b, 'folder', 500))
    folder = folder_of(p['folder'])
    t = {'id': 't-' + secrets.token_hex(4), 'project': p['id'], 'task': task, 'folder': folder, 'programs': b.get('run') is True, 'tool': tool, 'phase': 'plan', 'round': 0, 'parts': [], 'left': [], 'said': {}, 'built': {}, 'trouble': '', 'verdict': '', 'stamp': int(time.time())}
    for k, role in (('builders', 'builder'), ('checkers', 'checker')):
        free = [w['id'] for w in db['workers'] if w['project'] == p['id'] and w.get('role') == role and not w.get('job') and w['tool'] == tool and w['id'] not in jobs and w['id'] not in asking and w['state'] not in ('working', 'queued') and not w.get('branch') and w.get('folder') in (None, folder)][:many[k]]
        for w in db['workers']:                     # somebody with no job yet can take the role
            if len(free) < many[k] and w['project'] == p['id'] and not w.get('role') and not w.get('job') and not w['stamp'] and w['state'] == 'idle' and w['tool'] == tool:
                w['role'] = role
                free.append(w['id'])
        while len(free) < many[k]:
            w = new_worker(p['id'], spare_name(), tool)
            w['role'] = role
            free.append(w['id'])
        for i in free:
            worker(i)['folder'] = folder
        t[k] = free
    db['teams'] = [x for x in db['teams'] if x['project'] != p['id']] + [t]
    if len(t['builders']) > 1:
        send(t, t['builders'][:1], lambda w, n: {'edit': False, 'task': 'You lead a team of %d builders. Your boss wants this:\n%s\n\nLook at the project, then split the job into at most %d parts that can be done at the same time. Two parts must never need to change the same file. Fewer parts is better than parts that overlap, and one part is fine for a small job. Do not do the work yet.\nWrite each part on its own line, starting with PART: and saying in full what to do and which files it covers.' % (len(t['builders']), task, len(t['builders']))})
    else:
        build(t, [task])
    save()
    return {'id': t['id'], 'project': p['id']}

def next_in_line():
    for item in list(waiting):
        wid, job = item
        if any(j['edit'] and j['folder'] == job['folder'] for j in jobs.values()):
            continue
        waiting.remove(item)
        w = next((w for w in db['workers'] if w['id'] == wid), None)
        if w and w['state'] == 'queued':
            try:
                begin(w, job)
            except (ValueError, OSError, RuntimeError) as e:
                w.update(state='stuck', why='', notes=(w.get('notes') or []) + ['Could not start: %s' % e])
                if job.get('team') and team_of(job['team']):
                    team_stop(team_of(job['team']), '%s could not start.' % w['name'])
            save()

def kill(p):
    if p.poll() is not None:
        return
    if WINDOWS:
        subprocess.run(['taskkill', '/T', '/F', '/PID', str(p.pid)], capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW)
    else:
        with contextlib.suppress(OSError):
            os.killpg(p.pid, signal.SIGKILL)

node_there = False
asking = {}
@atexit.register
def goodbye():
    for j in list(jobs.values()):
        kill(j['p'])
    for p in list(asking.values()):
        kill(p)

ASK = {'progress': 'Where are we up to? What is done, what is left, and how do you know?', 'blockers': 'What is holding you up, and what would fix it?', 'review': 'Look at the current state of your work. What is the biggest problem, and what would you fix first?', 'challenge': 'Argue against your own approach. What could go wrong, and is there a simpler way?', 'praise': 'Your boss is pleased with you. What part are you most proud of, and what is the evidence that it works?'}

def ask(w, question):
    """Puts a meeting question to somebody. They can look but not change anything."""
    asked = question
    where = w.get('session_in') or w['folder']
    try:
        tool = who_does(w['tool'])
    except ValueError:
        db['answers'][w['id']] = {'text': 'I cannot answer yet. ' + ' '.join(x for x in (out_words(w['tool']), back(w['tool']), no_cover() if w['tool'] == 'claude' else '') if x), 'say': '', 'at': time.time()}
        return save()
    cover = tool != w['tool']
    if cover:
        cmd = command(tool, False, False, w.get('cover_session'), False, PICS, cover=where)
        question = 'You are standing in for another assistant whose allowance has run out. This is what was said at this desk before. Go by this and by the project in this folder:\n%s\n\n' % '\n\n'.join(n[:2000] for n in (w.get('notes') or [])[-6:]) + question
    else:
        cmd = command(tool, False, False, w['session'], w.get('fork', False) or w['kind'] == 'seen', PICS)
    p = set_going(tool, cmd, where)
    asking[w['id']] = p
    def listen():
        threading.Thread(target=feed, args=(p, 'You are in a meeting. ' + question + ' Answer in under 60 words.' + RULES + LOOK), daemon=True).start()
        seen, last = {}, ''
        for text in events(tool, p.stdout, seen, p=p):
            last = text
        p.wait()
        clean, say = spoken(last)
        with lock:
            asking.pop(w['id'], None)
            if seen.get('session'):
                remember(seen['session'])
            spent = None if clean and not seen.get('error') else ran_out(tool, seen)
            if spent:
                db['limits'][tool] = spent
                return ask(w, asked)                # ChatGPT answers instead, or they say when they are back
            db['answers'][w['id']] = {'text': clean or 'I could not answer that. ' + plain_fault(tool, seen.get('error') or seen.get('tail') or ''), 'say': say, 'at': time.time()}
            save()
    threading.Thread(target=listen, daemon=True).start()

def remember(session):
    if session not in db['own']:
        db['own'] = (db['own'] + [session])[-2000:]

def title_of(text):
    text = re.sub(r'(?i)^\s*continuing from (?=\[)', '', text or '')
    text = re.sub(r'https?://\S+', '', re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', text))
    text = re.sub(r'\s+', ' ', text).strip(' .,-#*')
    if text.isupper() and len(text) > 12:
        text = text.capitalize()
    if len(text) <= 46:
        return text[:1].upper() + text[1:]
    return (text[:46].rsplit(' ', 1)[0] + '…')[:1].upper() + (text[:46].rsplit(' ', 1)[0] + '…')[1:]

def kind_of(head):
    return 'image/png' if head.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if head.startswith(b'\xff\xd8\xff') else 'image/webp' if head[:4] == b'RIFF' and head[8:12] == b'WEBP' else 'image/gif' if head[:4] == b'GIF8' else None

# ---------------------------------------------------------------- chats already on this PC
def open_chat(path):
    if path.suffix != '.zst':
        return open(path, 'rb')
    try:
        from compression import zstd            # Python 3.14 and later
        return zstd.open(path, 'rb')
    except ImportError:
        import zstandard
        raw = open(path, 'rb')
        return io.BufferedReader(zstandard.ZstdDecompressor().stream_reader(raw, closefd=True))

def request_in(text):
    """Codex puts attachments and references above the real request."""
    m = re.search(r'(?im)^#+ *my request[^\n]*\n(.*)', text, re.S)
    return (m.group(1) if m else text).strip()

DATED = re.compile(r'[\\/]Documents[\\/]Codex[\\/]\d{4}-\d\d-\d\d[\\/]', re.I)
def parts(path):
    return [x for x in re.split(r'[\\/]+', path) if x]

def inside(folder, top):
    a, b = (os.path.normcase(os.path.abspath(x)) for x in (folder, top))
    return a == b or a.startswith(b.rstrip(os.sep) + os.sep)

def throwaway(folder):
    """Somewhere things are only tried out. A test is not a project."""
    return bool(folder) and inside(folder, os.path.realpath(tempfile.gettempdir()))

def base_of(cwd):
    """The project a chat's folder belongs to. A separate copy, or a folder inside a project, counts as the project itself."""
    if not cwd:
        return ''
    m = re.match(r'(.+?)[\\/]\.claude[\\/]worktrees[\\/]', cwd + os.sep)
    spot = Path(m.group(1) if m else cwd)
    top = None
    with contextlib.suppress(OSError, ValueError):
        for d in (spot, *spot.parents):
            if inside(HOME, d):                     # never take the whole user folder for a project
                break
            g = d / '.git'
            if g.is_dir():
                top = d
                break
            if g.is_file():                         # a Git copy: this names the project it was copied from
                m = re.match(r'gitdir:\s*(.+?)[\\/]\.git[\\/]worktrees[\\/]', g.read_text('utf8', errors='replace'))
                top = Path(m.group(1)) if m else d
                break
    owners = [p for p in list(db['projects']) if p.get('folder') and not inside(HOME, p['folder']) and inside(spot, p['folder']) and (not top or inside(p['folder'], top))]
    if owners:
        return max(owners, key=lambda p: len(p['folder']))['folder']
    return str(top or spot)

def room_for(r):
    """One project, one room, however many people work on it. Returns the room's name and folder, or None if it gets no room."""
    if inside(r['cwd'] or HOME, DATA / 'copies'):   # an office worker's own copy. They already have a desk in the project's room
        return None
    base = base_of(r['cwd'])
    p = next((p for p in list(db['projects']) if p.get('folder') and base and inside(base, p['folder']) and inside(p['folder'], base)), None)
    if p:
        return p['name'], p['folder']
    name = room_name(base, r['files'], r['title'])
    if name == 'Codex chats':
        if throwaway(r['cwd']):
            return None
        if r['tool'] == 'claude':
            name = 'Claude chats'
    return name, base if room_name(base, []) == name else ''

def room_name(cwd, files, asked=''):
    """Codex and Claude often work in throwaway folders. If so, go by the files they changed."""
    home = parts(str(HOME))
    def pretty(s):
        return s[:40]
    c = parts(cwd)
    loose = DATED.search(cwd + '/') or throwaway(cwd) or [x.lower() for x in c] == [x.lower() for x in home] or len(c) <= 1
    if not loose:
        if 'worktrees' in c and c.index('worktrees') < len(c) - 1:
            return pretty(c[-1])
        return pretty(c[-1])
    votes = collections.Counter()
    for f in files:
        if DATED.search(f) or re.search(r'[\\/](AppData|Temp|\.codex|\.claude)[\\/]', f, re.I):
            continue
        q = parts(f)[:-1]
        if [x.lower() for x in q[:len(home)]] == [x.lower() for x in home]:
            q = q[len(home):]
        elif q and q[0].endswith(':'):
            q = q[1:]
        while q and q[0].lower() in ('documents', 'downloads', 'desktop', 'github', 'projects', 'source', 'repos', 'onedrive', 'codex'):
            q = q[1:]
        if q:
            votes[q[0]] += 1
    if votes:
        return pretty(votes.most_common(1)[0][0])
    repo = re.search(r'github\.com/[\w.-]+/([\w.-]+)', asked)
    return pretty(re.sub(r'\.git$', '', repo.group(1))) if repo else 'Codex chats'

def picture_from(url, sid):
    m = re.match(r'data:image/(png|jpe?g|webp|gif);base64,', url)
    if not m or len(url) > 24_000_000:
        return 0
    try:
        blob = base64.b64decode(url[m.end():])
    except ValueError:
        return 0
    if len(blob) < 4000 or not kind_of(blob[:12]):
        return 0
    d = PICS / sid
    d.mkdir(exist_ok=True)
    (d / 'latest.png').write_bytes(blob)
    return 1

KEYS = (b'"session_meta"', b'"UserMessage"', b'"user_message"', b'"AgentMessage"', b'"agent_message"', b'"task_started"', b'"task_complete"', b'"turn_aborted"', b'"FileChange"', b'data:image/')
def read_codex(path):
    r = {'tool': 'codex', 'title': '', 'notes': [], 'files': [], 'open': False}
    pic = None
    with open_chat(path) as f:
        for line in f:
            if not any(k in line for k in KEYS):
                continue
            try:
                e = json.loads(line)
            except ValueError:
                continue
            p = e.get('payload') or {}
            t = p.get('type')
            if e.get('type') == 'session_meta':
                r['id'], r['cwd'] = p.get('id') or p.get('session_id'), p.get('cwd') or ''
                src = p.get('source')
                if isinstance(src, dict):
                    sub = src.get('subagent')
                    if not (isinstance(sub, dict) and 'thread_spawn' in sub):
                        return None                     # Codex's own background checks
                    r['name'] = (sub['thread_spawn'] or {}).get('agent_nickname') or ''
            elif t in ('item_completed', 'agent_message', 'user_message'):
                i = p.get('item') or p
                k = i.get('type', '')
                if k == 'FileChange':
                    r['files'] += list(i.get('changes') or {})[:40]
                    continue
                text = i.get('message') or '\n'.join(c.get('text', '') for c in i.get('content') or [] if isinstance(c, dict))
                if not isinstance(text, str) or not text.strip():
                    continue
                if k in ('UserMessage', 'user_message'):
                    r['ours'] = r.get('ours') or OURS in text
                    r['asked'] = request_in(text)
                    r['title'] = r['title'] or r['asked']
                elif k in ('AgentMessage', 'agent_message') and (not r['notes'] or r['notes'][-1] != text):
                    r['notes'] = (r['notes'] + [text[:6000]])[-6:]
            elif t == 'task_started':
                r['open'] = True
            elif t in ('task_complete', 'turn_aborted'):
                r['open'] = False
            elif t in ('custom_tool_call_output', 'function_call_output') and isinstance(p.get('output'), list):
                for o in p['output']:
                    if isinstance(o, dict) and str(o.get('image_url', '')).startswith('data:image/'):
                        pic = o['image_url']
    if r.get('id'):
        r['pic'] = pic
        return r

def read_claude(path):
    r = {'tool': 'claude', 'title': '', 'notes': [], 'files': [], 'open': False, 'id': path.stem, 'cwd': ''}
    pic, named = None, ''
    with open(path, 'rb') as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if not isinstance(e, dict) or e.get('isSidechain'):
                continue
            r['cwd'] = r['cwd'] or e.get('cwd') or ''
            named = e.get('customTitle') or e.get('aiTitle') or (e.get('summary') if e.get('type') == 'summary' else '') or named
            m = e.get('message') or {}
            body = m.get('content') if isinstance(m, dict) else None
            blocks = [{'type': 'text', 'text': body}] if isinstance(body, str) else body or []
            for c in blocks:
                if not isinstance(c, dict):
                    continue
                k = c.get('type')
                if k == 'text' and (c.get('text') or '').strip():
                    text = c['text'].strip()
                    if e.get('type') == 'user' and OURS in text:
                        r['ours'] = True
                    if e.get('type') == 'user' and not e.get('isMeta') and not text.startswith('<'):
                        r['title'] = r['title'] or text
                        r['open'] = True
                    elif e.get('type') == 'assistant' and (not r['notes'] or r['notes'][-1] != text):
                        r['notes'] = (r['notes'] + [text[:6000]])[-6:]
                elif k == 'tool_use' and isinstance(c.get('input'), dict) and c['input'].get('file_path') and c.get('name') in ('Edit', 'Write', 'MultiEdit'):
                    r['files'].append(str(c['input']['file_path']))
                elif k == 'tool_result' and isinstance(c.get('content'), list):
                    for o in c['content']:
                        s = o.get('source') if isinstance(o, dict) and o.get('type') == 'image' else None
                        if isinstance(s, dict) and s.get('type') == 'base64':
                            pic = 'data:%s;base64,%s' % (s.get('media_type'), s.get('data'))
            if e.get('type') == 'assistant' and isinstance(m, dict) and m.get('stop_reason') == 'end_turn':
                r['open'] = False
    if r['title'] and r['cwd']:
        r['title'], r['pic'] = named or r['title'], pic
        return r

cache, chats, trouble = {}, [], {}
def scan():
    global chats
    roots = [(Path(os.environ.get('CODEX_HOME') or HOME / '.codex') / 'sessions', '**/rollout-*.jsonl*', read_codex), (Path(os.environ.get('CLAUDE_CONFIG_DIR') or HOME / '.claude') / 'projects', '*/*.jsonl', read_claude)]
    files = []
    for root, pattern, reader in roots:
        with contextlib.suppress(OSError):
            for f in root.glob(pattern):
                with contextlib.suppress(OSError):
                    s = f.stat()
                    if s.st_mtime > time.time() - DAYS * 86400 and s.st_size:
                        files.append((s.st_mtime, s.st_size, f, reader))
    files.sort(key=lambda x: -x[0])
    names = {}
    with contextlib.suppress(OSError, ValueError):
        for line in open(roots[0][0].parent / 'session_index.jsonl', encoding='utf8', errors='replace'):
            with contextlib.suppress(ValueError):
                d = json.loads(line)
                names[d.get('id')] = d.get('thread_name')
    found, rooms, ids = [], collections.Counter(), set()
    for mtime, size, f, reader in files[:MAX_FILES]:
        key = str(f)
        if cache.get(key, (0,))[0] != (mtime, size):
            r = None
            if size < 60_000_000:
                try:
                    r = reader(f)
                    trouble.pop('read', None)
                except ImportError:
                    trouble['zstd'] = 'Some older Codex chats are compressed and need one small add-on. Close the office and run Start.cmd again while online.'
                    continue
                except Exception as e:              # one odd chat must not hide the rest
                    trouble['read'] = 'One chat could not be read (%s)' % type(e).__name__
            if r:
                r['shot'] = int(mtime) if r.get('pic') and picture_from(r['pic'], 's-' + re.sub(r'[^\w-]', '', r['id'])) else 0
                r.pop('pic', None)
                r['files'] = r['files'][-400:]
            cache[key] = ((mtime, size), r)
        r = cache[key][1]
        # A chat that was continued later is saved as several files. Keep the newest.
        if not r or r['id'] in ids or r['id'] in db['own'] or r.get('ours') or 's-' + r['id'] in db['hidden']:
            continue
        ids.add(r['id'])
        place = room_for(r)                         # asked every time, because projects come and go
        if not place:
            continue
        r = {**{k: v for k, v in r.items() if k != 'files'}, 'room': place[0], 'base': place[1]}
        rooms[r['room'].lower()] += 1
        # Past the newest MAX_CHATS, a quiet project still gets a room and its two newest chats.
        if rooms[r['room'].lower()] > (MAX_ROOM if len(found) < MAX_CHATS else 2):
            continue
        found.append({**r, 'title': names.get(r['id']) or r['title'], 'stamp': int(mtime)})
        if len(found) % 12 == 0:
            with lock:
                chats = list(found)
    with lock:
        chats = found

def watch():
    while True:
        look_again()
        try:
            scan()
        except Exception as e:
            trouble['scan'] = 'Looking for chats failed: %s' % e
        time.sleep(4)

def seen_worker(c):
    fresh = time.time() - c['stamp']
    state = 'working' if c['open'] and fresh < 900 else 'stopped' if c['open'] and fresh < 2 * 86400 else 'ready' if fresh < 2 * 86400 else 'done'
    wid = 's-' + c['id']
    return {'id': wid, 'kind': 'seen', 'tool': c['tool'], 'name': c.get('name', ''), 'title': title_of(c['title']) or 'Untitled chat', 'state': state, 'notes': c['notes'], 'say': '', 'stamp': c['stamp'], 'shot': c['shot'], 'session': c['id'], 'folder': c['cwd'], 'talk': True, 'answer': db['answers'].get(wid)}

# ---------------------------------------------------------------- the voice
# voice.py says whatever cannot be recorded beforehand. It runs with its own Python in voice/env, is started by the
# first line anybody needs, and closes after a quarter of an hour of silence. Without it the page uses the browser's voice.
VOICES = {'bm_george', 'bf_emma', 'bm_fable', 'am_michael', 'am_puck', 'am_fenrir', 'af_heart', 'bf_isabella', 'af_bella', 'af_sarah'}
VOICE_PY = BASE / 'voice' / 'env' / ('Scripts/python.exe' if WINDOWS else 'bin/python')
voice_lock, voice = threading.Lock(), {'p': None, 'used': 0, 'bad': 0}

def has_voice():
    return voice['bad'] < 3 and VOICE_PY.is_file() and (BASE / 'voice' / 'kokoro-v1.0.onnx').is_file() and (BASE / 'voice' / 'voices-v1.0.bin').is_file()

def stop_voice():
    p, voice['p'] = voice['p'], None
    if p:
        with contextlib.suppress(OSError):
            p.kill()

def voice_nap():
    while True:
        time.sleep(30)
        with voice_lock:
            if not voice['p']:
                return
            if time.time() - voice['used'] > 900:
                return stop_voice()

def speak(text, name):
    text = ' '.join(str(text).split())[:300]
    if name not in VOICES or not re.search(r'\w', text):
        raise ValueError('Nothing to say')
    if not has_voice():
        raise ValueError('The voice is not installed')
    with voice_lock:
        try:
            if not voice['p'] or voice['p'].poll() is not None:
                p = voice['p'] = subprocess.Popen([str(VOICE_PY), '-I', str(BASE / 'voice.py')], cwd=str(BASE / 'voice'), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf8', env=clean_env(), **QUIET)
                if p.stdout.readline().strip() != 'ready':
                    raise OSError('The voice did not start')
                threading.Thread(target=voice_nap, daemon=True).start()
            p = voice['p']
            p.stdin.write(json.dumps({'text': text, 'voice': name}) + '\n')
            p.stdin.flush()
            r = json.loads(p.stdout.readline())
        except (OSError, ValueError) as e:
            voice['bad'] += 1
            stop_voice()
            raise ValueError('The voice stopped') from e
        voice['used'], voice['bad'] = time.time(), 0
    if 'pcm' not in r:
        raise ValueError('That could not be said')
    pcm = base64.b64decode(r['pcm'])
    head = b'RIFF' + (36 + len(pcm)).to_bytes(4, 'little') + b'WAVEfmt ' + (16).to_bytes(4, 'little') + bytes([1, 0, 1, 0]) + (24000).to_bytes(4, 'little') + (48000).to_bytes(4, 'little') + bytes([2, 0, 16, 0]) + b'data' + len(pcm).to_bytes(4, 'little')
    return {'sound': base64.b64encode(head + pcm).decode()}

# ---------------------------------------------------------------- the ears
# ears.py turns what the boss says into words, for the "Say it" button. It runs with its own Python in voice/ears/env,
# starts when the button is first pressed and closes after a few quiet minutes, as it needs about 1 GB of memory.
EARS_PY = BASE / 'voice' / 'ears' / 'env' / ('Scripts/python.exe' if WINDOWS else 'bin/python')
EARS_KIT = [BASE / 'voice' / 'ears' / 'model' / n for n in ('config.json', 'vocab.txt', 'decoder_joint-model.int8.onnx', 'encoder-model.int8.onnx')]
ears_lock, ears = threading.Lock(), {'p': None, 'used': 0}

def has_ears():
    return EARS_PY.is_file() and all(f.is_file() for f in EARS_KIT)

def stop_ears():
    p, ears['p'] = ears['p'], None
    if p:
        with contextlib.suppress(OSError):
            p.kill()

def ears_nap():
    while True:
        time.sleep(30)
        with ears_lock:
            if not ears['p']:
                return
            if time.time() - ears['used'] > 300:
                return stop_ears()

def listen(b):
    if not re.fullmatch(r'\w{4,20}', str(b.get('id'))) or not isinstance(b.get('pcm'), str):
        raise ValueError('Nothing to listen to')
    if not has_ears():
        raise ValueError('The listener is not on this PC yet')
    with ears_lock:
        try:
            if not ears['p'] or ears['p'].poll() is not None:
                p = ears['p'] = subprocess.Popen([str(EARS_PY), '-I', str(BASE / 'ears.py')], cwd=str(BASE / 'voice'), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf8', env=clean_env(), **QUIET)
                ears['used'] = time.time()
                if p.stdout.readline().strip() != 'ready':
                    raise OSError('The listener did not start')
                threading.Thread(target=ears_nap, daemon=True).start()
            p = ears['p']
            p.stdin.write(json.dumps({'id': b['id'], 'pcm': b['pcm'], 'more': bool(b.get('more')), 'end': bool(b.get('end'))}) + '\n')
            p.stdin.flush()
            r = json.loads(p.stdout.readline())
        except (OSError, ValueError) as e:
            stop_ears()
            raise ValueError('The listener stopped. Press Say it to try again.') from e
        ears['used'] = time.time()
    if 'text' not in r:
        raise ValueError('The listener could not make that out. Press Say it to try again.')
    return r

def state():
    with lock:
        rooms, order = {}, []
        for p in db['projects']:
            rooms[p['name'].lower()] = q = {**{k: p[k] for k in ('id', 'name', 'folder', 'launch')}, 'workers': []}
            order.append(q)
            for w in db['workers']:
                if w['project'] == p['id']:
                    q['workers'].append({k: w.get(k) for k in ('id', 'kind', 'tool', 'name', 'title', 'state', 'why', 'notes', 'say', 'stamp', 'shot', 'branch', 'clash', 'role', 'job', 'goal', 'began', 'did', 'cover')} | {'roll': [{'n': q['n'], 'text': q['text']} for q in w.get('roll') or []], 'jobName': job_kit(w).get('name', ''), 'apart': bool(w['id'] in jobs and jobs[w['id']]['where'] != jobs[w['id']]['folder'])} | {'undo': [{k: u[k] for k in ('n', 'title', 'at', 'back')} for u in w.get('undo') or []], 'talk': bool(w.get('session')), 'answer': db['answers'].get(w['id']), 'steps': (steps.get(w['id']) or w.get('past') or [])[-8:], 'live': int(pic[0] * 1000) if (pic := live_picture(w['id'])) else 0})
            t = next((t for t in db['teams'] if t['project'] == p['id']), None)
            if t:
                q['team'] = {k: t.get(k) for k in ('id', 'phase', 'round', 'task', 'trouble', 'verdict', 'passed', 'builders', 'checkers', 'parts', 'left', 'stamp', 'said')}
        for c in chats:
            k = c['room'].lower()
            if k not in rooms:
                rooms[k] = {'id': 'auto-' + re.sub(r'[^a-z0-9]+', '-', k), 'name': c['room'], 'folder': c['base'] if c['base'] and Path(c['base']).is_dir() else '', 'launch': '', 'workers': []}
                order.append(rooms[k])
            if len(rooms[k]['workers']) < 12:
                s = seen_worker(c)
                rooms[k]['workers'].append({x: s.get(x) for x in s if x not in ('session', 'folder')})
        for q in order:
            look = (db.get('looks') or {}).get(re.sub(r'[^\w-]', '', q['id']))
            if look:
                q['look'] = look
        return {'kept': {**(db.get('kept') or {}), **keeping}, 'mouse': bool(MOUSE_KIT.is_file() and node_there), 'projects': order, 'tools': {k: bool(v) for k, v in TOOLS.items()}, 'link': {k: dict(v) for k, v in LINK.items()}, 'version': VERSION, 'voice': has_voice(), 'ears': has_ears(), 'setup': db.get('setup') or {}, 'out': {k: {**v, 'back': when(v['until']), 'words': out_words(k) + ' ' + back(k)} for k, v in db['limits'].items() if v['until'] > time.time()}, 'found': {k: sum(c['tool'] == k for c in chats) for k in TOOLS}, 'home': db.get('home_room', ''), 'phone': phone_url if PHONE else '', 'trouble': '\n'.join(trouble.values())}

# ---------------------------------------------------------------- what the page can ask for
def adopt(pid):
    """Rooms found from chats become saved projects the first time you change them."""
    if not str(pid).startswith('auto-'):
        return project(pid)
    room = next((p for p in state()['projects'] if p['id'] == pid), None)
    if not room:
        raise ValueError('That project is no longer here')
    p = {'id': 'p-' + secrets.token_hex(4), 'name': room['name'], 'folder': room['folder'], 'launch': ''}
    db['projects'].append(p)
    return p

def text(b, k, limit, needed=''):
    v = b.get(k) or ''
    if not isinstance(v, str):
        raise ValueError('That did not look right')
    v = v.strip()
    if needed and not v:
        raise ValueError(needed)
    return v[:limit]

ROLES = ('builder', 'checker')
def given_job(w, b):
    if b.get('job') in JOBS:
        w['job'] = b['job']
        w.pop('role', None)
    elif b.get('job') == '':
        w.pop('job', None)
def new_worker(pid, name, tool):
    w = {'id': 'w-' + secrets.token_hex(4), 'kind': 'hired', 'project': pid, 'name': name, 'tool': tool, 'title': 'No job yet', 'state': 'idle', 'notes': [], 'say': '', 'stamp': 0, 'shot': 0}
    db['workers'].append(w)
    return w

def home_room():
    """The office itself gets a room, once, so it can be worked on from inside."""
    # An empty room for a throwaway test folder is nobody's project.
    busy = {w['project'] for w in db['workers']}
    keep = [p for p in db['projects'] if p['id'] in busy or not throwaway(p['folder'])]
    if len(keep) < len(db['projects']):
        db['projects'] = keep
        save()
    mine = next((p for p in db['projects'] if p['id'] == db.get('home_room')), None)
    if mine:
        if mine['folder'] != str(BASE):             # the folder was moved or unzipped somewhere new
            old, mine['folder'] = mine['folder'], str(BASE)
            for w in db['workers']:
                if w['project'] == mine['id'] and w.get('folder') == old:
                    w['folder'] = str(BASE)
                    w.pop('session', None)          # their chat belongs to the old place
            save()
        return
    if 'home_room' in db or not (BASE / 'AGENTS.md').is_file():
        return
    there = next((p for p in db['projects'] if p['folder'] and Path(p['folder']) == BASE), None)
    if not there:
        there = {'id': 'p-' + secrets.token_hex(4), 'name': 'Obskyra Studio', 'folder': str(BASE), 'launch': ''}
        db['projects'].append(there)
        new_worker(there['id'], spare_name(), 'claude' if TOOLS['claude'] or not TOOLS['codex'] else 'codex')
    db['home_room'] = there['id']
    save()

SPARE = ['Sam', 'Alex', 'Robin', 'Jamie', 'Casey', 'Morgan', 'Frankie', 'Charlie', 'Jules', 'Ash', 'Kit', 'Remy', 'Drew', 'Billie', 'Toni', 'Nico']
def spare_name():
    used = {w['name'] for w in db['workers']}
    return next((n for n in SPARE if n not in used), 'Worker %d' % (len(db['workers']) + 1))

WINNER = DATA / 'winner.jpg'
def set_up(b):
    """The answers to the first-start questions. All of it is optional."""
    new = dict(db.get('setup') or {})
    if 'name' in b:
        new['name'] = text(b, 'name', 24)
    if b.get('look') in ('sweatshop', 'nice'):
        new['look'] = b['look']
    if isinstance(b.get('cover'), bool):
        new['cover'] = b['cover']
    if isinstance(b.get('hr'), bool):        # False: she stays at her desk
        new['hr'] = b['hr']
    if 'award' in b:
        new['award'] = b['award'] is True
        new['winner'] = text(b, 'winner', 24)
    photo = b.get('photo')
    if photo:
        m = re.fullmatch(r'data:image/jpeg;base64,([A-Za-z0-9+/=]+)', photo) if isinstance(photo, str) else None
        try:
            raw = base64.b64decode(m.group(1), validate=True) if m else b''
        except ValueError:
            raw = b''
        if kind_of(raw[:12]) != 'image/jpeg':
            raise ValueError('That picture did not come through. Try another one.')
        WINNER.write_bytes(raw)
        new['photo'] = int(time.time() * 1000)
    if b.get('done') is True:
        new['done'] = True
    db['setup'] = new
    save()
    return {}

def act(b, at_pc=False):
    op = b.get('op')
    if op == 'setup':
        return set_up(b)
    if op in ('check', 'hello', 'connect'):
        tool = b.get('tool')
        if tool not in TOOLS:
            raise ValueError('I do not know that tool')
        if op == 'check':
            look_again()
            check(tool)
        elif op == 'hello':
            if LINK[tool].get('testing'):
                raise ValueError('Already waiting for an answer')
            if not TOOLS[tool]:
                raise ValueError('%s is not on this PC yet' % LABELS[tool])
            say_hello(tool)
        else:                                       # opens a window on the PC, so only the PC may ask
            if not at_pc:
                raise ValueError('Do this on the PC itself, not on your phone')
            signing_in[tool] = time.time()
            script = BASE / ('Connect %s.cmd' % LABELS[tool])
            if not WINDOWS or not script.is_file():
                raise ValueError('Double-click "%s" in the Obskyra Studio folder' % script.name)
            os.startfile(str(script), cwd=str(BASE))
        return {}
    if op in ('drives', 'keep', 'phone'):
        if not at_pc:
            raise ValueError('Do this on the PC itself, not on your phone')
        if op == 'phone':
            let_phone(b.get('on') is True)
            return {}
        if op == 'drives':
            return {'drives': drives()}
        if 'part' in keeping:
            raise ValueError('A safety copy is already being made')
        if b.get('to') not in [d['at'] for d in drives()]:
            raise ValueError('That drive is not there any more')
        keeping.clear()
        keeping['part'] = 0
        threading.Thread(target=keep_safe, args=(b['to'],), daemon=True).start()
        return {}
    if op == 'project':
        name = text(b, 'name', 40, 'Give the project a name')
        if any(p['name'].lower() == name.lower() for p in state()['projects']):
            raise ValueError('There is already a room with that name')
        p = {'id': 'p-' + secrets.token_hex(4), 'name': name, 'folder': folder_of(text(b, 'folder', 500), False), 'launch': ''}
        db['projects'].append(p)
        new_worker(p['id'], spare_name(), next((t for t in TOOLS if TOOLS[t]), 'codex'))
        save()
        return {'id': p['id']}
    if op == 'edit':
        launch = text(b, 'launch', 500).strip('"')
        if launch and not re.match(r'https?://', launch, re.I) and not Path(launch).is_file():
            raise ValueError('That needs to be a web address starting with http, or a file that exists on this PC')
        folder = folder_of(text(b, 'folder', 500), False)
        p = adopt(b.get('project'))
        p.update(launch=launch, folder=folder)
        save()
        return {'id': p['id']}
    if op == 'launch':
        p = project(b.get('project'))
        f = Path(p['launch'])
        if re.match(r'https?://', p['launch'], re.I) or not f.is_file():
            raise ValueError('That file is not there any more')
        if WINDOWS:
            os.startfile(str(f), cwd=str(f.parent))
        else:
            subprocess.Popen(['open' if sys.platform == 'darwin' else 'xdg-open', str(f)], cwd=f.parent, **QUIET)
        return {}
    if op == 'team':
        return team_start(b)
    if op == 'team_stop':
        t = team_of(b.get('id'))
        if t:
            team_stop(t, 'You stopped the team.')
        return {}
    if op == 'hire':
        tool = b.get('tool')
        if not TOOLS.get(tool):
            raise ValueError('That tool is not installed here')
        p = adopt(b.get('project'))
        w = new_worker(p['id'], text(b, 'name', 24) or spare_name(), tool)
        if b.get('role') in ROLES:
            w['role'] = b['role']
        given_job(w, b)
        save()
        return {'id': w['id']}
    if op == 'meeting':
        ids, q, n = b.get('ids'), ASK.get(b.get('kind')), 0
        if not q or not isinstance(ids, list):
            raise ValueError('Pick a question')
        for wid in ids[:4]:
            w = next((w for w in db['workers'] if w['id'] == wid), None) or next((seen_worker(c) for c in chats if 's-' + c['id'] == wid), None)
            if not w or wid in jobs or wid in asking or w['state'] in ('working', 'queued') or not w.get('session') or not TOOLS.get(w['tool']):
                continue
            if not Path(w.get('session_in') or w.get('folder') or '').is_dir():
                continue
            ask(w, q)
            n += 1
        return {'asked': n}

    wid = b.get('id')
    chat = next((c for c in chats if 's-' + c['id'] == wid), None)
    if op == 'fire':
        if chat:
            db['hidden'].append(wid)
        else:
            w = worker(wid)
            if wid in jobs:
                raise ValueError('Stop their work first')
            if w.get('branch'):
                raise ValueError('They have changes you have not brought in yet')
            if any(wid in t['builders'] + t['checkers'] and t['phase'] in ('plan', 'build', 'check') for t in db['teams']):
                raise ValueError('They are in a team that is still working. Stop the team first.')
            waiting[:] = [x for x in waiting if x[0] != wid]
            with contextlib.suppress(RuntimeError, OSError):
                drop_copy(w)
            db['workers'].remove(w)
        save()
        return {}
    if op == 'run':
        task = text(b, 'task', 20000, 'Tell them what you want done first')
        if chat:                                   # pick up a copy of an existing chat
            s = seen_worker(chat)
            if s['state'] == 'working':
                raise ValueError('That chat is still running in its own window')
            folder = folder_of(chat['cwd'])
            if not TOOLS.get(s['tool']):
                raise ValueError('That tool is not installed here')
            who_does(s['tool'])
            pid = next(p['id'] for p in state()['projects'] if any(x['id'] == wid for x in p['workers']))
            w = new_worker(adopt(pid)['id'], s['name'] or spare_name(), s['tool'])
            w.update(session=s['session'], fork=True, session_in=folder, folder=folder, notes=s['notes'][-2:], shot=0)
            db['hidden'].append(wid)
        else:
            w = worker(wid)
            p = project(w['project'])
            if wid in jobs or w['state'] == 'queued':
                raise ValueError('They are already busy')
            if any(wid in t['builders'] + t['checkers'] and t['phase'] in ('plan', 'build', 'check') for t in db['teams']):
                raise ValueError('They are in a team that is still working. Stop the team first.')
            if not w.get('folder') and not p['folder']:
                p['folder'] = folder_of(text(b, 'folder', 500))
            folder = folder_of(w.get('folder') or p['folder'])
            w['folder'] = folder
        try:
            power = job_kit(w).get('power')
            checker = w.get('role') == 'checker' and not power
            if power:                               # the job they were hired for decides what they may touch
                begin(w, {'task': task, 'edit': power == 'build' and b.get('edit') is True, 'tests': power == 'test', 'programs': power == 'test' or power == 'build' and b.get('run') is True, 'folder': folder})
            else: begin(w, {'task': 'You are a checker. Do not change anything in the project.\n\n' + task if checker else task, 'title': task, 'edit': b.get('edit') is True and not checker, 'tests': checker and b.get('run') is True, 'programs': b.get('run') is True, 'folder': folder})
        except (OSError, RuntimeError) as e:
            w['state'] = 'stuck'
            w['notes'] = (w.get('notes') or []) + ['Could not start: %s' % e]
        save()
        return {'id': w['id']}
    w = worker(wid)
    if op == 'stop':
        if w['state'] == 'queued':
            waiting[:] = [x for x in waiting if x[0] != wid]
            w.update(state='stopped', why='')
            for t in db['teams']:
                if wid in t['left']:
                    team_stop(t, '%s was stopped, so the team has stopped.' % w['name'])
            save()
        elif wid in jobs:
            jobs[wid]['stopped'] = True
            kill(jobs[wid]['p'])
        return {}
    if op == 'job':
        if wid in jobs or w['state'] == 'queued':
            raise ValueError('Wait for them to finish first')
        if any(wid in t['builders'] + t['checkers'] and t['phase'] in ('plan', 'build', 'check') for t in db['teams']):
            raise ValueError('They are in a team that is still working. Stop the team first.')
        given_job(w, b)
        save()
        return {}
    if op in ('merge', 'untangle'):
        if wid in jobs or w['state'] == 'queued':
            raise ValueError('Wait for them to finish first')
        if not w.get('branch'):
            raise ValueError('There is nothing to bring in')
        return bring_in(w) if op == 'merge' else untangle(w)
    if op == 'undo':
        if w['state'] == 'queued' or wid in jobs:
            raise ValueError('Wait for them to finish first')
        return put_back(w, b.get('n'))
    raise ValueError('I do not know how to do that')

# ---------------------------------------------------------------- web server
KEY = secrets.token_urlsafe(24)
FILES = {'/': ('index.html', 'text/html; charset=utf-8'), '/office.js': ('office.js', 'text/javascript; charset=utf-8')}
class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a):
        pass
    def reply(self, body, kind='application/json', code=200, extra=()):
        self.send_response(code)
        for k, v in (('Content-Type', kind), ('Content-Length', str(len(body))), ('X-Content-Type-Options', 'nosniff'), ('Referrer-Policy', 'no-referrer'), ('Content-Security-Policy', "frame-ancestors 'none'"), *extra):
            self.send_header(k, v)
        if not any(k == 'Cache-Control' for k, _ in extra):
            self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        with contextlib.suppress(OSError):
            self.wfile.write(body)
    def allowed(self):
        """This computer is always allowed. Phones need the secret key from the address."""
        host = self.headers.get('Host', '')
        if host in here and self.client_address[0] == '127.0.0.1':
            return True
        if not PHONE or host != lan:
            return False
        cookie = re.search(r'(?:^|;\s*)office=([\w-]+)', self.headers.get('Cookie', ''))
        return bool(cookie) and secrets.compare_digest(cookie.group(1), KEY)
    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        given = urllib.parse.parse_qs(u.query).get('key', [''])[0]
        if PHONE and self.headers.get('Host') == lan and given and secrets.compare_digest(given.encode(), KEY.encode()):
            return self.reply(b'', 'text/plain', 303, (('Location', '/'), ('Set-Cookie', 'office=%s; HttpOnly; SameSite=Strict; Path=/' % KEY)))
        if not self.allowed():
            return self.reply(b'Not allowed', 'text/plain', 403)
        if u.path == '/state':
            return self.reply(json.dumps(state()).encode())
        if u.path == '/jobs':
            return self.reply(json.dumps(list(JOBS.values())).encode())
        m = re.fullmatch(r'/roll/([\w-]+)/(\d+)', u.path) or re.fullmatch(r'/look/([\w-]+)', u.path)
        f = m and PICS / m.group(1) / ('roll/%s.png' % m.group(2) if m.re.groups == 2 else 'look.png')
        if f and f.is_file():
            blob = f.read_bytes()
            if kind_of(blob[:12]):
                return self.reply(blob, kind_of(blob[:12]), 200, (('Cache-Control', 'private, max-age=3600'),))
        if u.path in FILES:
            n, kind = FILES[u.path]
            return self.reply((BASE / n).read_bytes(), kind)
        if u.path == '/winner' and WINNER.is_file():
            return self.reply(WINNER.read_bytes(), 'image/jpeg')
        m = re.fullmatch(r'/assets/(\w+)\.js', u.path)
        if m and (BASE / 'assets' / (m.group(1) + '.js')).is_file():
            return self.reply((BASE / 'assets' / (m.group(1) + '.js')).read_bytes(), 'text/javascript', 200, (('Cache-Control', 'max-age=3600'),))
        m = re.fullmatch(r'/shot/([\w-]+)', urllib.parse.unquote(u.path))
        if m and (PICS / m.group(1) / 'latest.png').is_file():
            blob = (PICS / m.group(1) / 'latest.png').read_bytes()
            if kind_of(blob[:12]):
                return self.reply(blob, kind_of(blob[:12]))
        m = re.fullmatch(r'/live/([\w-]+)', urllib.parse.unquote(u.path))
        pic = live_picture(m.group(1)) if m else None
        if pic:
            with contextlib.suppress(OSError):
                blob = pic[1].read_bytes()
                if kind_of(blob[:12]):
                    return self.reply(blob, kind_of(blob[:12]))
        self.reply(b'Not here', 'text/plain', 404)
    def do_POST(self):
        size = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(size) if 0 < size <= 200_000 else b''
        if self.path != '/action' or not self.allowed() or self.headers.get('X-Office') != '1' or self.headers.get('Origin') != 'http://' + self.headers.get('Host', ''):
            return self.reply(b'{"error":"Not allowed"}', code=403)
        try:
            b = json.loads(body)
            if not isinstance(b, dict):
                raise ValueError('That did not look right')
            if b.get('op') == 'voice':                 # takes a second, so it must not hold everybody else up
                return self.reply(json.dumps(speak(b.get('text', ''), b.get('voice'))).encode())
            if b.get('op') == 'listen':                # the same, several times while the boss is talking
                return self.reply(json.dumps(listen(b)).encode())
            with lock:
                r = act(b, self.headers.get('Host') in here and self.client_address[0] == '127.0.0.1')
            self.reply(json.dumps(r).encode())
        except (ValueError, OSError, RuntimeError, StopIteration, KeyError) as e:
            self.reply(json.dumps({'error': str(e) or 'That did not work'}).encode(), code=400)

class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = not WINDOWS
    def server_bind(self):                          # the usual one also looks up this PC's name, which can take seconds
        http.server.socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

def lan_address():
    with contextlib.suppress(OSError), socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect(('192.0.2.1', 9))
        return s.getsockname()[0]
    return '127.0.0.1'

phone_door, lan, phone_url = None, '', ''
def let_phone(on):
    """Opens or shuts a second door for phones on the same Wi-Fi. The PC's own door never changes.
    Every opening gets a new key, so an old address stops working for good."""
    global PHONE, KEY, phone_door, lan, phone_url
    PHONE, KEY = False, secrets.token_urlsafe(24)
    if phone_door:
        phone_door.shutdown()
        phone_door.server_close()
        phone_door = None
    if not on:
        return
    at = lan_address()
    if at == '127.0.0.1':
        raise ValueError('This PC is not on a network. Connect it to the same Wi-Fi as your phone first.')
    try:
        door = Server((at, office_port), Handler)
    except OSError:
        door = Server((at, 0), Handler)
    lan = '%s:%d' % (at, door.server_address[1])
    phone_url = 'http://%s/?key=%s' % (lan, KEY)
    phone_door, PHONE = door, True
    threading.Thread(target=door.serve_forever, daemon=True).start()

def main():
    global here, office_port, node_there
    try:
        server = Server(('127.0.0.1', 8777), Handler)
    except OSError:
        server = Server(('127.0.0.1', 0), Handler)
    port = office_port = server.server_address[1]
    node_there = bool(node() and browser_kind())
    with lock:
        home_room()
    here = {'127.0.0.1:%d' % port, 'localhost:%d' % port}
    for n in TOOLS:
        check(n)
    threading.Thread(target=watch, daemon=True).start()
    if MOUSE_KIT.is_file():
        threading.Thread(target=look_round, daemon=True).start()
    if TOOLS['codex']:
        threading.Thread(target=codex_hands, args=(TOOLS['codex'],), daemon=True).start()
    print('\n  Obskyra Studio is open at http://127.0.0.1:%d' % port)
    print('  To use your phone too, press M in the office and tick "Let my phone in".')
    for n, label in (('codex', 'Codex'), ('claude', 'Claude Code')):
        print('  %-12s %s' % (label, 'found' if TOOLS[n] else 'not found yet. In the office, press M and pick %s under Connected' % label))
    print('\n  Leave this window open. Close it to shut the office and stop any running jobs.\n', flush=True)
    if not os.environ.get('OFFICE_TEST'):
        webbrowser.open('http://127.0.0.1:%d' % port)
    with contextlib.suppress(KeyboardInterrupt):
        server.serve_forever()

if __name__ == '__main__':
    main()
