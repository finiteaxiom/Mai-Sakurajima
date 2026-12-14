import bpy as b, math as m, random as r, os, sys, json
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
r.seed(42)
D=os.environ['MAI_ART_OUT']
os.makedirs(D,exist_ok=True)
cafe='--cafe' in sys.argv
objects=[]
group='wall'
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=20
s.cycles.use_denoising=True
s.cycles.max_bounces=4
try:
 p=b.context.preferences.addons['cycles'].preferences
 p.compute_device_type='OPTIX';p.get_devices()
 for dev in p.devices:dev.use=dev.type=='OPTIX'
 if any(dev.use for dev in p.devices):s.cycles.device='GPU'
except Exception as e:print(e)
s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100
s.render.film_transparent=True
s.world=b.data.worlds.new('Marine')
s.world.use_nodes=True
sky=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND')
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
def rgb(h):return [pow(i/255,2.2) for i in bytes.fromhex(h)]+[1]
def material(h,glow=0):
 mat=b.data.materials.new(h);mat.use_nodes=True
 node=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 node.inputs['Base Color'].default_value=rgb(h)
 node.inputs['Roughness'].default_value=.55
 if glow:
  node.inputs['Emission Color'].default_value=rgb(h);node.inputs['Emission Strength'].default_value=glow
 return mat
M={}
def shape(pos,size,c,bevel=.02,mode='cube',rot=(0,0,0)):
 if mode=='cube':b.ops.mesh.primitive_cube_add(size=1,location=pos)
 if mode=='orb':b.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=.5,location=pos)
 if mode=='tube':b.ops.mesh.primitive_cylinder_add(vertices=32,radius=.5,depth=1,location=pos)
 o=b.context.object;o.dimensions=size
 o['section']=group
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler=rot
 if bevel and mode!='orb':
  mod=o.modifiers.new('Round','BEVEL');mod.width=bevel;mod.segments=3
 if type(c)==str:
  if c not in M:M[c]=material(c)
  c=M[c]
 objects.append([group,mode,pos,size,c.name.split('.')[0],rot,bevel])
 o.data.materials.append(c)
 return o
q=shape
def orb(p,z,c,a=(0,0,0)):return q(p,z,c,0,'orb',a)
def tube(p,z,c,a=(0,0,0)):return q(p,z,c,.009,'tube',a)
wood='a96138';oak='ce9055';dark='51322e';ivory='fff2ce';ink='24334a';rose='c05653';teal='527e83';gold='e3ab55'
palette=[ivory,ink,teal,rose,gold,'89a5af','da996d']
glass=material('9ae5ec',.38);bulb=material('ffbf65',3)
# cutaway, planks and joinery
q((0,0,-.17),(8.3,5.7,.34),dark,.08)
for i in range(16):q((0,-2.57+i*.343,0),(8.12,.34,.08),r.choice(['cc905a','c08754','d69f6b','bd8251']),.008)
q((-4,0,1.94),(.16,5.55,4),'efd2ab')
q((0,2.68,.57),(8,.18,1.1),'f6dcb5')
for x in [-3.25,3.25]:q((x,2.68,2.48),(1.53,.18,2.94),'f6dcb5')
for x in [-4,4,-2.48,2.48]:q((x,2.56,2),(.14,.25,4.1),wood)
for z in [.17,3.95]:
 q((0,2.56,z),(8.23,.21,.19),wood)
 q((-4,-.08,z),(.24,5.7,.19),wood)
q((0,2.52,1.12),(5.25,.48,.12),oak)
for x in [-1.32,0,1.32]:q((x,2.68,2.5),(.072,.08,2.8),wood)
q((0,2.67,3.27),(5,.09,.07),wood)
group='sky'
# seaside through the window
sea=material('398bbb',.4);air=material('8dd8ff',.6);sun=material('fff5a3',3)
q((.05,2.82,1.72),(5.38,.04,1.2),sea)
q((.05,2.82,3.1),(5.38,.04,1.58),air)
orb((1.03,2.77,2.94),(.49,.025,.49),sun)
for i in range(72):
 x=r.uniform(-2.36,2.36)
 q((x,2.76,r.uniform(1.32,2.28)),(r.uniform(.05,.27),.01,.012),sun if abs(x-1)<.46 else glass,.002)
for i in range(10):orb((-2.4+i*.22,2.75,2.27),(.59,.04,r.uniform(.1,.42)),'47718d')
group='curtain'
for x in (-2.29,2.29):
 for i in range(6):tube((x+i*.079*(1 if x>0 else -1),2.29,2.54),(.127,.17,2.8),ivory)
group='wardrobe'
# sliding wardrobe
q((-3.44,1.55,1.58),(1.03,1.86,3.14),wood,.07)
for y in (1.11,1.99):
 q((-2.9,y,1.57),(.09,.85,2.99),oak,.04)
 q((-2.84,y,1.7),(.03,.7,2.44),'e3ae74')
 orb((-2.77,1.55+(y-1.55)*.31,1.55),(.11,.11,.11),gold)
group='knowledge'
# shelves and books
q((3.25,2.25,1.36),(1.4,.55,2.69),wood)
for z in [.21,.86,1.5,2.13]:
 q((3.25,1.962,z+.265),(1.23,.03,.55),dark)
 for j in range(8):
  h=r.uniform(.31,.53);x=2.74+j*.143
  q((x,1.86,z+h/2),(.13,.28,h),r.choice(palette),.007)
  q((x,1.712,z+.1),(.105,.01,.025),gold)
 q((3.25,1.89,z),(1.42,.44,.066),oak)
group='plant'
def plant(x,y,z,a):
 tube((x,y,z+.18*a),(.44*a,.44*a,.36*a),'bd6746')
 tube((x,y,z+.35*a),(.49*a,.49*a,.09*a),'efac76')
 for i in range(16):
  t=r.random()*6.28
  orb((x+.2*a*m.sin(t),y+.2*a*m.cos(t),z+r.uniform(.52,.91)*a),(.18*a,.21*a,.7*a),r.choice(['447856','85ad63','336658']),(-m.cos(t),m.sin(t),0))
plant(3.25,2.1,2.75,.94);plant(-3.23,-2.18,.06,1.41)
group='sofa'
# sofa
q((-3,-.63,.45),(1.62,2.32,.69),teal,.17)
q((-3.6,-.63,.94),(.46,2.35,1.44),'46757c',.17)
for y in [-1.7,.44]:q((-3,y,.76),(1.62,.28,.76),teal,.13)
for y in [-1.1,-.18]:
 q((-2.88,y,.82),(1.22,.9,.24),'81aaa6',.12)
 q((-3.22,y,1.24),(.29,.67,.65),ivory if y<-.8 else gold,.136,rot=(.12,-.23,.02))
group='rug'
# rug
for i,c in enumerate(['315872','e1b772','507e8b','63969a']):
 tube((-.53,-.89,.055+i*.008),(3.54-i*.16,2.8-i*.15,.018),c)
group='desk'
# desk
for x in [-1.75,1.12]:
 for y in [1,1.95]:q((x,y,.63),(.11,.12,1.2),wood)
q((-.31,1.48,1.21),(3.21,1.31,.13),oak,.05)
group='talk'
q((-.31,1.49,1.294),(1.02,.72,.043),ink)
q((-.31,1.83,1.62),(1.06,.063,.69),ink,.04,rot=(-.12,0,0))
q((-.31,1.78,1.62),(.967,.035,.58),glass,rot=(-.12,0,0))
for j in range(4):
 for i in range(10):q((-.72+i*.09,1.38+j*.09,1.322),(.076,.073,.012),'526579',.002)
group='memory'
q((-1.31,1.26,1.32),(.61,.53,.078),rose,rot=(0,0,.21))
q((-1.31,1.26,1.363),(.3,.16,.02),ivory,rot=(0,0,.21))
group='moments'
q((.78,1.12,1.32),(.29,.48,.06),ink,rot=(0,0,-.17))
q((.78,1.12,1.353),(.25,.42,.01),glass,rot=(0,0,-.17))
group='cup'
tube((.44,1.64,1.44),(.24,.24,.31),ivory)
tube((.44,1.64,1.598),(.21,.21,.01),dark)
group='lamp'
tube((-1.53,1.84,1.32),(.43,.43,.08),dark)
tube((-1.53,1.84,1.78),(.045,.045,.93),gold)
b.ops.mesh.primitive_cone_add(vertices=48,radius1=.36,radius2=.18,depth=.41,location=(-1.53,1.84,2.21))
b.context.object.data.materials.append(bulb)
group='focus'
# alarm clock
tube((1,1.8,1.57),(.58,.58,.19),rose,(m.pi/2,0,0))
tube((1,1.695,1.57),(.5,.5,.02),ivory,(m.pi/2,0,0))
for a in [-.7,1.45]:q((1,1.67,1.57),(.021,.023,.298),ink,rot=(0,a,0))
for x in [.82,1.18]:orb((x,1.79,1.81),(.22,.19,.14),rose)
group='reel'
# media cabinet
q((3.04,-.54,.49),(1.73,.78,.88),oak,.05)
for x in [2.64,3.44]:
 q((x,-.95,.5),(.76,.07,.69),wood)
 orb((x,-1,.57),(.075,.07,.075),gold)
q((3.04,-.51,1.57),(1.65,.31,1.1),ink,.09)
q((3.04,-.68,1.57),(1.51,.05,.95),'354060',.05)
for x in [2.56,3.54]:q((x,-.54,.98),(.08,.14,.22),ink)
group='sound'
# radio and mailbox
q((2.7,-2,.4),(1.07,.51,.7),rose,.1)
tube((2.52,-2.267,.41),(.49,.49,.05),dark,(m.pi/2,0,0))
for i in range(5):q((2.52,-2.3,.27+i*.07),(.37,.022,.023),oak)
for z in [.31,.55]:tube((3,-2.28,z),(.144,.144,.09),ivory,(m.pi/2,0,0))
q((2.7,-2,1.09),(.023,.023,.84),dark,rot=(0,.36,0))
group='mail'
q((1.03,.34,.4),(.84,.69,.71),rose,.06)
for i in range(3):q((1.03,.19+i*.14,.8+i*.05),(.68,.09,.44),ivory,rot=(.1,0,i*.13))
group='calendar'
# wall calendar + photo
for y,z in [(-1.54,2.68),(-.27,2.55)]:
 group='calendar' if y < -1 else 'album'
 q((-3.86,y,z),(.05,.93,1.09),ivory)
 q((-3.82,y,z+.14),(.05,.8,.61),teal if y> -1 else rose)
 orb((-3.78,y,z+.2),(.04,.28,.28),gold)
 for i in range(5):q((-3.82,y-.32+i*.16,z-.32),(.02,.11,.11),dark)
if cafe:
 # Replace the lounge with a terrace, retaining the anchor points of shared objects.
 for obj in list(b.context.scene.objects):
  tag=obj.get('section')
  if tag in ['sofa','rug','curtain','desk'] or (tag=='wall' and obj.location.z>1.6 and obj.location.x>-3.8):
   b.data.objects.remove(obj,do_unlink=True)
 objects[:]=[row for row in objects if row[0] not in ['sofa','rug','curtain','desk'] and not(row[0]=='wall' and row[2][2]>1.6 and row[2][0]>-3.8)]
 group='terrace'
 for sign in [-1,1]:
  q((3.32*sign,2.79,2.5),(1.58,.03,2.75),air)
  q((3.32*sign,2.75,1.72),(1.58,.04,1.2),sea)
 for i in range(17):
  x=(i-8)*.48
  c=ivory if i%2 else '247477'
  q((x,2.07,4.14),(.485,1.67,.09),c,rot=(.28,0,0))
  q((x,1.27,3.8),(.48,.06,.32),c)
  orb((x,1.27,3.65),(.48,.07,.22),c)
 for x in [-3.95,3.95]:
  tube((x,1.42,2),(.11,.11,4),dark)
 for x in [-2.7,-1.1,.5,2.1,3.5]:
  tube((x,1.65,3.45),(.026,.026,1.09),ink)
  orb((x,1.65,2.91),(.27,.27,.33),bulb)
  tube((x,1.65,3.04),(.39,.39,.1),gold)
 group='desk'
 q((-.31,1.57,.62),(3.25,1.1,1.17),'20585c',.06)
 for i in range(22):q((-1.86+i*.148,1,.61),(.08,.04,1.06),'388180')
 q((-.31,1.48,1.21),(3.46,1.35,.13),'fac58d',.06)
 group='sofa'
 q((-3.48,-.7,.45),(.86,2.05,.81),'994b39',.1)
 q((-3.82,-.7,1.09),(.22,2.02,.89),'aa553c',.08)
 for y in [-1.18,-.23]:q((-3.42,y,.89),(.8,.9,.18),'edaf61',.08)
 group='terrace'
 for x,y in [(-2.58,-.73),(.41,-2.05)]:
  tube((x,y,.55),(.106,.106,1.09),ink)
  tube((x,y,.09),(.65,.65,.09),dark)
  tube((x,y,1.12),(1.35,1.35,.11),oak)
  for dx in [-.29,.29]:
   tube((x+dx,y,1.2),(.46,.46,.033),ivory)
   tube((x+dx,y,1.32),(.28,.28,.22),ivory)
   tube((x+dx,y,1.435),(.237,.237,.012),dark)
   orb((x+dx,y,1.444),(.11,.064,.01),'e4ba85')
 q((1.78,2.49,1.145),(1.1,.55,.09),wood)
 for i in range(4):
  x=1.47+i*.206
  tube((x,2.43,1.42),(.16,.16,.46),['83462f','3e7657','b04d30','56757a'][i])
  tube((x,2.43,1.71),(.077,.077,.16),gold)
 group='rug'
 tube((-.52,-.77,.065),(2.38,1.48,.024),'ae7753')
details=Path(__file__).with_name('interior.py')
exec(compile(details.read_text(encoding='utf8'),str(details),'exec'))
b.ops.object.camera_add(location=(7,-16,10.7));cam=b.context.object;s.camera=cam
cam.rotation_euler=(Vector((0,0,1.84))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=15.8 if cafe else 14.2
if cafe:
 cam.location.z+=.22
def light(name,pos,target,size):
 b.ops.object.light_add(type='AREA',location=pos)
 o=b.context.object;o.name=name;o.data.shape='DISK';o.data.size=size
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
 return o.data
main=light('window',(0,2.23,3.57),(-2,-2,0),3.6)
front=light('fill',(2,-4,7),(0,0,0),5)
lamp=light('desk',(-1.53,1.84,1.99),(-1.52,1.84,0),.55)
lamp.color=(1,.48,.11)
b.context.view_layer.update()
pins={}
anchors={}
for k,v in dict(memory=(-1.31,1.26,1.38),album=(-3.8,-.27,2.6),calendar=(-3.8,-1.54,2.64),knowledge=(3.25,1.83,1.9),moments=(.78,1.12,1.38),mail=(1.03,.19,.74),wardrobe=(-2.82,1.4,1.58),focus=(1,1.68,1.66),sound=(2.7,-2.28,.46),reel=(3.04,-.68,1.57),window=(.3,2.58,3.1),talk=(-.31,1.8,1.64),plant=(-3.22,-2.24,.99),rug=(-.41,-1,.1),desk=(-1.52,1.83,2.2)).items():
 anchors[k]=v
 u=world_to_camera_view(s,cam,Vector(v));pins[k]=[round(u.x*100,2),round((1-u.y)*100,2)]
objects.append(['lamp','shade',[-1.53,1.84,2.21],[.72,.72,.41],'ffbf65',[0,0,0],0])
if cafe:
 with open(D+'/cafe-data.js','w') as output:
  output.write('window.MaiCafeData='+json.dumps(dict(objects=objects,anchors=anchors,pins=pins),separators=(',',':'))+';\n')
 if '--pins-only' in sys.argv:sys.exit(0)
 main.energy=880;front.energy=760;lamp.energy=35
 sky.inputs[0].default_value=(.7,.84,1,1);sky.inputs[1].default_value=.4
 b.ops.wm.save_as_mainfile(filepath=D+'/Shonan.blend')
 b.ops.export_scene.gltf(filepath=D+'/Shonan.glb',export_format='GLB')
 s.render.filepath=D+'/cafe.png'
 b.ops.render.render(write_still=True)
 sys.exit(0)
with open(D+'/room-data.js','w') as output:
 output.write('window.MaiRoomData='+json.dumps(dict(objects=objects,anchors=anchors,pins=pins),separators=(',',':'))+';\n')
print(pins)
json.dump(pins,open(D+'/pins.json','w'))
if '--pins-only' in sys.argv: sys.exit(0)
for k,c,f,a,l,water,horizon in [
 ('day',(1,.87,.62),860,.52,0,'3095bc','71d3ff'),
 ('dusk',(1,.38,.12),340,.27,32,'7f739f','ff8575'),
 ('night',(.26,.39,1),78,.08,65,'17377e','192a5b'),
 ('rain',(.32,.52,.83),121,.14,58,'335479','5876a2'),
 ('sleep',(.23,.35,1),36,.032,7,'1d2871','101a47')]:
 emit.inputs[1].default_value={'night':.09,'rain':.38,'sleep':.03,'day':1.25,'dusk':.67}[k]
 main.color=c;main.energy=f*1.3;front.energy=f;front.color=(.68,.78,1)
 lamp.energy=l;sky.inputs[0].default_value=(.61,.7,1,1);sky.inputs[1].default_value=a
 for mat,h in [(sea,water),(air,horizon)]:
  n=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
  for socket in ['Base Color','Emission Color']:n.inputs[socket].default_value=rgb(h)
 if k=='day':b.ops.wm.save_as_mainfile(filepath=D+'/MaiSeaside.blend')
 s.render.filepath=D+'/'+k+'.png'
 b.ops.render.render(write_still=True)
