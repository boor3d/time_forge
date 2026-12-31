import json, os, sys, secrets, shutil, tempfile, subprocess, webbrowser, threading, argparse, math
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
root=Path(__file__).resolve().parent
token=secrets.token_hex(24)
spec=json.loads((root/'fields.json').read_text(encoding='utf-8'))
groups=json.loads((root/'groups.json').read_text(encoding='utf-8'))
def valid(d):
 if not isinstance(d,dict) or d.keys()!=spec.keys():return False
 for k,(_,x,*a) in spec.items():
  y=d[k]
  if isinstance(x,str):
   if y not in a:return False
  elif type(y) not in (float,int) or not a[0]<=y<=a[1] or abs(round(y/a[2])*a[2]-y)>1e-7:return False
 return True
def page():
 return (root/'ui.html').read_text(encoding='utf-8').replace('__ENGINE__',(root/'engine.js').read_text(encoding='utf-8')).replace('__AREAS__',(root/'areas.js').read_text(encoding='utf-8')).replace('__FIELDS__',json.dumps(spec)).replace('__GROUPS__',json.dumps(groups)).replace('__SCAD__',json.dumps((root/'case.scad').read_text(encoding='utf-8'))).replace('__TOKEN__',token)
def run(args,**kw):
 env={k:v for k,v in os.environ.items() if k not in ['OPENAI_API_KEY','CODEX_API_KEY','OPENAI_BASE_URL']}
 return subprocess.run(args,env=env,text=True,encoding='utf8',errors='replace',capture_output=True,timeout=150,**kw)
def status():
 if not cli:return 'CLI missing'
 r=run([cli,'login','status'])
 return 'ChatGPT' if not r.returncode and 'using chatgpt' in (r.stdout+r.stderr).lower() else 'Run codex login with ChatGPT'
def propose(d,q,history,area=None):
 if status()!='ChatGPT':raise ValueError('Sign in with codex login using ChatGPT first.')
 props={k:({'type':'string','enum':a} if isinstance(x,str) else {'type':'number'}) for k,(_,x,*a) in spec.items() if area is None or groups[k] in area}
 def obj(p):return dict(type='object',properties=p,required=list(p),additionalProperties=False)
 schema=obj({'design':obj(props),'note':{'type':'string'}})
 scope=''
 if area is not None:
  scope='The user drew a box on the watch around these parts: '+(', '.join(area) or 'none')+'. This chat is only about that area, so read words like this, it or here as those parts. The only settings you can change are '+(', '.join(props) or 'none')+', and design must hold exactly those. If the request needs any other setting, leave it alone and say in note which part it belongs to, so the user can add that part to the area. '
 with tempfile.TemporaryDirectory() as tmp:
  p=Path(tmp);(p/'schema.json').write_text(json.dumps(schema))
  prompt='BP01 watch assistant. Respond conversationally in note. For questions return the unchanged current design. For edits propose a complete design based on current values. Earlier proposals may have been rejected. Treat current as authoritative. Never assume a proposal was applied. Never use tools or files. Keep all unspecified values. Explain briefly in note, no claim of manufacturability. Fields are label, default, then allowed choices or min,max,step. For 4 Hz keep center/thirdPin * third/fourthPin =60 and fourth/escapePin=16. '+scope+json.dumps(dict(fields=spec,history=history,current=d,request=q))
  r=run([cli,'exec','--ignore-user-config','--ephemeral','--sandbox','read-only','--skip-git-repo-check','-c','features.shell_tool=false','--output-schema','schema.json','-o','answer.json','-'],cwd=tmp,input=prompt)
  if r.returncode:raise ValueError('Codex failed. Check CLI version, network and usage limits. '+next((l[:160] for l in r.stderr.splitlines() if 'error:' in l.lower()),''))
  result=json.loads((p/'answer.json').read_text(encoding='utf-8'))
  if not isinstance(result.get("note"),str):raise ValueError("Missing reply")
  if area is not None and isinstance(result.get('design'),dict):result['design']={**d,**{k:v for k,v in result['design'].items() if k in props}}
  if not valid(result.get('design')):raise ValueError('Outside design bounds. Try a smaller change.')
  return result
lock=threading.Lock()
class Handler(BaseHTTPRequestHandler):
 def reply(self,data,typ='application/json',code=200):
  if not isinstance(data,bytes):data=json.dumps(data).encode()
  self.send_response(code);self.send_header('Content-Type',typ);self.send_header('Cache-Control','no-store');self.send_header('X-Frame-Options','DENY');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def do_GET(self):
  if self.headers.get('Host')!=host or self.path!='/':return self.send_error(404)
  self.reply(page().encode(),'text/html; charset=utf-8')
 def do_POST(self):
  if self.headers.get('Host')!=host or self.headers.get('Origin')!=url or self.headers.get('X-Studio')!=token:return self.send_error(403)
  try:
   n=int(self.headers['Content-Length'])
   if not 0<n<96000:raise ValueError('Request size')
   x=json.loads(self.rfile.read(n))
   if self.path=='/status':return self.reply({'status':status()})
   if not valid(x['d']):raise ValueError('Invalid design')
   if self.path=='/stl':
    tool=shutil.which('openscad') or os.environ.get('OPENSCAD')
    if not tool:raise ValueError('Install OpenSCAD on PATH or export SCAD and open it manually.')
    with tempfile.TemporaryDirectory() as tmp:
     args=[tool,'-o','fit.stl']
     for k in ['D','L','W','H','aperture']:args+=['-D',k+'='+str(x['d'][k])]
     r=run(args+[str(root/'case.scad')],cwd=tmp)
     if r.returncode:raise ValueError('OpenSCAD render failed')
     return self.reply((Path(tmp)/'fit.stl').read_bytes(),'model/stl')
   if self.path!='/ask' or not isinstance(x['q'],str) or not 0<len(x['q'])<=1200:raise ValueError('Invalid request')
   history=x.get('history',[])
   if not isinstance(history,list) or len(history)>12 or any(not isinstance(t,str) or len(t)>1600 for t in history):raise ValueError('Invalid conversation')
   area=x.get('area')
   if area is not None and (not isinstance(area,list) or len(area)>len(groups) or any(g not in groups.values() for g in area)):raise ValueError('Invalid area')
   if not lock.acquire(False):raise ValueError('Codex busy')
   try:self.reply(propose(x['d'],x['q'],history,area))
   finally:lock.release()
  except Exception as e:self.reply({'error':str(e)},code=400)
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--codex',default='codex');parser.add_argument('--no-browser',action='store_true');a=parser.parse_args()
 cli=shutil.which(a.codex)
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler);host='127.0.0.1:'+str(server.server_port);url='http://'+host
 print(url,flush=True)
 if not a.no_browser:webbrowser.open(url)
 try:server.serve_forever()
 except KeyboardInterrupt:pass
