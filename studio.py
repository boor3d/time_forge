import json, re, os, sys, secrets, shutil, tempfile, subprocess, webbrowser, threading, argparse, math
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
root=Path(__file__).resolve().parent
token=secrets.token_hex(24)
spec=json.loads((root/'fields.json').read_text(encoding='utf-8'))
def kind(field):
 _,x,*a=field
 return a[0]['type'] if isinstance(a[0],dict) else 'choice' if isinstance(x,str) else 'number'
groups=json.loads((root/'groups.json').read_text(encoding='utf-8'))
layout=json.loads((root/'layout.json').read_text(encoding='utf-8'))
def valid(d):
 if not isinstance(d,dict) or d.keys()!=spec.keys():return False
 for k,(_,x,*a) in spec.items():
  y=d[k];t=kind(spec[k])
  if t=='color':
   if not isinstance(y,str) or not re.fullmatch('#[0-9a-fA-F]{6}',y):return False
  elif t=='text':
   if not isinstance(y,str) or len(y)>a[0]['max'] or re.search(r'[\x00-\x1f\x7f]',y):return False
  elif t=='choice':
   if y not in a:return False
  elif type(y) not in (float,int) or not a[0]<=y<=a[1] or abs(round(y/a[2])*a[2]-y)>1e-7:return False
 return True
def scad_values(d):
 return {**{k:d[k] for k in ['D','L','W','H','aperture','crownD','crownL']},'crownA':{"3 o'clock":0,"4 o'clock":-30,"9 o'clock":180}[d['crownAt']],'guards':int(d['guards']=='On'),'pushers':int(d['pushers']=='On')}
def settle(d,name):
 """Round proposed numbers to each field's step and name any value outside its limits."""
 if not isinstance(d,dict) or d.keys()!=spec.keys():raise ValueError(name+' returned an incomplete design. Send again.')
 out=dict(d)
 for k,(label,x,*a) in spec.items():
  if isinstance(x,str):continue
  y=d[k]
  if type(y) not in (float,int) or not a[0]<=y<=a[1]:raise ValueError(f'{label} must be between {a[0]} and {a[1]}. {name} proposed {y}.')
  out[k]=round(round(y/a[2])*a[2],6)
 if not valid(out):raise ValueError(name+' proposed an option this design does not have. Try rewording.')
 return out
def page():
 return (root/'ui.html').read_text(encoding='utf-8').replace('__EDITOR__',(root/'editor.js').read_text(encoding='utf-8')).replace('__ENGINE__',(root/'engine.js').read_text(encoding='utf-8')).replace('__AREAS__',(root/'areas.js').read_text(encoding='utf-8')).replace('__FIELDS__',json.dumps(spec)).replace('__GROUPS__',json.dumps(groups)).replace('__LAYOUT__',json.dumps(layout)).replace('__SCAD__',json.dumps((root/'case.scad').read_text(encoding='utf-8'))).replace('__TOKEN__',token)
def clean_env():
 """Drop API credentials so chat uses the signed-in plan, never metered API billing."""
 # PSMODULEPATH inherited from PowerShell 7 breaks the installers, which run in Windows PowerShell.
 drop=['PSMODULEPATH','OPENAI_API_KEY','CODEX_API_KEY','OPENAI_BASE_URL','ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','CLAUDE_CODE_OAUTH_TOKEN','CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX','CLAUDE_CODE_USE_FOUNDRY']
 return {k:v for k,v in os.environ.items() if k not in drop}
def run(args,**kw):
 return subprocess.run(args,env=clean_env(),text=True,encoding='utf8',errors='replace',capture_output=True,timeout=150,**kw)
NAMES={'claude':'Claude','codex':'Codex'}
INSTALL={'claude':'irm https://claude.ai/install.ps1 | iex','codex':'irm https://chatgpt.com/codex/install.ps1 | iex'}
LOGIN={'claude':['auth','login','--claudeai'],'codex':['login']}
paths={}
def find(name):
 """Locate a CLI on every call, so one installed while the studio is open is picked up."""
 if paths.get(name):return shutil.which(paths[name])
 if os.name!='nt':return shutil.which(name) or shutil.which(name,path=str(Path.home()/'.local/bin'))
 # PATH in this process predates a fresh install, so look in the installers' own folders too.
 # Name the extension: npm also leaves an extensionless shell script that Windows cannot run.
 places=[None,str(Path.home()/'.local/bin')]+[os.path.join(os.environ[v],p) for v,p in [('LOCALAPPDATA',r'Programs\OpenAI\Codex\bin'),('APPDATA','npm')] if v in os.environ]
 return next((f for p in places for e in ['.exe','.cmd'] if (f:=shutil.which(name+e,path=p))),None)
def state(name):
 cli=find(name)
 if not cli:return 'missing'
 try:r=run([cli,*(['auth','status'] if name=='claude' else ['login','status'])])
 except (OSError,subprocess.TimeoutExpired):return 'missing'
 if name=='codex':return 'ready' if not r.returncode and 'using chatgpt' in (r.stdout+r.stderr).lower() else 'signin'
 try:x=json.loads(r.stdout)
 except ValueError:return 'signin'
 return 'ready' if x.get('loggedIn') and x.get('authMethod')=='claude.ai' else 'signin'
def connect(name):
 """Open the official installer or sign-in in its own window, where the user can answer it."""
 cli=find(name)
 if os.name=='nt':
  line=subprocess.list2cmdline([cli,*LOGIN[name]]) if cli else 'powershell -NoProfile -ExecutionPolicy ByPass -Command "'+INSTALL[name]+'"'
  subprocess.Popen('cmd /s /c "'+line+' & pause"',env=clean_env(),creationflags=subprocess.CREATE_NEW_CONSOLE)
 elif cli:subprocess.Popen([cli,*LOGIN[name]],env=clean_env(),stdin=subprocess.DEVNULL)
 else:raise ValueError('Install '+NAMES[name]+' in a terminal: '+INSTALL[name].replace('irm','curl -fsSL').replace('.ps1','.sh').replace('iex','bash'))
def failure(r):
 """Codex logs retries as errors too, so its last ERROR line is the actual reason."""
 lines=[l[6:].strip() for l in r.stderr.splitlines() if l.startswith('ERROR:') and 'Reconnecting' not in l]
 return 'Codex: '+lines[-1][:300] if lines else 'Codex failed. Check CLI version, network and usage limits.'
def ask_codex(cli,prompt,schema,tmp):
 (tmp/'schema.json').write_text(json.dumps(schema))
 r=run([cli,'exec','--ignore-user-config','--ephemeral','--sandbox','read-only','--skip-git-repo-check','-c','features.shell_tool=false','--output-schema','schema.json','-o','answer.json','-'],cwd=tmp,input=prompt)
 if r.returncode:raise ValueError(failure(r))
 return json.loads((tmp/'answer.json').read_text(encoding='utf-8'))
def ask_claude(cli,prompt,schema,tmp):
 # The schema goes in the prompt: as an argument it would pass through cmd.exe, which mangles quotes.
 prompt+='\nReply with one JSON object only, no other text. In design include only the settings you change. Schema of all allowed settings: '+json.dumps(schema)
 r=run([cli,'-p','--output-format','json','--tools','','--safe-mode','--strict-mcp-config','--no-session-persistence','--model','sonnet','--system-prompt','You are a watch design assistant.'],cwd=tmp,input=prompt)
 try:x=json.loads(r.stdout)
 except ValueError:raise ValueError('Claude failed. Check that Claude Code is up to date. '+r.stderr.strip()[:300])
 text=str(x.get('result') or '')
 if x.get('is_error') or r.returncode:raise ValueError('Claude: '+(text[:300] or 'no answer'))
 try:return json.loads(text[text.index('{'):text.rindex('}')+1])
 except ValueError:return {'note':text}
def propose(d,q,history,area=None,provider='codex'):
 name=NAMES[provider];ready=state(provider)
 if ready!='ready':raise ValueError(name+(' is not installed.' if ready=='missing' else ' is not signed in.')+' Use the button above the chat.')
 props={k:({'type':'string','enum':a} if kind(spec[k])=='choice' else {'type':'number' if kind(spec[k])=='number' else 'string'}) for k,(_,x,*a) in spec.items() if area is None or groups.get(k) in area}
 def obj(p):return dict(type='object',properties=p,required=list(p),additionalProperties=False)
 schema=obj({**({'design':obj(props)} if props else {}),'note':{'type':'string'}})
 scope=''
 if area is not None:
  scope='The user drew a box on the watch around these parts: '+(', '.join(area) or 'none')+'. This chat is only about that area, so read words like this, it or here as those parts. The only settings you can change are '+(', '.join(props)+', and design must hold exactly those' if props else 'none')+'. If the request needs any other setting, leave it alone and say in note which part it belongs to, so the user can add that part to the area. '
 with tempfile.TemporaryDirectory() as tmp:
  prompt='BP01 watch assistant. Respond conversationally in note. For questions return the unchanged current design. For edits propose a complete design based on current values. Earlier proposals may have been rejected. Treat current as authoritative. Never assume a proposal was applied. Never use tools or files. Keep all unspecified values. Stay within the field limits. If a request falls outside them, leave that field unchanged and state the limit in note. Explain briefly in note, no claim of manufacturability. Fields are label, default, then allowed choices or min,max,step or a type. Colors are #rrggbb and text has a maximum length. A custom color only shows when the matching choice is Custom, so set both. For 4 Hz keep center/thirdPin * third/fourthPin =60 and fourth/escapePin=16. '+scope+json.dumps(dict(fields=spec,history=history,current=d,request=q))
  try:result=(ask_claude if provider=='claude' else ask_codex)(find(provider),prompt,schema,Path(tmp))
  except subprocess.TimeoutExpired:raise ValueError(name+' took too long to answer. Send again.')
  if not isinstance(result.get("note"),str):raise ValueError("Missing reply")
  # An area chat can only touch its own fields, whatever the model returns.
  if area is not None:result['design']={**d,**{k:v for k,v in (result.get('design') or {}).items() if k in props}}
  elif provider=='claude':result['design']={**d,**(result.get('design') or {})}
  result['design']=settle(result.get('design'),name)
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
   if self.path=='/status':return self.reply({n:state(n) for n in NAMES})
   if self.path=='/connect':
    if x.get('provider') not in NAMES:raise ValueError('Invalid provider')
    connect(x['provider']);return self.reply({})
   if not valid(x['d']):raise ValueError('Invalid design')
   if self.path=='/stl':
    tool=shutil.which('openscad') or os.environ.get('OPENSCAD')
    if not tool:raise ValueError('Install OpenSCAD on PATH or export SCAD and open it manually.')
    with tempfile.TemporaryDirectory() as tmp:
     args=[tool,'-o','fit.stl']
     for k,v in scad_values(x['d']).items():args+=['-D',k+'='+str(v)]
     r=run(args+[str(root/'case.scad')],cwd=tmp)
     if r.returncode:raise ValueError('OpenSCAD render failed')
     return self.reply((Path(tmp)/'fit.stl').read_bytes(),'model/stl')
   if self.path!='/ask' or not isinstance(x['q'],str) or not 0<len(x['q'])<=1200:raise ValueError('Invalid request')
   history=x.get('history',[])
   if not isinstance(history,list) or len(history)>12 or any(not isinstance(t,str) or len(t)>1600 for t in history):raise ValueError('Invalid conversation')
   area=x.get('area')
   if area is not None and (not isinstance(area,list) or len(area)>12 or any(not isinstance(g,str) or len(g)>20 for g in area)):raise ValueError('Invalid area')
   if x.get('provider') not in NAMES:raise ValueError('Invalid provider')
   if not lock.acquire(False):raise ValueError('Still answering the last message')
   try:self.reply(propose(x['d'],x['q'],history,area,x['provider']))
   finally:lock.release()
  except Exception as e:self.reply({'error':str(e)},code=400)
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--codex');parser.add_argument('--claude');parser.add_argument('--no-browser',action='store_true');a=parser.parse_args()
 paths.update(codex=a.codex,claude=a.claude)
 class Server(ThreadingHTTPServer):allow_reuse_address=os.name!='nt'
 # A steady port keeps saved versions and autosave between launches. Any free port works if it is taken.
 try:server=Server(('127.0.0.1',8737),Handler)
 except OSError:server=Server(('127.0.0.1',0),Handler)
 host='127.0.0.1:'+str(server.server_port);url='http://'+host
 print(url,flush=True)
 if not a.no_browser:webbrowser.open(url)
 try:server.serve_forever()
 except KeyboardInterrupt:pass
