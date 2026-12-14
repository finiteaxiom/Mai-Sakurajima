"""Detailed furniture pass, run in room.py's scene before exporting the transform table."""
from math import sin,cos,pi
import bmesh
from pathlib import Path

# Reuse unit meshes for the small fittings. No context-sensitive operator per instance.
bank={}
def part(pos,size,col,kind='cube',rot=(0,0,0),tag='joinery'):
    if col not in M:M[col]=material(col, 3 if tag=='fairy' else 0)
    key=(kind,col)
    if key not in bank:
        mesh=b.data.meshes.new(kind+' '+col)
        bm=bmesh.new()
        if kind=='cube':bmesh.ops.create_cube(bm,size=1)
        elif kind=='tube':bmesh.ops.create_cone(bm,cap_ends=True,segments=24,radius1=.5,radius2=.5,depth=1)
        else:bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=.5)
        bm.to_mesh(mesh);bm.free();mesh.materials.append(M[col]);bank[key]=mesh
    item=b.data.objects.new(tag,bank[key]);s.collection.objects.link(item)
    item.location=pos;item.scale=size;item.rotation_euler=rot
    objects.append([tag,kind,pos,size,col,rot,0])
def ring(x,y,z,w,h,col,count=24,tag='joinery'):
    for k in range(count):
        a=k*2*pi/count
        part((x+cos(a)*w,y+sin(a)*h,z),(.018,.025+2*pi*h/count,.014),col,rot=(0,0,a),tag=tag)
def bloom_at(x,y,z,scale):
    part((x,y,z+scale*.1),(.22*scale,.22*scale,.27*scale),ivory,'orb')
    for i in range(9):
        a=i*2.4;rad=.12*scale
        p=(x+rad*cos(a),y+rad*sin(a),z+scale*(.42+.07*sin(i*3.7)))
        part((x+rad*.5*cos(a),y+rad*.5*sin(a),z+.29*scale),(.013,.013,.34*scale),teal,'tube',(-.4*sin(a),.4*cos(a),0))
        part(p,(.103*scale,)*3,('dc7867','ffdbc2','ffe097')[i%3],'orb')
def handle(x,y,z):
    for j in range(13):
        a=j*pi/12-pi/2
        part((x+cos(a)*.094,y,z+sin(a)*.085),(.04,.034,.04),ivory,'orb')
handle(.55,1.64,1.45)
# Work surface, brass hinges and pen tray
for x in [-1.78,1.15]:
    part((x,.88,1.115),(.13,.11,.07),gold)
part((-.31,.856,1.207),(3.11,.023,.018),gold)
for j in range(3):
    part((-.907+j*.031,1.19,1.31),(.021,.32,.022),[ink,gold,rose][j],rot=(0,0,-.09))
for j in range(12):
    a=j*pi/6
    part((1+.207*sin(a),1.673,1.57+.207*cos(a)),(.013,.014,.044 if not j%3 else .024),dark,rot=(0,a,0))
# Copper window hardware and hanging string of warm lights.
for j in range(45):
    a=j/44
    x=(a-.5)*4.95;z=3.83-.42*sin(2*pi*a)**2
    part((x,2.181,z),(.126,.018,.018),dark,rot=(0,.488*sin(4*pi*a),0))
    if j%4==2:
        part((x,2.18,z-.055),(.022,.021,.109),dark)
        part((x,2.18,z-.142),(.084,.084,.105),'ffdb89','orb',tag='fairy')
for side in [-1,1]:
    part((side*2.46,2.41,2.55),(.045,.04,2.83),gold)
    part((side*2.49,2.26,3.96),(.17,.17,.17),gold,'orb')
for z in [1.12,3.92]:part((0,2.22,z),(5.24,.052,.035),gold)
for x in [-1.32,0,1.32]:
    part((x,2.627,2.54),(.018,.032,2.66),gold)
# Wainscot panels, shelves, framed prints, record player.
for y in [-2.58+i*.49 for i in range(11)]:part((-3.906,y,.81),(.045,.031,1.48),'bd8a62')
for z in [.16,1.52,1.62]:part((-3.88,-.1,z),(.084,5.22,.052),wood)
for y,z in [(-1.54,2.68),(-.27,2.55)]:
    for i in [-1,1]:
        part((-3.79,y+i*.478,z),(.084,.052,1.18),wood)
        part((-3.79,y,z+i*.562),(.082,1,.057),wood)
    for j in range(3):
        for i in range(5):part((-3.77,y-.32+i*.16,z-.235-j*.085),(.012,.081,.03),[ink,rose,ink][j])
for z in [.21,.86,1.5,2.13]:
    for j in range(8):
        for h in [.049,.237]:
            part((2.74+j*.143,1.707,z+h),(.109,.016,.011),ivory)
    part((3.25,1.645,z),(1.37,.045,.022),gold)
for i in range(11):part((2.578+i*.09,-.998,.46),(.014,.025,.53),oak)
for j in range(8):part((3.44,-.998,.237+.066*j),(.54,.015,.014),dark)
for x in [2.36,3.72]:part((x,-.96,.11),(.131,.16,.21),dark)
for j in range(12):part((2.49+j*.04,-2.28,.655),(.016,.01,.055 if j%3==0 else .03),ivory)
part((2.69,-2,.89),(.69,.06,.06),dark)
for x in [2.38,3.0]:part((x,-2,.79),(.047,.06,.21),gold)
if cafe:
    # Espresso machine, twin brass spouts, stacked cups, display of pastries.
    part((1.84,1.62,1.19),(1.09,.7,.16),oak)
    for x in [1.48,2.2]:part((x,1.63,.61),(.096,.53,1.13),dark)
    part((1.84,1.63,1.53),(.93,.5,.53),'285557')
    part((1.84,1.48,1.85),(1.02,.61,.21),rose)
    for x in [1.61,2.06]:
        part((x,1.22,1.69),(.14,.14,.18),gold,'tube')
        part((x,1.17,1.413),(.21,.21,.21),ivory,'tube')
        part((x,1.17,1.52),(.171,.171,.012),dark,'tube')
        part((x,1.15,1.85),(.08,.08,.08),ivory,'orb')
        for i in range(2):part((x,1.54,2.04+i*.115),(.198,.198,.16),ivory,'tube')
    for x,y in [(-2.58,-.73),(.41,-2.05)]:
        for dx in [-.29,.29]:handle(x+dx+.13,y,1.32)
        bloom_at(x,y+.33,1.18,.73)
        ring(x,y,1.178,.641,.641,gold,48)
    for x in [-3.74,3.69]:
        part((x,2.1,1.16),(.48,.81,.36),wood)
        for j in range(3):bloom_at(x,1.83+.28*j,1.34,.84)
    for i in range(17):
        part(((i-8)*.48,1.224,3.82),(.45,.032,.027),gold)
else:
    bloom_at(-2,2.45,1.19,1.1)
    for side in [-1,1]:
        for i in range(6):
            part((side*(2.29+i*.079),2.28,3.96),(.045,.129,.145),gold,'orb')
    # Turned sofa legs, welt trim, upholstered buttons.
    for y in [-1.61,.35]:
        for x in [-3.58,-2.36]:part((x,y,.15),(.13,.127,.22),wood,'tube',tag='upholstery')
    for i in range(8):
        for z in [1.09,1.37]:part((-3.356,-1.45+.233*i,z),(.051,.064,.064),teal,'orb',tag='upholstery')
    for y in [-1.1,-.18]:
        part((-2.27,y,.815),(.022,.73,.021),ivory,tag='upholstery')
    for i in range(21):
        a=2*pi*i/21
        part((-.53+cos(a)*1.25,-.89+sin(a)*.96,.096),(.082,.046,.01),ivory,'orb',rot=(0,0,a),tag='inlay')
    ring(-.53,-.89,.097,1.163,.858,gold,76,'inlay')
# Brass cafe glazing, porcelain counterware and wooden edge trim.
if cafe:
    for x in [-4.08,4.08]:
        part((x,2.65,2.53),(.105,.155,2.87),dark)
    for z in [1.14,3.94]:
        part((0,2.65,z),(8.2,.155,.105),wood)
    for z in [1.13,.14]:
        part((-.31,.984,z),(3.27,.045,.038),gold)
    part((1.79,2.41,2.04),(1.1,.54,.08),wood)
    for x in [1.57,1.96]:
        for j in range(3):
            part((x,2.32,2.15+j*.142),(.197,.197,.14),ivory,'tube')
            part((x,2.32,2.21+j*.142),(.206,.206,.023),gold,'tube')
    for x,y in [(-2.58,-.73),(.41,-2.05)]:
        for dx in [-.29,.29]:
            for j in range(3):
                part((x+dx,y-.043+j*.043,1.451),(.065+.02*j,.027,.006),ivory,'orb')
        for z,radius in [(.147,.29),(1.062,.64)]:
            ring(x,y,z,radius,radius,gold,36)
# Flat background hidden behind glazing only. Same view used by Three.
for item in s.objects:
    if item.get('section')=='sky':item.hide_render=True
width=8.2 if cafe else 5.32
b.ops.mesh.primitive_plane_add(size=1,location=(0,2.716,2.536),rotation=(pi/2,0,0))
pane=b.context.object;pane.scale=(width,2.748,1);pane.name='Shonan / window view'
panorama=b.data.materials.new('Shonan');panorama.use_nodes=True
tree=panorama.node_tree
image=tree.nodes.new('ShaderNodeTexImage')
image.image=b.data.images.load(str(Path(__file__).parents[2]/'src/renderer/studio/bay.png'));image.image.pack()
emit=tree.nodes.new('ShaderNodeEmission')
tree.links.new(image.outputs[0],emit.inputs[0]);tree.links.new(emit.outputs[0],tree.nodes.get('Material Output').inputs[0])
pane.data.materials.append(panorama)
for col,mat in M.items():
    if col not in [oak,wood,dark,teal,'bd8251','cc905a','c08754','d69f6b',ivory]:continue
    nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
    tex=nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=17;tex.inputs['Detail'].default_value=4
    coord=nodes.new('ShaderNodeTexCoord');scale=nodes.new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
    scale.inputs[1].default_value=(.38,5,2) if col not in [ivory,teal] else (3,3,3)
    link(coord.outputs['Generated'],scale.inputs[0]);link(scale.outputs[0],tex.inputs[0])
    mix=nodes.new('ShaderNodeMixRGB');mix.inputs[1].default_value=rgb(col)
    mix.inputs[2].default_value=[x*.58 for x in rgb(col)[:3]]+[1]
    link(tex.outputs[0],mix.inputs[0]);link(mix.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.015
    link(tex.outputs[0],bump.inputs['Height']);link(bump.outputs[0],nodes.get('Principled BSDF').inputs['Normal'])
