"""Builds the finished parts with the OpenCascade CAD kernel, checks every pair for collisions and writes STEP files.

Runs in its own process: python cad.py recipe.json output_folder. Needs the cadquery-ocp package, nothing else.
The recipe comes from recipe() in construct.js. Lengths are mm."""
import csv,json,math,re,sys
from pathlib import Path
from OCP.gp import gp_Pnt,gp_Dir,gp_Ax1,gp_Ax2,gp_Ax3,gp_Circ,gp_Vec,gp_Trsf
from OCP.TColgp import TColgp_Array1OfPnt
from OCP.Geom import Geom_BezierCurve
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeEdge,BRepBuilderAPI_MakeWire,BRepBuilderAPI_MakeFace
from OCP.BRepPrimAPI import BRepPrimAPI_MakePrism,BRepPrimAPI_MakeRevol
from OCP.BRepAlgoAPI import BRepAlgoAPI_Fuse,BRepAlgoAPI_Cut,BRepAlgoAPI_Common
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps
from OCP.BRepBndLib import BRepBndLib
from OCP.Bnd import Bnd_Box
from OCP.TopLoc import TopLoc_Location
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_SOLID
from OCP.TopTools import TopTools_ListOfShape
from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
from OCP.STEPCAFControl import STEPCAFControl_Writer
from OCP.STEPControl import STEPControl_AsIs
from OCP.Interface import Interface_Static
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString as Text
from OCP.TDataStd import TDataStd_Name
from OCP.XCAFDoc import XCAFDoc_DocumentTool,XCAFDoc_ColorSurf
from OCP.Quantity import Quantity_Color,Quantity_TOC_sRGB
from OCP.IFSelect import IFSelect_RetDone

near=lambda a,b:math.dist(a,b)<1e-7
def frame(use):
 """Placement from a part's own axes to the watch."""
 z=gp_Dir(*use.get('z',[0,0,1]));x=gp_Dir(*use.get('x',[1,0,0]));t=gp_Trsf()
 t.SetTransformation(gp_Ax3(gp_Pnt(*use.get('at',[0,0,0])),z,x),gp_Ax3());return TopLoc_Location(t)
def wire(path,flat):
 """Closed line, arc and Bezier outline. flat puts it on the xy plane, otherwise on xz for turning."""
 pt=(lambda p:gp_Pnt(p[0],p[1],0)) if flat else (lambda p:gp_Pnt(p[0],0,p[1]))
 make=BRepBuilderAPI_MakeWire();a=path['start']
 for s in path['segs']:
  b=s['to']
  if s.get('c'):
   c=s['c'];up=(1 if s['ccw'] else -1)*(1 if flat else -1);axis=gp_Dir(0,0,up) if flat else gp_Dir(0,up,0)
   circle=gp_Circ(gp_Ax2(pt(c),axis),math.dist(a,c))
   edge=BRepBuilderAPI_MakeEdge(circle) if near(a,b) else BRepBuilderAPI_MakeEdge(circle,pt(a),pt(b))
  elif near(a,b):continue
  elif s.get('b'):
   poles=TColgp_Array1OfPnt(1,4)
   for i,p in enumerate([a,*s['b'],b]):poles.SetValue(i+1,pt(p))
   edge=BRepBuilderAPI_MakeEdge(Geom_BezierCurve(poles))
  else:edge=BRepBuilderAPI_MakeEdge(pt(a),pt(b))
  make.Add(edge.Edge());a=b
 return make.Wire()
def boolean(tool,base,others):
 # Tools go in one at a time: slower than one call, but a bad cut then shows up on its own.
 for o in others:
  op=tool(base,o)
  if not op.IsDone():raise ValueError('a cut or join failed')
  base=op.Shape()
 tidy=ShapeUpgrade_UnifySameDomain(base,True,True,False);tidy.Build();return tidy.Shape()
def engrave(base,letters):
 # Letters never touch each other, so they can all be cut at once.
 one,many=TopTools_ListOfShape(),TopTools_ListOfShape();one.Append(base)
 for l in letters:many.Append(l)
 op=BRepAlgoAPI_Cut();op.SetArguments(one);op.SetTools(many);op.Build()
 if not op.IsDone():raise ValueError('the engraving could not be cut')
 return op.Shape()
def build(s):
 if 'revolve' in s:
  face=BRepBuilderAPI_MakeFace(wire(s['revolve'],False),True).Face();shape=BRepPrimAPI_MakeRevol(face,gp_Ax1(gp_Pnt(0,0,0),gp_Dir(0,0,1))).Shape()
 elif 'extrude' in s:
  e=s['extrude'];face=BRepBuilderAPI_MakeFace(wire(e['outer'],True),True)
  for h in e['holes']:face.Add(wire(h,True))
  shape=BRepPrimAPI_MakePrism(face.Face(),gp_Vec(0,0,e['z1']-e['z0'])).Shape().Moved(frame({'at':[0,0,e['z0']]}))
 else:
  kind=next(k for k in ('fuse','cut','common','engrave') if k in s);first,*rest=[build(x) for x in s[kind]]
  if kind=='engrave':return engrave(first,rest)
  shape=boolean({'fuse':BRepAlgoAPI_Fuse,'cut':BRepAlgoAPI_Cut,'common':BRepAlgoAPI_Common}[kind],first,rest)
 return shape.Moved(frame(s)) if any(k in s for k in ('at','z','x')) else shape
def volume(shape):
 g=GProp_GProps();BRepGProp.VolumeProperties_s(shape,g,1e-6);return g.Mass()
def solids(shape):
 e=TopExp_Explorer(shape,TopAbs_SOLID);n=0
 while e.More():n+=1;e.Next()
 return n
def bounds(shape):
 b=Bnd_Box();BRepBndLib.Add_s(shape,b);return b
class Document:
 """One STEP file with names, colours and an assembly tree."""
 def __init__(self):
  self.doc=TDocStd_Document(Text('time-forge'));self.shapes=XCAFDoc_DocumentTool.ShapeTool_s(self.doc.Main());self.colors=XCAFDoc_DocumentTool.ColorTool_s(self.doc.Main())
 def name(self,label,text):TDataStd_Name.Set_s(label,Text(text,True))
 def part(self,shape,text,rgb):
  l=self.shapes.AddShape(shape,False);self.name(l,text);self.colors.SetColor(l,Quantity_Color(*rgb,Quantity_TOC_sRGB),XCAFDoc_ColorSurf);return l
 def group(self,text):
  l=self.shapes.NewShape();self.name(l,text);return l
 def place(self,into,what,where,text):self.name(self.shapes.AddComponent(into,what,where),text)
 def write(self,path):
  self.shapes.UpdateAssemblies();Interface_Static.SetCVal_s('write.step.schema','AP214IS');Interface_Static.SetCVal_s('write.step.unit','MM')
  w=STEPCAFControl_Writer();w.SetNameMode(True);w.SetColorMode(True);w.Transfer(self.doc,STEPControl_AsIs)
  if w.Write(str(path))!=IFSelect_RetDone:raise ValueError('could not write '+path.name)
slug=lambda t:re.sub(r'[^A-Za-z0-9]+','-',t).strip('-').lower()
def main(recipe,out):
 built,problems=[],[]
 for p in recipe['parts']:
  try:
   shape=build(p['solid'])
   if not BRepCheck_Analyzer(shape).IsValid() or solids(shape)!=1:problems.append([p['name'],'','the shape is not one clean solid ('+str(solids(shape))+' pieces)','']);continue
   built.append((p,shape,volume(shape)))
  except Exception as e:problems.append([p['name'],'','could not be built: '+str(e)[:120],''])
 whole=Document();top=whole.group(recipe['name']);groups={};placed=[]
 for p,shape,_ in built:
  label=whole.part(shape,p['id']+' '+p['name'],p['color'])
  if p['group'] not in groups:groups[p['group']]=whole.group(p['group'])
  for u in p['uses']:
   whole.place(groups[p['group']],label,frame(u),u.get('ref') or p['name']);moved=shape.Moved(frame(u));placed.append((p['name'],p['name']+(', '+u['ref'] if u.get('ref') and p['name'] not in u['ref'] else ''),moved,bounds(moved)))
  if not p['reference']:
   one=Document();one.part(shape,p['id']+' '+p['name'],p['color']);folder=out/slug(p['supplier'])/'step';folder.mkdir(parents=True,exist_ok=True);one.write(folder/(re.sub('[^A-Za-z0-9-]','',p['id'])+'-'+slug(p['name'])+'.step'))
 for g,l in groups.items():whole.place(top,l,TopLoc_Location(),g)
 whole.write(out/'assembly.step')
 # Every pair that comes close is really cut against each other.
 pairs=0;meant=[]
 for i,(a,ra,sa,ba) in enumerate(placed):
  for b,rb,sb,bb in placed[i+1:]:
   if ba.IsOut(bb):continue
   pairs+=1;op=BRepAlgoAPI_Common(sa,sb);v=volume(op.Shape()) if op.IsDone() else -1
   if v<0:problems.append([ra,rb,'could not be compared',''])
   elif v>2e-3:
    why=next((m[2] for m in recipe['meant'] if {m[0],m[1]}=={a,b}),None);(meant if why else problems).append([ra,rb,why or 'parts overlap','%.3f mm3'%v])
 with open(out/'fit-report.csv','w',newline='',encoding='utf-8-sig') as f:
  w=csv.writer(f);w.writerow(['Result','Part','Other part','Finding','Overlap']);[w.writerow(['PROBLEM',*r]) for r in problems];[w.writerow(['Intended',*r]) for r in meant]
  w.writerow(['Summary','%d parts built, %d placed'%(len(built),len(placed)),'%d close pairs compared'%pairs,'%d problems'%len(problems),''])
 return dict(parts=len(built),placed=len(placed),pairs=pairs,problems=problems,meant=meant,mass={p['id']:v*p['density']/1000 for p,_,v in built if not p['reference']})
if __name__=='__main__':
 result=main(json.loads(Path(sys.argv[1]).read_text(encoding='utf-8')),Path(sys.argv[2]));(Path(sys.argv[2])/'result.json').write_text(json.dumps(result),encoding='utf-8')
