"""Lets a worker read a project without being able to run anything.

ChatGPT normally reads files by running commands. When a job was given without "They can also run programs",
the office takes commands away and gives it these three things instead: read a file, list files, search.
Codex starts this by itself (it speaks MCP over standard input). The folders it may look in are the arguments.
"""
import fnmatch, json, os, re, sys, time
from pathlib import Path

ROOTS = [Path(a).resolve() for a in sys.argv[1:]]
SKIP = {'.git', 'node_modules', '__pycache__', '.venv', 'venv', 'dist', '.next'}
TOOLS = [
    {'name': 'read_file', 'description': 'Read a text file in the project. Lines are numbered.', 'inputSchema': {'type': 'object', 'properties': {'path': {'type': 'string'}, 'first_line': {'type': 'integer', 'description': 'Start here. 1 is the top.'}, 'lines': {'type': 'integer', 'description': 'How many lines, 2000 at most.'}}, 'required': ['path']}},
    {'name': 'list_files', 'description': 'List files in the project, newest first. Leaves out .git and add-on folders.', 'inputSchema': {'type': 'object', 'properties': {'folder': {'type': 'string'}, 'pattern': {'type': 'string', 'description': 'Such as *.js. Everything if left out.'}}}},
    {'name': 'search', 'description': 'Find lines that match a regular expression in the project\'s files.', 'inputSchema': {'type': 'object', 'properties': {'regex': {'type': 'string'}, 'folder': {'type': 'string'}, 'pattern': {'type': 'string', 'description': 'Such as *.js. Everything if left out.'}}, 'required': ['regex']}},
]
for t in TOOLS:
    t['annotations'] = {'readOnlyHint': True, 'destructiveHint': False, 'openWorldHint': False}

def place(p):
    f = (ROOTS[0] / (p or '.')).resolve()
    if not any(f == r or f.is_relative_to(r) for r in ROOTS):
        raise ValueError('That is outside the folders you may look in')
    return f

def files(folder, pattern):
    for here, dirs, names in os.walk(folder):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for n in names:
            f = Path(here) / n
            if not pattern or fnmatch.fnmatch(n, pattern) or fnmatch.fnmatch(f.relative_to(folder).as_posix(), pattern):
                yield f

def name_of(f):
    return f.relative_to(ROOTS[0]).as_posix() if f.is_relative_to(ROOTS[0]) else str(f)

def words_in(f):
    raw = f.read_bytes()
    if b'\0' in raw[:4000]:
        raise ValueError('That is not a text file')
    return raw.decode('utf8', 'replace').splitlines()

def use(name, a):
    if name == 'read_file':
        rows = words_in(place(a['path']))
        top = max(1, int(a.get('first_line') or 1))
        some = rows[top - 1:top - 1 + min(2000, int(a.get('lines') or 2000))]
        out, size = [], 0
        for n, r in enumerate(some, top):
            size += len(r[:2000]) + 7
            if size > 60000:
                break
            out.append('%d\t%s' % (n, r[:2000]))
        last = top + len(out) - 1
        return '\n'.join(out) + ('\n(%d lines in all. Ask again from line %d for more.)' % (len(rows), last + 1) if last < len(rows) else '')
    if name == 'list_files':
        found = []
        for f in files(place(a.get('folder')), a.get('pattern')):
            try:
                found.append((f.stat().st_mtime, f))
            except OSError:
                pass
            if len(found) >= 20000:
                break
        found.sort(key=lambda x: -x[0])
        return '\n'.join(name_of(f) for m, f in found[:400]) + ('\n(%d more)' % (len(found) - 400) if len(found) > 400 else '') or 'Nothing there'
    if name == 'search':
        want, out, end = re.compile(a['regex']), [], time.time() + 20
        at = place(a.get('folder'))
        for f in [at] if at.is_file() else files(at, a.get('pattern')):
            if time.time() > end:
                out.append('(Stopped after 20 seconds. Search a smaller folder.)')
                break
            try:
                if f.stat().st_size > 3_000_000 or not f.resolve().is_relative_to(at):
                    continue
                out += ['%s:%d: %s' % (name_of(f), n, r.strip()[:300]) for n, r in enumerate(words_in(f), 1) if want.search(r[:5000])]
            except (OSError, ValueError):
                continue
            if len(out) >= 200:
                out = out[:200] + ['(More were found. Be more exact.)']
                break
        return '\n'.join(out) or 'Nothing found'
    raise ValueError('There is no such tool')

def main():
    sys.stdin.reconfigure(encoding='utf8')
    sys.stdout.reconfigure(encoding='utf8', newline='\n')
    for line in sys.stdin:
        try:
            m = json.loads(line)
        except ValueError:
            continue
        if 'id' not in m or 'method' not in m:
            continue
        q, r = m.get('params') or {}, {'jsonrpc': '2.0', 'id': m['id']}
        if m['method'] == 'initialize':
            r['result'] = {'protocolVersion': q.get('protocolVersion', '2025-06-18'), 'capabilities': {'tools': {}}, 'serverInfo': {'name': 'office-looker', 'version': '1'}}
        elif m['method'] == 'tools/list':
            r['result'] = {'tools': TOOLS}
        elif m['method'] == 'tools/call':
            try:
                r['result'] = {'content': [{'type': 'text', 'text': use(q.get('name'), q.get('arguments') or {})}]}
            except (OSError, ValueError, KeyError, TypeError, re.error) as e:
                r['result'] = {'content': [{'type': 'text', 'text': str(e)}], 'isError': True}
        elif m['method'] == 'ping':
            r['result'] = {}
        else:
            r['error'] = {'code': -32601, 'message': 'Not known'}
        print(json.dumps(r), flush=True)

if __name__ == '__main__':
    main()
