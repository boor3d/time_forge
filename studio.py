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
def scad_values(v):
 """Fit model sizes as the page worked them out. They go on a command line, so only known names with plain numbers pass."""
 names={'D','L','W','H','aperture','crownD','crownL','crownZ','crownA','guards','pushers'}
 if not isinstance(v,dict) or v.keys()!=names or any(type(x) not in (int,float) or not math.isfinite(x) for x in v.values()):raise ValueError('Invalid sizes')
 return v
# The CAD engine is a large package, so it lives in its own folder and is only installed when asked for.
CAD=Path.home()/'.time-forge'/'cad'
CAD_PACKAGE='cadquery-ocp==7.9.3.1.1'
cad_job={'state':None,'error':''}
def cad_python():return CAD/('Scripts/python.exe' if os.name=='nt' else 'bin/python')
def cad_state():
 if cad_job['state']:return dict(cad_job)
 return {'state':'ready' if (CAD/'ready').exists() and cad_python().exists() else 'missing'}
def cad_install():
 try:
  CAD.parent.mkdir(exist_ok=True);shutil.rmtree(CAD,ignore_errors=True)
  for args in ([sys.executable,'-m','venv',str(CAD)],[str(cad_python()),'-m','pip','install','--disable-pip-version-check','--only-binary',':all:',CAD_PACKAGE],[str(cad_python()),'-c','import OCP.gp']):
   r=subprocess.run(args,env=clean_env(),text=True,encoding='utf8',errors='replace',capture_output=True,timeout=1800)
   if r.returncode:
    lines=[l for l in (r.stderr or r.stdout).splitlines() if l.strip()]
    raise ValueError('It needs Python 3.10 to 3.14, 64-bit.' if 'No matching distribution' in r.stderr else lines[-1][:300] if lines else 'No details.')
  (CAD/'ready').write_text(CAD_PACKAGE);cad_job.update(state=None,error='')
 except Exception as e:cad_job.update(state='failed',error=str(e))
def cad_build(recipe):
 """Runs the engine in its own process and returns its files as text."""
 if cad_state()['state']!='ready':raise ValueError('Set up the CAD engine first.')
 with tempfile.TemporaryDirectory() as tmp:
  tmp=Path(tmp);(tmp/'recipe.json').write_text(json.dumps(recipe),encoding='utf-8')
  try:r=subprocess.run([str(cad_python()),str(root/'cad.py'),str(tmp/'recipe.json'),str(tmp/'out')],env=clean_env(),capture_output=True,text=True,encoding='utf8',errors='replace',timeout=900)
  except subprocess.TimeoutExpired:raise ValueError('It took longer than 15 minutes.')
  done=tmp/'out'/'result.json'
  if r.returncode or not done.exists():raise ValueError((r.stderr.strip().splitlines() or ['No details.'])[-1][:300])
  return {**json.loads(done.read_text(encoding='utf-8')),'files':{f.relative_to(tmp/'out').as_posix():f.read_text(encoding='utf-8') for f in (tmp/'out').rglob('*') if f.suffix in ('.step','.csv')}}
def read_changes(rows,allowed):
 """Turn proposed changes into exact setting values. Returns the good ones and, in words, what was wrong with the rest."""
 out,problems={},[]
 for row in rows:
  k,y=row.get('setting'),row.get('value')
  if k not in spec:problems.append(f'There is no setting called {k}.');continue
  label,x,*a=spec[k];t=kind(spec[k]);where=f'{groups.get(k)} · {label} ({k})'
  if k not in allowed:problems.append(f'{where} is outside the area of this chat.');continue
  if t=='number':
   try:y=float(y)
   except (TypeError,ValueError):problems.append(f'{where} needs a number, not {y}.');continue
   if not a[0]<=y<=a[1]:problems.append(f'{where} must be between {a[0]} and {a[1]}, not {y:g}.');continue
   y=round(round(y/a[2])*a[2],6);y=int(y) if y==int(y) else y
  else:
   y=str(y)
   if t=='choice':y=next((o for o in a if o.lower()==y.strip().lower()),y)
  if not valid({**{n:f[1] for n,f in spec.items()},k:y}):
   problems.append(f'{where} cannot be "{y}". '+(f'It allows {", ".join(dict.fromkeys(a))}.' if t=='choice' else f'It allows up to {a[0]["max"]} characters.' if t=='text' else 'Use #rrggbb.'));continue
  out[k]=y
 return out,problems
def page():
 return (root/'ui.html').read_text(encoding='utf-8').replace('__EDITOR__',(root/'editor.js').read_text(encoding='utf-8')).replace('__ENGINE__',(root/'engine.js').read_text(encoding='utf-8')).replace('__ASSISTANT__',(root/'assistant.js').read_text(encoding='utf-8')).replace('__AREAS__',(root/'areas.js').read_text(encoding='utf-8')).replace('__FIELDS__',json.dumps(spec)).replace('__GROUPS__',json.dumps(groups)).replace('__LAYOUT__',json.dumps(layout)).replace('__SCAD__',json.dumps((root/'case.scad').read_text(encoding='utf-8'))).replace('__TOKEN__',token)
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
 prompt+='\nReply with one JSON object only, no other text. Schema: '+json.dumps(schema)
 r=run([cli,'-p','--output-format','json','--tools','','--safe-mode','--strict-mcp-config','--no-session-persistence','--model','sonnet','--system-prompt','You are a watch design assistant.'],cwd=tmp,input=prompt)
 try:x=json.loads(r.stdout)
 except ValueError:raise ValueError('Claude failed. Check that Claude Code is up to date. '+r.stderr.strip()[:300])
 text=str(x.get('result') or '')
 if x.get('is_error') or r.returncode:raise ValueError('Claude: '+(text[:300] or 'no answer'))
 try:return json.loads(text[text.index('{'):text.rindex('}')+1])
 except ValueError:return {'note':text}
BRIEF="""You are the design assistant inside Time Forge, a watch CAD studio. You work with one person on one watch, the BP-01. You see its complete state below and you control the studio through settings and actions.

How to answer
- Work out what the person wants to see on the watch, then find every setting that has to change to get there. One request often needs several: the main setting, the ones it depends on, and any that would now clash.
- settings lists every setting by part, with its label, current value and what it allows. noEffectNow in state lists the ones that do nothing at the moment and what would make them count. If you use one, change what it needs too.
- actions lists what you can do in the studio besides settings: turn the view, hide parts, start from a preset, save a version, export and so on. After a visible change, turn the view to where it can be seen if it is not already there.
- If something has no exact setting, use the closest one that does the job and say so. If nothing comes close, say plainly what the studio cannot do and what you can offer instead. Never claim a change that is not in changes or actions.
- If a request leaves details open, make a tasteful choice that suits this watch and mention it. Ask only when a wrong guess would waste the person's time, such as the words for an engraving.
- Answer questions from the state below, with no changes. Look at designChecks too: do not create new problems, and offer to fix one if it matters to the request.

What you return
- note: a short, friendly reply in plain words. Say what will change and why, not setting names or a list of values, because the studio lists those itself.
- changes: only the settings to change, each as setting (its key) and value. Leave it empty when nothing changes. The person reviews them and presses Apply, so say what you propose, not that it is done. Earlier proposals may have been rejected, so trust the current values.
- actions: each as name and value. They run as soon as you answer.

Facts about this studio
- All sizes are in mm. Text has a maximum length. Colours are #rrggbb. A custom colour also needs its matching choice set to Custom.
- Engraving is lettering cut into metal: the caseback ring, the caseback centre, the case side opposite the crown, the ring around the dial and the crown cap. One lettering style, fill and size applies to all of them. Printed dial text is separate, under Dial. Keep an engraving's wording exactly as the person gave it.
- For a 4 Hz movement keep center/thirdPin * third/fourthPin = 60 and fourth/escapePin = 16.
- The case, dial and hands are built around the movement chosen in calibre, normally a bought Swiss one. The manufacturing package gives suppliers what they need to quote and make samples. Only tests on real samples show water resistance and strength, so never promise either.
"""
def propose(d,q,history,area=None,provider='codex',tools=(),state_now=None,retry=None):
 name=NAMES[provider];ready=state(provider)
 if ready!='ready':raise ValueError(name+(' is not installed.' if ready=='missing' else ' is not signed in.')+' Use the button above the chat.')
 allowed=[k for k in spec if area is None or groups.get(k) in area]
 def obj(p):return dict(type='object',properties=p,required=list(p),additionalProperties=False)
 def rows(key,names,value):return dict(type='array',items=obj({key:{'type':'string','enum':names},'value':value})) if names else dict(type='array',maxItems=0,items=obj({key:{'type':'string'},'value':{'type':'string'}}))
 schema=obj({'note':{'type':'string'},'changes':rows('setting',allowed,{'anyOf':[{'type':'string'},{'type':'number'}]}),'actions':rows('name',[t['name'] for t in tools],{'type':'string'})})
 settings={}
 for k in spec:
  label,_,*a=spec[k];t=kind(spec[k]);e={'label':label,'now':d[k]}
  e.update({'min':a[0],'max':a[1],'step':a[2]} if t=='number' else {'allowed':list(dict.fromkeys(a))} if t=='choice' else a[0])
  settings.setdefault(groups.get(k,'Other'),{})[k]=e
 facts=dict(settings=settings,state=state_now or {},actions=list(tools),conversation=history,request=q)
 if area is not None:
  facts['area']='The person drew a box on the watch around these parts: '+(', '.join(area) or 'none')+'. This chat is only about that area, so read words like this, it or here as those parts. You can only change '+(', '.join(allowed) or 'nothing')+'. If the request needs any other setting, leave it alone and say which part it belongs to, so the person can add that part to the area.'
 if retry:facts['yourFirstAnswer']=retry['answer'];facts['problemsWithIt']=retry['problems'];facts['whatNow']='The person has not seen your first answer. Give a complete corrected answer to the request. If a problem cannot be fixed, be open about it in note.'
 prompt=BRIEF+'\n'+json.dumps(facts,ensure_ascii=False)
 with tempfile.TemporaryDirectory() as tmp:
  try:result=(ask_claude if provider=='claude' else ask_codex)(find(provider),prompt,schema,Path(tmp))
  except subprocess.TimeoutExpired:raise ValueError(name+' took too long to answer. Send again.')
 if not isinstance(result.get('note'),str):raise ValueError(name+' sent an empty reply. Send again.')
 def items(key):return [x for x in result.get(key) or [] if isinstance(x,dict)]
 changes,problems=read_changes(items('changes'),allowed)
 known={t['name'] for t in tools}
 return dict(note=result['note'],changes={k:v for k,v in changes.items() if v!=d[k]},actions=[dict(name=x['name'],value=str(x.get('value') or '')) for x in items('actions') if x.get('name') in known][:12],problems=problems)
lock=threading.Lock();building=threading.Lock();cad_lock=threading.Lock()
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
   if not 0<n<(5000000 if self.path=='/cad' else 200000):raise ValueError('Request size')
   x=json.loads(self.rfile.read(n))
   if self.path=='/status':return self.reply({n:state(n) for n in NAMES})
   if self.path=='/connect':
    if x.get('provider') not in NAMES:raise ValueError('Invalid provider')
    connect(x['provider']);return self.reply({})
   if self.path=='/cad-state':return self.reply(cad_state())
   if self.path=='/cad-setup':
    with cad_lock:
     if cad_state()['state'] in ('missing','failed'):cad_job.update(state='installing',error='');threading.Thread(target=cad_install,daemon=True).start()
    return self.reply(cad_state())
   if self.path=='/cad':
    if not isinstance(x.get('recipe'),dict) or not isinstance(x['recipe'].get('parts'),list):raise ValueError('Invalid parts')
    if not building.acquire(False):raise ValueError('The CAD engine is still busy with the last package.')
    try:return self.reply(cad_build(x['recipe']))
    finally:building.release()
   if not valid(x['d']):raise ValueError('Invalid design')
   if self.path=='/stl':
    tool=shutil.which('openscad') or os.environ.get('OPENSCAD')
    if not tool:raise ValueError('Install OpenSCAD on PATH or export SCAD and open it manually.')
    with tempfile.TemporaryDirectory() as tmp:
     args=[tool,'-o','fit.stl']
     for k,v in scad_values(x.get('scad')).items():args+=['-D',k+'='+str(v)]
     r=run(args+[str(root/'case.scad')],cwd=tmp)
     if r.returncode:raise ValueError('OpenSCAD render failed')
     return self.reply((Path(tmp)/'fit.stl').read_bytes(),'model/stl')
   if self.path!='/ask' or not isinstance(x['q'],str) or not 0<len(x['q'])<=1200:raise ValueError('Invalid request')
   history=x.get('history',[])
   if not isinstance(history,list) or len(history)>12 or any(not isinstance(t,str) or len(t)>1600 for t in history):raise ValueError('Invalid conversation')
   area=x.get('area')
   if area is not None and (not isinstance(area,list) or len(area)>12 or any(not isinstance(g,str) or len(g)>20 for g in area)):raise ValueError('Invalid area')
   if x.get('provider') not in NAMES:raise ValueError('Invalid provider')
   tools,retry=x.get('tools',[]),x.get('retry')
   if not isinstance(tools,list) or len(tools)>60 or any(not isinstance(t,dict) or not isinstance(t.get('name'),str) for t in tools):raise ValueError('Invalid actions')
   if retry is not None and (not isinstance(retry,dict) or not {'answer','problems'}<=retry.keys()):raise ValueError('Invalid retry')
   if not lock.acquire(False):raise ValueError('Still answering the last message')
   try:self.reply(propose(x['d'],x['q'],history,area,x['provider'],tools,x.get('state'),retry))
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
