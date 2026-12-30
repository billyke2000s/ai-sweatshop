"""Job-scoped office communication over stdio. No credentials are saved."""
import json, socket, sys

def call(args):
    with socket.create_connection(('127.0.0.1', int(sys.argv[1])), timeout=25) as client:
        client.sendall((json.dumps([sys.argv[2],args])+'\n').encode())
        return json.loads(client.makefile('rb').readline(10000000))

def main():
    sys.stdin.reconfigure(encoding='utf8')
    sys.stdout.reconfigure(encoding='utf8',newline='\n')
    for raw in sys.stdin:
        try:
            msg=json.loads(raw)
            if 'id' not in msg:
                continue
            method=msg.get('method')
            params=msg.get('params',{})
            if method=='initialize':
                result=dict(protocolVersion=params['protocolVersion'],capabilities={'tools':{}},serverInfo=dict(name='colleagues',version='1'))
            elif method=='tools/list':
                result={'tools':[dict(name='colleagues',description='List staff, send notes (message does not start work), assign work with help, test or develop, hire a specialist within approved limits, or wait for replies. Use names from list. Omit to for automatic assignment.',inputSchema=dict(type='object',required=['action'],properties=dict(action=dict(type='string',enum=['list','message','help','test','develop','hire','inbox','wait']),to=dict(type='string'),text=dict(type='string'),role=dict(type='string'),name=dict(type='string'),tool=dict(type='string',enum=['claude','codex']))))]}
            elif method=='tools/call':
                result={'content':call(params['arguments'])}
            elif method=='ping':
                result={}
            else:
                print(json.dumps(dict(jsonrpc='2.0',id=msg['id'],error=dict(code=-32601,message='Unknown method'))),flush=True)
                continue
        except (OSError,ValueError,KeyError):
            result={'content':[dict(type='text',text='Office connection unavailable.')],'isError':True}
        print(json.dumps(dict(jsonrpc='2.0',id=msg['id'],result=result)),flush=True)

if __name__=='__main__':
    main()
