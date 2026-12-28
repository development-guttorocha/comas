"""Objetos 3D do pacote Ensaio, modelados por código e renderizados no Blender (pip install bpy).

Uso: python obj.py <pasta de saída> <lado em px> <amostras> <ids...>   ex.: python obj.py /tmp/objetos 760 64 camera cafe
"""
import os;TH=int(os.environ.get('TH','2'))
import bpy,math,sys,random,time
from mathutils import Vector,Euler
D=bpy.data
R=math.radians
def srgb(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)];return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def mat(col='#888888',rough=.4,metal=0,trans=0,ior=1.45,coat=0,sub=0,bump=0,bscale=60,noise=0,emit=0,sheen=0,alpha=1):
    m=D.materials.new('m');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n.get('Principled BSDF')
    b.inputs['Base Color'].default_value=srgb(col);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans;b.inputs['IOR'].default_value=ior;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.06
    b.inputs['Subsurface Weight'].default_value=sub;b.inputs['Subsurface Scale'].default_value=.05;b.inputs['Sheen Weight'].default_value=sheen
    if emit:b.inputs['Emission Color'].default_value=srgb(col);b.inputs['Emission Strength'].default_value=emit
    if bump or noise:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=bscale;t.inputs['Detail'].default_value=6
        co=n.new('ShaderNodeTexCoord');l.new(co.outputs['Object'],t.inputs['Vector'])
        if bump:
            bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.02;l.new(t.outputs['Fac'],bp.inputs['Height']);l.new(bp.outputs['Normal'],b.inputs['Normal'])
        if noise:
            r=n.new('ShaderNodeValToRGB');c=srgb(col);r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.7
            r.color_ramp.elements[0].color=[x*(1-noise) for x in c[:3]]+[1];r.color_ramp.elements[1].color=[min(1,x*(1+noise)) for x in c[:3]]+[1];l.new(t.outputs['Fac'],r.inputs['Fac']);l.new(r.outputs['Color'],b.inputs['Base Color'])
    return m
def wood(c1='#b98b5a',c2='#8a5a30'):
    m=mat(c1,.45);n=m.node_tree.nodes;l=m.node_tree.links;b=n.get('Principled BSDF');w=n.new('ShaderNodeTexWave');w.inputs['Scale'].default_value=2.2;w.inputs['Distortion'].default_value=7;w.inputs['Detail'].default_value=4
    r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=srgb(c1);r.color_ramp.elements[1].color=srgb(c2);co=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.35,3,3);l.new(co.outputs['Object'],mp.inputs['Vector']);l.new(mp.outputs['Vector'],w.inputs['Vector']);l.new(w.outputs['Fac'],r.inputs['Fac']);l.new(r.outputs['Color'],b.inputs['Base Color']);return m
def fin(o,m,bev=0,sm=True,seg=4):
    if m:o.data.materials.clear();o.data.materials.append(m)
    if bev:
        x=o.modifiers.new('b','BEVEL');x.width=bev;x.segments=seg;x.limit_method='ANGLE'
    if sm and o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
        if bev:
            w=o.modifiers.new('w','WEIGHTED_NORMAL');w.keep_sharp=True
    return o
def box(x,y,z,sx,sy,sz,m,bev=.03,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=[R(a) for a in rot]);o=bpy.context.object;o.scale=(sx,sy,sz);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return fin(o,m,bev)
def cyl(x,y,z,r,h,m,bev=.01,rot=(0,0,0),v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),rotation=[R(a) for a in rot],vertices=v);return fin(bpy.context.object,m,bev)
def sph(x,y,z,r,m,s=(1,1,1),rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z),segments=64,ring_count=32,rotation=[R(a) for a in rot]);o=bpy.context.object;o.scale=s;return fin(o,m)
def tor(x,y,z,R1,r,m,rot=(0,0,0),s=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R1,minor_radius=r,location=(x,y,z),rotation=[R(a) for a in rot],major_segments=96,minor_segments=24);o=bpy.context.object;o.scale=s;return fin(o,m)
def lathe(pr,m,loc=(0,0,0),rot=(0,0,0),n=96,sub=0):
    vs=[];fs=[];k=len(pr)
    for i in range(n):
        a=2*math.pi*i/n
        for r,z in pr:vs.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        for j in range(k-1):
            a=i*k+j;b=((i+1)%n)*k+j;fs.append((a,b,b+1,a+1))
    me=D.meshes.new('l');me.from_pydata(vs,[],fs);me.validate();o=D.objects.new('l',me);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=[R(a) for a in rot]
    w=o.modifiers.new('w','WELD');w.merge_threshold=.0005
    if sub:
        s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=sub
    fin(o,m);
    if not sub:
        e=o.modifiers.new('e','EDGE_SPLIT');e.split_angle=R(40)
    return o
def tube(pts,r,m,cyc=False,taper=None,loc=(0,0,0),rot=(0,0,0)):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=8;c.resolution_u=24;c.use_fill_caps=True;s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):s.points[i].co=(*p,1);s.points[i].radius=taper[i] if taper else 1
    s.use_endpoint_u=not cyc;s.use_cyclic_u=cyc;s.order_u=4;o=D.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=[R(a) for a in rot];c.materials.append(m);return o
def poly(loops,d,m,bev=.01,loc=(0,0,0),rot=(0,0,0),smooth=False):
    c=D.curves.new('p','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=d;c.bevel_depth=bev;c.bevel_resolution=4;c.resolution_u=20
    for L in loops:
        s=c.splines.new('NURBS' if smooth else 'POLY');s.points.add(len(L)-1)
        for i,p in enumerate(L):s.points[i].co=(p[0],p[1],0,1)
        s.use_cyclic_u=True
        if smooth:s.order_u=4
    o=D.objects.new('p',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=[R(a) for a in rot];c.materials.append(m);return o
def rrect(w,h,r,n=8):
    P=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1):a=R(a0+90*i/n);P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return P
def group(objs,loc=(0,0,0),rot=(0,0,0),s=1):
    e=D.objects.new('g',None);bpy.context.collection.objects.link(e)
    for o in objs:o.parent=e
    e.location=loc;e.rotation_euler=[R(a) for a in rot];e.scale=(s,s,s);return e
def new():return set(D.objects)
def since(k):return [o for o in D.objects if o not in k and o.parent is None]
CR=lambda:mat('#dcdcde',.12,1)
SAT=lambda:mat('#c9c9cc',.32,1)
GOLD=lambda:mat('#c99a4b',.2,1)
BLK=lambda:mat('#111112',.35,coat=.4)
CREAM=lambda r=.35:mat('#efe6d6',r,coat=.3)
LEA=lambda c='#1a1716':mat(c,.5,bump=.35,bscale=38,coat=.15)
PAP=lambda c='#f3ecdf':mat(c,.85,bump=.05,bscale=90)
RED='#7d1420'
def pencil(L=2.6,m=None):
    k=new();m=m or mat('#17181a',.35,coat=.5);cyl(0,0,0,.085,L,m,.012,v=6);w=mat('#d9b48a',.7);lathe([(.0,L/2+.34),(.02,L/2+.3),(.084,L/2),(0,L/2)],w);lathe([(0,L/2+.36),(.024,L/2+.28)],mat('#222222',.5));cyl(0,0,-L/2-.08,.088,.18,GOLD());cyl(0,0,-L/2-.24,.082,.16,mat('#b98079',.8),.03);return since(k)
# --------------------------------------------------------------- objetos
def camera():
    L=LEA();c=SAT();b=BLK()
    box(0,0,.0,3.1,.75,1.25,L,.14);box(0,0,.78,3.12,.77,.36,c,.12);box(0,0,-.7,3.12,.77,.18,c,.07);box(0,-.02,1.08,.95,.62,.42,c,.12)
    for r,y,h,m in((.62,-.5,.3,c),(.56,-.72,.3,b),(.6,-.92,.18,b),(.54,-1.08,.2,c),(.5,-1.12,.2,b)):cyl(0,y,.02,r,h,m,.025,(90,0,0))
    sph(0,-1.02,.02,.4,mat('#1b1530',.03,0,coat=1),(1,.45,1));tor(0,-1.22,.02,.44,.03,b,(90,0,0))
    cyl(-1.15,0,1.05,.25,.22,c,.02);cyl(1.1,0,1.05,.29,.2,c,.02);cyl(.72,0,1.02,.11,.2,c,.02);box(0,-.34,1.1,.5,.03,.22,mat('#0b0b12',.05,coat=1),.02);box(-1.05,-.39,.72,.36,.03,.17,mat('#0b0b12',.05,coat=1),.01);cyl(1.2,-.4,.7,.07,.04,mat(RED,.3),.01,(90,0,0))
    return dict(rot=(14,-28),spin=(0,-7,0))
def celular():
    poly([rrect(1.5,3.1,.24)],.07,SAT(),.03,rot=(90,0,0));poly([rrect(1.42,3.02,.21)],.004,mat('#0c0c0f',.06,coat=1),.002,(0,-.103,0),(90,0,0))
    m=mat('#e9dfd0',.5,emit=.35);poly([rrect(1.3,1.45,.12)],.002,mat('#8d2431',.35,emit=.25),.001,(0,-.112,.45),(90,0,0))
    for i,w in enumerate((1.0,1.2,.7)):poly([rrect(w,.1,.05)],.002,m,.001,(-(1.3-w)/2,-.112,-.52-i*.2),(90,0,0))
    poly([rrect(.42,.11,.055)],.002,mat('#000000',.1),.001,(0,-.113,1.36),(90,0,0))
    h=[(16*math.sin(t)**3/52,(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/52) for t in [i*math.pi/30 for i in range(60)]];poly([h],.002,m,.001,(0,-.12,.47),(90,0,0));poly([rrect(1.3,.26,.13)],.002,m,.001,(0,-.112,-1.22),(90,0,0))
    return dict(rot=(10,-26),spin=(0,-12,0))
def calculadora():
    k=new();box(0,0,0,2.1,2.9,.34,CREAM(.4),.12);box(0,.98,.17,1.76,.6,.06,mat('#26282a',.15,coat=1),.03);box(0,.98,.2,1.6,.44,.02,mat('#a9b39a',.35),.02)
    for i,ch in enumerate('1280'):pass
    seg=mat('#20241e',.5)
    for i in range(5):
        for a in(-.11,.11):box(.68-i*.2+ .02,.98+a*.5,.215,.022,.1,.008,seg,0);box(.68-i*.2-.1,.98+a*.5,.215,.022,.1,.008,seg,0) if i%2 else None
        box(.63-i*.2,1.085,.215,.1,.022,.008,seg,0);box(.63-i*.2,.875,.215,.1,.022,.008,seg,0)
    a=mat('#1d1d1f',.4,coat=.2);b=mat(RED,.4,coat=.3);d=mat('#cfc4b2',.45)
    for r in range(5):
        for c in range(4):
            if r==4 and c==3:continue
            box(-.66+c*.44,.4-r*.38 if not(r==3 and c==3) else .4-3.5*.38,.24,.34,.28 if not(r==3 and c==3) else .66,.2,b if c==3 else d if r==0 else a,.05)
    group(since(k),rot=(62,0,0));return dict(rot=(12,-24),spin=(0,-8,0))
def moedas():
    random.seed(3);g=mat('#c4923f',.24,1,bump=.12,bscale=14)
    for x,y,n in((-.75,0,9),(.72,.1,5),(.1,-1.0,3)):
        for i in range(n):
            dx,dy=random.uniform(-.05,.05),random.uniform(-.05,.05);cyl(x+dx,y+dy,i*.15,.66,.13,g,.025);tor(x+dx,y+dy,i*.15+.06,.58,.022,g)
    k=new();cyl(0,0,0,.66,.13,g,.025);tor(0,0,.065,.58,.022,g);sph(0,0,.02,.32,g,(1,1,.2));group(since(k),(1.45,-.75,.48),(68,0,38));return dict(rot=(24,-20))
def _book(x,y,z,w,d,h,c,rz):
    k=new();m=mat(c,.75,bump=.25,bscale=120);p=mat('#eadfc9',.9,bump=.5,bscale=6)
    box(0,0,h/2-.03,w,d,.06,m,.02);box(0,0,-h/2+.03,w,d,.06,m,.02);cyl(-w/2+.01,0,0,h/2,d,m,.02,(90,0,0));box(.02,0,0,w-.14,d-.12,h-.1,p,.01)
    for a in(-.3,.3):box(-w/2-h/2+.02,a*d,0,.03,.05,h*.7,GOLD(),.005)
    return group(since(k),(x,y,z),(0,0,rz))
def livro():
    _book(0,0,.2,2.3,3.1,.44,'#4a1219',84);_book(.05,.05,.62,2.1,2.9,.36,'#d8cbb3',95);_book(-.05,0,.97,1.95,2.7,.32,'#1f2a2b',80)
    k=new();[*pencil(2)];group(since(k),(0,-.1,1.24),(90,0,60));return dict(rot=(22,-14))
def fone():
    c=CREAM(.3);s=CR();p=mat('#2a2523',.6,bump=.2,bscale=30)
    A=[(1.18*math.cos(R(a)),0,1.32*math.sin(R(a))) for a in range(-8,190,9)];tube(A,.075,s);B=[(1.24*math.cos(R(a)),0,1.4*math.sin(R(a))) for a in range(28,154,9)];o=tube(B,.13,c);o.scale=(1,1.9,1)
    for q in(-1,1):
        k=new();cyl(0,0,0,.62,.3,c,.1,(0,90,0));cyl(q*.16,0,0,.46,.08,s,.03,(0,90,0));cyl(q*.2,0,0,.4,.06,c,.02,(0,90,0));tor(-q*.22,0,0,.42,.2,p,(0,90,0));group(since(k),(q*1.2,0,-.42),(0,q*8,q*10))
    return dict(rot=(10,-32),spin=(0,8,0))
def fala():
    s=CR();b=BLK();k=new()
    cyl(0,0,0,.62,1.0,b,.05);cyl(0,0,.95,.6,1.1,mat('#8b8b90',.35,1),.3);
    for i in range(9):tor(0,0,.5+i*.115,.61,.018,s)
    for a in range(0,360,20):box(.605*math.cos(R(a)),.605*math.sin(R(a)),.95,.03,.03,1.0,s,.01,(0,0,a))
    tor(0,0,.42,.64,.05,s);tor(0,0,-.42,.64,.04,s);sph(0,0,1.42,.59,s,(1,1,.35));cyl(0,-.6,0,.12,.08,mat(RED,.3),.02,(90,0,0));group(since(k),(0,0,.4),(0,14,0))
    tube([(-1.0,0,.4),(-1.0,0,-.3),(-.7,0,-.9),(0,0,-1.05),(.7,0,-.9),(1.0,0,-.3),(1.0,0,.4)],.07,s);cyl(-.85,0,.4,.13,.4,s,.03,(0,90,0));cyl(.85,0,.4,.13,.4,s,.03,(0,90,0));cyl(0,0,-1.35,.09,.6,s);lathe([(0,.16),(.2,.15),(.75,.06),(.85,0),(0,0)],b,(0,0,-1.75));return dict(rot=(10,-22))
def _gl(c,t=1,r=.03):return mat(c,r,0,t,1.45)
def serum():
    pr=[(0,0),(.7,0),(.78,.08),(.78,1.7),(.72,1.92),(.4,2.08),(.32,2.14),(.32,2.4),(.27,2.4),(.27,2.1),(.66,1.86),(.72,1.66),(.72,.12),(0,.1)]
    lathe(pr,_gl('#a4500f'));lathe([(0,.12),(.7,.12),(.7,1.25),(0,1.25)],mat('#8a3b08',.05,0,.8));lathe([(.787,.35),(.787,1.4)],mat('#f1e9da',.6));
    for z,w in((1.12,.5),(.98,.66),(.62,.34)):box(0,-.795,z,w,.012,.035 if z<1.1 else .07,mat('#2a1c14',.6),0)
    b=BLK();cyl(0,0,2.5,.4,.36,b,.03);
    for a in range(0,360,12):box(.4*math.cos(R(a)),.4*math.sin(R(a)),2.5,.03,.03,.3,b,.01,(0,0,a))
    lathe([(0,3.4),(.14,3.36),(.21,3.2),(.21,2.85),(.26,2.68),(0,2.68)],mat('#1b1b1d',.55),sub=1);cyl(0,0,1.3,.07,2.2,_gl('#ffffff'),0);return dict(rot=(8,-15),spin=(0,8,0))
def creme():
    g=mat('#e8dccb',.25,coat=.6);lathe([(0,0),(.98,0),(1.08,.1),(1.08,.8),(1.0,.92),(.88,.92),(.86,.6),(0,.6)],g);cr=mat('#fffaf0',.3,sub=.5,coat=.4)
    lathe([(0,.98),(.12,.93),(.3,.84),(.55,.86),(.78,.8),(.88,.74),(0,.7)],cr,sub=2);P=[];
    for i in range(60):t=i/59;a=t*4.2*math.pi;r=.68*(1-t);P.append((r*math.cos(a),r*math.sin(a),.84+.2*t))
    tube(P,.1,cr,taper=[1-.75*(i/59) for i in range(60)]);k=new();lathe([(0,.36),(1.02,.36),(1.12,.3),(1.12,0),(1.05,0),(1.05,.26),(0,.26)],GOLD());group(since(k),(1.25,.45,.62),(0,58,-20));return dict(rot=(26,-12))
def batom():
    g=GOLD();b=BLK();cyl(0,0,.55,.42,1.1,b,.04);cyl(0,0,1.3,.35,.5,g,.02);cyl(0,0,1.7,.29,.4,g,.02)
    o=cyl(0,0,2.25,.25,1.0,mat('#8f1220',.28,coat=.25),.05);D2=box(0,-.42,2.86,1,.9,.7,None,0,(38,0,0));D2.hide_render=True;x=o.modifiers.new('x','BOOLEAN');x.object=D2;x.operation='DIFFERENCE'
    while o.modifiers[0].name!='x':bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_move_up(modifier='x')
    k=new();lathe([(0,1.75),(.4,1.75),(.44,1.7),(.44,0),(.38,0),(.38,1.6),(0,1.6)],b);tor(0,0,.06,.43,.03,g);group(since(k),(.95,-.35,.42),(0,86,-24));return dict(rot=(12,-14),skip=[D2])
def coracao():
    P=[(1.32*math.copysign(abs(math.sin(t))**1.55,math.sin(t)),(13*math.cos(t)-4.6*math.cos(2*t)-1.6*math.cos(3*t)-.4*math.cos(4*t))/13) for t in [i*2*math.pi/72 for i in range(72)]]
    vs=[];n=14
    for j in range(n+1):
        a=j/n*math.pi/2
        for x,z in P:vs.append((x*math.cos(a)**.55 if j<n else 0,-.62*math.sin(a),(z-.1)*math.cos(a)**.55+.1 if j<n else .1))
    f=[(j*72+i,j*72+(i+1)%72,(j+1)*72+(i+1)%72,(j+1)*72+i) for j in range(n) for i in range(72)]
    for q in(1,-1):
        me=D.meshes.new('h');me.from_pydata([(x,y*q,z) for x,y,z in vs],[],[t if q>0 else t[::-1] for t in f]);o=D.objects.new('h',me);bpy.context.collection.objects.link(o);w=o.modifiers.new('w','WELD');w.merge_threshold=.002;s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=2;fin(o,mat('#8e1220',.08,0,coat=1))
    tor(0,0,.72,.13,.03,CR(),(0,90,0));A=[(.0+.55*math.sin(i*.5),.1,1.1+i*.07) for i in range(8)]
    return dict(rot=(6,-24),spin=(0,-10,0))
def _leaf(m,loc,rot,L=.7,W=.2):
    vs=[];f=[];n=12
    for i in range(n+1):
        t=i/n;w=W*math.sin(math.pi*t**.8)*(1-.15*t);b=.18*L*math.sin(t*2.2)
        vs+=[(-w,L*t,b+.05*w/W),(0,L*t,b-.02),(w,L*t,b+.05*w/W)]
        if i:a=3*i;f+=[(a-3,a-2,a+1,a),(a-2,a-1,a+2,a+1)]
    me=D.meshes.new('f');me.from_pydata(vs,[],f);o=D.objects.new('f',me);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=2;x=o.modifiers.new('t','SOLIDIFY');x.thickness=.012;return fin(o,m)
def vaso():
    random.seed(8);lathe([(0,0),(.5,0),(.62,.08),(.86,.6),(.84,1.05),(.5,1.5),(.3,1.75),(.32,2.0),(.42,2.12),(.36,2.12),(.26,1.98),(.24,1.75),(0,1.6)],mat('#e6dac6',.75,bump=.4,bscale=16),sub=1)
    ms=[mat('#55633f',.5,bump=.1),mat('#6f7a50',.5),mat('#3f4d33',.5)];br=mat('#5a452f',.8)
    for q in range(5):
        a=q*72+random.uniform(-15,15);d=Vector((math.cos(R(a)),math.sin(R(a)),0));sp=random.uniform(.55,1.15);H=random.uniform(1.5,2.3);P=[Vector((0,0,1.7))+d*(sp*t**1.6)+Vector((0,0,H*t)) for t in [i/8 for i in range(9)]];tube([tuple(p) for p in P],.022,br)
        for i in range(2,9):
            for s in(-1,1):
                v=(P[i]-P[i-1]).normalized();yaw=math.atan2(v.y,v.x)-math.pi/2+s*R(random.uniform(45,85));_leaf(random.choice(ms),P[i],Euler((R(random.uniform(15,60)),R(random.uniform(-25,25)),yaw)),random.uniform(.42,.62),random.uniform(.1,.15))
    return dict(rot=(8,-15))
def maca():
    m=mat('#8c1418',.28,coat=.6,noise=.18,bscale=3);lathe([(0,.62),(.1,.66),(.25,.82),(.5,.95),(.8,.86),(1.02,.5),(1.05,.05),(.92,-.45),(.66,-.82),(.4,-.95),(.2,-.92),(.06,-.8),(0,-.78)],m,sub=2);tube([(0,0,.6),(.02,0,.9),(.1,0,1.15),(.2,.02,1.35)],.035,mat('#3d2a1a',.8),taper=[.8,.8,1,1.6]);_leaf(mat('#50632f',.45),(.06,0,1.02),Euler((R(20),0,R(-70))),.75,.22);return dict(rot=(16,-20),spin=(0,-8,0))
def salada():
    random.seed(5);lathe([(0,0),(.5,0),(.55,.1),(1.0,.4),(1.38,.95),(1.42,1.02),(1.34,1.0),(.95,.5),(.4,.25),(0,.22)],mat('#e9dfce',.5,bump=.2,bscale=12),sub=1)
    sph(0,0,.55,.95,mat('#2c3a1f',.7),(1.1,1.1,.35))
    gr=[mat('#4c6b2a',.45),mat('#6d8a3a',.45),mat('#365022',.45)]
    for i in range(46):
        a=random.uniform(0,360);r=random.uniform(.1,1.05);_leaf(random.choice(gr),(r*math.cos(R(a)),r*math.sin(R(a)),.78+.25*(1-r)),Euler((R(random.uniform(10,55)),R(random.uniform(-30,30)),R(a-90+random.uniform(-50,50)))),random.uniform(.45,.65),random.uniform(.16,.26))
    t=mat('#a81c14',.12,coat=.8,sub=.15)
    for x,y,z in((-.5,-.55,1.12),(.15,-.75,1.1),(.6,-.2,1.17),(-.1,.1,1.25),(-.75,.15,1.12)):sph(x,y,z,.24,t)
    l=mat('#d9b42c',.35,coat=.4)
    k=new();cyl(0,0,0,.42,.12,l,.03);cyl(0,-0,.065,.36,.02,mat('#ecd77a',.2,sub=.3,coat=.6),0);[box(.17*math.cos(R(a)),.17*math.sin(R(a)),.078,.3,.012,.01,mat('#fbf3cf',.4),0,(0,0,a)) for a in range(0,360,45)];group(since(k),(.62,-.75,1.12),(48,0,28));return dict(rot=(32,-15))
def casa():
    w=mat('#f2ece1',.8);g=mat('#8fa0a0',.05,0,.6);wd=wood('#c89e6c','#a87843');box(0,0,-.08,3.4,2.6,.16,wd,.02)
    box(-.55,.2,.5,1.7,1.6,1.0,w,.01);box(.35,.05,1.35,2.2,1.5,.7,w,.01);box(-.7,.3,1.9,.9,.9,.4,w,.01)
    box(.35,-.72,1.35,1.8,.04,.45,g,0);
    for x in(-.25,.35,.95):box(x,-.75,1.35,.03,.04,.5,mat('#1c1c1c',.4),0)
    box(-.75,-.62,.45,.8,.04,.65,g,0);box(-.12,-.62,.36,.32,.05,.72,wd,.01)
    for x in(.85,1.35):cyl(x,-.55,.5,.035,1.0,mat('#222222',.4))
    for i in range(5):box(.2+i*.0,-1.15+i*.1,.03+i*.05,.6,.1,.06,w,.005)
    box(1.05,-.9,.02,1.0,.6,.05,mat('#7d9a9c',.05,coat=1),.01)
    gr=mat('#66704a',.9,bump=.8,bscale=12)
    for x,y,s in((-1.35,-.75,.3),(-1.4,.7,.36),(1.45,.6,.28)):tube([(x,y,0),(x,y,.4)],.025,wd);sph(x,y,.4+s*.6,s,gr)
    return dict(rot=(24,-32))
def esquadro():
    k=new();t=mat('#c98a3a',.08,0,.75);T=[(-1.5,-1.1),(1.7,-1.1),(-1.5,1.9)];I=[(-1.0,-.6),(.5,-.6),(-1.0,.72)];poly([T,I],.03,t,.012)
    dk=mat('#33210f',.6)
    for i in range(28):box(-1.35+i*.1,-1.03 if i%5 else -.99,.045,.012,.1 if i%5 else .18,.004,dk,0)
    k2=new();pencil(3.0);group(since(k2),(.75,.55,.16),(90,0,42));k3=new();cyl(0,0,.05,.1,.02,CR());group(since(k),rot=(68,0,0));return dict(rot=(8,-12),spin=(0,6,0))
def balanca():
    g=mat('#b98b40',.22,1);lathe([(0,.3),(.12,.28),(.2,.16),(.75,.12),(.9,.04),(.9,0),(0,0)],g);lathe([(.07,.2),(.09,.5),(.16,.6),(.08,.7),(.06,1.6),(.13,1.75),(.06,1.85),(.05,2.9),(.14,3.0),(.1,3.12),(0,3.25)],g);
    tube([(-1.5,0,2.75),(-.9,0,2.98),(-.3,0,2.86),(0,0,2.9),(.3,0,2.94),(.9,0,3.1),(1.5,0,2.97)],.05,g,taper=[.6,1,1,1.4,1,1,.6])
    for x,z in((-1.5,2.75),(1.5,2.97)):
        sph(x,0,z,.07,g);pz=z-1.5
        for a in(90,210,330):tube([(x,0,z),(x+.62*math.cos(R(a)),.62*math.sin(R(a)),pz)],.011,g)
        lathe([(0,-.2),(.3,-.17),(.55,-.06),(.64,.02),(.6,.02),(.5,-.05),(.28,-.14),(0,-.17)],g,(x,0,pz))
    return dict(rot=(10,-18))
def pasta():
    k=new();m=mat('#c09868',.85,bump=.15,bscale=50);p=PAP();poly([rrect(2.5,3.2,.08)],.012,m,.004,(0,0,0));poly([rrect(2.3,3.05,.03)],.006,p,.002,(.08,.06,.05),(0,0,-3));poly([rrect(2.3,3.05,.03)],.006,p,.002,(-.02,.02,.08),(0,0,2));i=mat('#4b443d',.8)
    k2=new();poly([rrect(.95,.11,.02)],.002,i,0,(-.45,1.1,0))
    for j in range(9):
        w=1.7-(.7 if j in(3,8) else 0);poly([rrect(w,.035,.01)],.001,i,0,(-.07-(1.7-w)/2,.75-j*.17,0))
    tube([(.15,-1.15,.01),(.3,-.95,.01),(.4,-1.25,.01),(.55,-1.0,.01),(.62,-1.2,.01),(.85,-1.05,.01)],.012,mat('#1d2f5a',.5));group(since(k2),(0,0,.095),(0,0,2))
    k3=new();b=mat('#141416',.18,coat=1);g=GOLD();lathe([(0,-1.4),(.1,-1.38),(.135,-1.2),(.15,0),(.0,0)],b);lathe([(0,0),(.15,0),(.14,.7),(.1,.85),(0,.86)],b);tor(0,0,.02,.15,.022,g);lathe([(.085,.86),(.07,1.05),(0,1.3)],g);group(since(k3),(1.0,-.6,.28),(90,0,-28))
    s=CR();tube([(-.85,1.75,.13),(-.85,1.05,.13),(-.7,.92,.13),(-.55,1.05,.13),(-.55,1.7,.13),(-.68,1.82,.13),(-.78,1.7,.13),(-.78,1.2,.13)],.022,s);group(since(k),rot=(64,0,0));return dict(rot=(10,-14),spin=(0,5,0))
def halter():
    b=mat('#19191b',.55,bump=.2,bscale=60);s=CR();cyl(0,0,0,.17,1.7,s,.02,(0,90,0));cyl(0,0,0,.185,1.1,mat('#a9a9ad',.4,1,bump=1,bscale=80),.02,(0,90,0))
    for q in(-1,1):cyl(q*1.15,0,0,.72,.75,b,.1,(0,90,0),6);cyl(q*1.54,0,0,.36,.04,s,.01,(0,90,0))
    return dict(rot=(20,-38),spin=(0,-10,0))
def garrafa():
    m=mat('#22302c',.45,bump=.05,bscale=150,coat=.2);lathe([(0,0),(.55,0),(.62,.07),(.62,2.0),(.58,2.2),(.42,2.42),(.4,2.5),(0,2.5)],m);s=SAT();cyl(0,0,2.56,.42,.12,s,.02);cyl(0,0,2.86,.44,.5,BLK(),.05);tube([(-.34,0,3.0),(-.36,0,3.4),(0,0,3.55),(.36,0,3.4),(.34,0,3.0)],.06,BLK());cyl(0,0,.05,.625,.1,s,.02);return dict(rot=(8,-15),spin=(0,10,0))
def cupcake():
    random.seed(2);ch=mat('#3a1c10',.22,coat=.5);ck=mat('#efe3cf',.55,bump=.12,bscale=10);lathe([(0,0),(1.45,0),(1.5,.05),(1.5,.1),(.3,.12),(0,.12)],mat('#ece4d6',.25,coat=.5),(0,0,-.12));cyl(0,0,.6,1.05,1.2,ck,.05);
    lathe([(0,1.27),(.95,1.27),(1.07,1.2),(1.09,1.08),(0,1.08)],ch,sub=1)
    for i in range(22):
        a=R(i*360/22);L=random.uniform(.15,.62);tube([(1.06*math.cos(a),1.06*math.sin(a),1.15),(1.085*math.cos(a),1.085*math.sin(a),1.1-L*.5),(1.08*math.cos(a),1.08*math.sin(a),1.1-L)],.085,ch,taper=[1.2,.85,1.05]);sph(1.08*math.cos(a),1.08*math.sin(a),1.1-L,.088,ch)
    r=mat('#6d0d16',.1,coat=1,sub=.1);st=mat('#4d5a2b',.6)
    for x,y,z in((0,0,1.5),(-.42,-.2,1.47),(.38,-.28,1.47),(.12,.42,1.47),(-.2,-.62,1.46)):sph(x,y,z,.24,r);tube([(x,y,z+.2),(x+.05,y,z+.5),(x+.2,y+.02,z+.78)],.018,st)
    return dict(rot=(20,-15))
def batedor():
    co=mat('#b5673f',.22,1,bump=.1,bscale=8);lathe([(0,0),(.5,0),(1.05,.35),(1.4,1.0),(1.45,1.15),(1.5,1.17),(1.48,1.21),(1.4,1.19),(1.33,1.0),(.98,.42),(.45,.1),(0,.08)],co,sub=1);lathe([(0,.72),(1.2,.72)],mat('#f4e9d2',.35,sub=.3,coat=.3))
    k=new();s=CR();cyl(0,0,1.6,.13,1.5,s,.05);tor(0,0,2.42,.1,.025,s,(90,0,0))
    for i in range(6):
        a=R(i*30);P=[(.09,1.0*0+.9),(.2,.6),(.45,.0),(.42,-.5),(0,-.8),(-.42,-.5),(-.45,.0),(-.2,.6),(-.09,.9)];tube([(r*math.cos(a),r*math.sin(a),z) for r,z in P],.018,s)
    group(since(k),(.25,.0,1.45),(-14,44,0));return dict(rot=(26,-12))
def cabide():
    w=wood('#a87748','#7d4f2a');s=GOLD();P=[(-1.8,0,-.55),(-1.5,0,-.35),(-.9,0,-.02),(-.35,0,.24),(0,0,.32),(.35,0,.24),(.9,0,-.02),(1.5,0,-.35),(1.8,0,-.55)];o=tube(P,.14,w,taper=[.9,1.15,1.1,1,1.1,1,1.1,1.15,.9]);o.scale=(1,.75,1)
    cyl(0,0,-.62,.06,2.9,w,.02,(0,90,0));tube([(0,0,.3),(0,0,.75),(.02,0,.95),(.3,0,1.1),(.34,0,1.42),(.05,0,1.62),(-.27,0,1.45),(-.3,0,1.25)],.035,s)
    si=mat('#7a1a2a',.32,sheen=.6)
    import mathutils
    N=60;M=26;vs=[];f=[]
    for j in range(M+1):
        t=j/M
        for i in range(N+1):
            u=i/N*2-1;x=u*(1.05+.12*t);y=-.1-.16*math.sin(min(1,t*3)*1.57)+.075*math.sin(u*21+math.sin(t*3))*min(1,t*1.6)+.03*math.sin(u*47)*t;z=-.56-2.0*t+.12*math.cos(u*2.5)*t;vs.append((x,y,z))
            if i and j:a=j*(N+1)+i;f.append((a-N-2,a-N-1,a,a-1))
    for sgn in(1,-1):
        me=D.meshes.new('s');me.from_pydata([(x,y if sgn>0 else -y*.8,z*(1 if sgn>0 else .86)-(0 if sgn>0 else .08)) for x,y,z in vs],[],f);o=D.objects.new('s',me);bpy.context.collection.objects.link(o);q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=2;x=o.modifiers.new('k','SOLIDIFY');x.thickness=.02;fin(o,si)
    o=cyl(0,0,-.6,.1,2.12,si,.03,(0,90,0));return dict(rot=(6,-20),spin=(0,4,0))
def bolsa():
    l=LEA('#5c1520');g=GOLD();P=[(-1.35,-1),(1.35,-1),(1.12,.75),(-1.12,.75)];o=poly([P],.38,l,.1,rot=(90,0,0));fl=poly([[(-1.16,.82),(1.16,.82),(1.24,-.02),(.9,-.2),(-.9,-.2),(-1.24,-.02)]],.03,l,.03,(0,-.52,0),(86,0,0));
    box(0,-.6,-.12,.5,.08,.34,g,.05);cyl(0,-.66,-.12,.09,.06,g,.02,(90,0,0));tube([(-.7,0,.8),(-.72,0,1.3),(-.45,0,1.85),(0,0,1.98),(.45,0,1.85),(.72,0,1.3),(.7,0,.8)],.075,l)
    for x in(-.7,.7):tor(x,-.02,.9,.12,.03,g,(90,0,0));box(x,-.0,.8,.24,.3,.14,l,.04)
    for x in(-1.2,1.2):cyl(x,-.1,-1.13,.07,.08,g)
    return dict(rot=(12,-26))
def patinha():
    l=LEA('#6b3a1e');g=GOLD();k=new();N=96;o=lathe([(1.2,-.22),(1.27,-.24),(1.31,-.2),(1.31,.2),(1.27,.24),(1.2,.22),(1.2,-.22)],l)
    st=mat('#e9d9b8',.8)
    for z in(-.16,.16):
        for a in range(0,360,6):sph(1.312*math.cos(R(a)),1.312*math.sin(R(a)),z,.022,st,(1,1,.6))
    for a in range(150,250,18):cyl(1.31*math.cos(R(a)),1.31*math.sin(R(a)),0,.05,.03,g,.005,(0,90,a))
    poly([rrect(.62,.66,.12),rrect(.42,.46,.07)],.03,g,.02,(1.36*math.cos(R(-35)),1.36*math.sin(R(-35)),0),(90,0,55));box(1.4*math.cos(R(-35)),1.4*math.sin(R(-35)),0,.4,.04,.05,g,.02,(0,0,55))
    tor(0,-1.36,-.32,.14,.028,g,(0,90,0));
    b=[];
    for cx,cz,a0,a1 in((.34,.17,-60,140),(-.34,.17,40,240),(-.34,-.17,120,320),(.34,-.17,-140,60)):
        for i in range(9):a=R(a0+(a1-a0)*i/8);b.append((cx+.2*math.cos(a),cz+.2*math.sin(a)))
    poly([b],.03,g,.02,(0,-1.4,-.68),(82,0,0));group(since(k),rot=(0,0,0));return dict(rot=(26,-6))
def osso():
    random.seed(4);s=SAT();lathe([(0,.1),(1.0,.1),(1.05,.25),(1.12,.85),(1.2,.9),(1.28,.84),(1.5,.05),(1.5,0),(1.42,0),(1.05,.05),(0,.05)],s,sub=1);tor(0,0,.02,1.46,.05,BLK())
    ms=[mat(c,.85,bump=.6,bscale=14) for c in('#8a5a30','#6f4322','#a06d3c')];sph(0,0,.45,1.0,ms[1],(1,1,.42))
    for i in range(110):
        r=1.0*math.sqrt(random.random());a=random.uniform(0,6.3);z=.62+.33*(1-r*r)+random.uniform(0,.06);cyl(r*.98*math.cos(a),r*.98*math.sin(a),z,.115,.1,random.choice(ms),.035,(random.uniform(-50,50),random.uniform(-50,50),0),24)
    return dict(rot=(28,-10))
def dente():
    s=CR();k=new();cyl(0,0,0,.42,.05,s,.02);cyl(0,-0,.03,.38,.01,mat('#ffffff',.01,1),0);group(since(k),(0,-.05,1.55),(62,0,0));tube([(0,.03,1.15),(0,.12,.8),(0,.12,.3),(0,.12,-1.8)],.05,s)
    for i in range(12):tor(0,.12,-.5-i*.1,.075,.02,s)
    k=new();b=CREAM(.3);tube([(0,0,-1.8),(0,0,-.8),(0,.02,.2),(0,0,1.0),(0,0,1.5)],.11,b,taper=[1,1.25,.9,.6,.85]);box(0,.0,1.3,.24,.12,.75,b,.05);w=mat('#ffffff',.7,bump=.8,bscale=40);c2=mat(RED,.6)
    for i in range(6):
        for j in(-1,0,1):cyl(j*.07,-.17,1.0+i*.12,.034,.24,c2 if i%3==1 else w,.01,(90,0,0),16)
    group(since(k),(.75,.1,0),(0,12,16));return dict(rot=(8,-16),spin=(0,8,0))
def cafe():
    c=mat('#f1e9dc',.25,coat=.6);lathe([(0,0),(.5,0),(.55,.05),(1.35,.2),(1.42,.26),(1.36,.27),(.6,.13),(0,.12)],c);lathe([(0,.14),(.42,.14),(.46,.2),(.75,.5),(.86,1.0),(.87,1.14),(.82,1.14),(.79,1.0),(.68,.55),(0,.3)],c,sub=1);cf=mat('#2a1409',.5);cf.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.05;lathe([(0,.98),(.785,.98)],cf);lathe([(.62,.985),(.74,.99),(.79,.985)],mat('#8a5428',.4))
    tube([(.78,0,.95),(1.1,0,1.02),(1.28,0,.78),(1.1,0,.5),(.72,0,.45)],.065,c);s=CR();k=new();tube([(-.75,0,0),(0,0,.03),(.5,0,.06)],.035,s);sph(.68,0,.05,.18,s,(1.4,1,.35));group(since(k),(-.1,-1.08,.3),(0,0,12));return dict(rot=(28,-22))
def lapis():
    k=new();m=LEA('#191a1c');box(0,0,.0,2.3,3.1,.34,PAP(),.02);box(0,0,.19,2.4,3.2,.05,m,.03);box(0,0,-.19,2.4,3.2,.05,m,.03);box(-1.19,0,0,.05,3.2,.4,m,.02);box(.85,0,.222,.09,3.22,.02,mat(RED,.7),.005);box(.4,-1.72,-.02,.09,.4,.01,mat(RED,.6),0)
    k2=new();pencil(2.7,mat('#c4923f',.35,coat=.5));group(since(k2),(-.15,-.1,.31),(90,0,28));group(since(k),rot=(58,0,0));return dict(rot=(10,-20),spin=(0,8,0))
def presente():
    b=mat('#1b1b1d',.6,bump=.04,bscale=120);r=mat('#c9b48e',.28,sheen=.4);box(0,0,.6,2.0,2.0,1.2,b,.03);box(0,0,1.28,2.12,2.12,.32,b,.03);box(0,0,.72,.3,2.15,1.46,r,.01);box(0,0,.72,2.15,.3,1.46,r,.01)
    def rib(P,w):
        c=tube(P,.0,r);c.data.extrude=w;c.data.bevel_depth=.012;return c
    for a in(35,215,125,305):
        k=new();o=rib([(0,0,0),(.3,0,.45),(.85,0,.62),(1.05,0,.3),(.75,0,.08),(.3,0,.05),(0,0,0)],.14);group([o],(0,0,1.46),(0,0,a),.85)
    o=rib([(0,0,.02),(.4,0,.14),(.8,0,.02),(1.05,0,-.2),(1.12,0,-.7)],.13);group([o],(0,0,1.46),(0,0,-62));sph(0,0,1.56,.17,r,(1,1,.8));return dict(rot=(22,-32))
def oculos():
    b=mat('#1a100c',.12,coat=1);g=mat('#1c1410',.03,0,.35)
    for q in(-1,1):
        O=[(.62*math.cos(R(a))*(1.05),.5*math.sin(R(a))*(1.12 if math.sin(R(a))>0 else 1)) for a in range(0,360,8)];I=[(x*.84,y*.82) for x,y in O];poly([O,I],.05,b,.03,(q*.78,0,0),(90,0,0),True);poly([I],.01,g,.004,(q*.78,.02,0),(90,0,0),True);tube([(q*1.36,.02,.18),(q*1.44,.4,.2),(q*1.42,1.4,.18),(q*1.36,2.1,-.02),(q*1.33,2.4,-.35)],.055,b);box(q*1.4,.03,.18,.08,.14,.16,GOLD(),.02)
    tube([(-.2,0,.12),(0,-.03,.22),(.2,0,.12)],.06,b);return dict(rot=(20,-28),spin=(0,-6,0))
def clipe():
    tube([(.3,0,-.9),(.3,0,.8),(.0,0,1.15),(-.3,0,.8),(-.3,0,-.7),(-.08,0,-.95),(.14,0,-.7),(.14,0,.55),(0,0,.75),(-.14,0,.55),(-.14,0,-.4)],.045,CR());return dict(rot=(4,-10),spin=(0,14,0))
def tacha():
    P=[((1 if i%2==0 else .46)*math.sin(R(i*36)),(1 if i%2==0 else .46)*math.cos(R(i*36))) for i in range(10)];vs=[(x,-.0,z) for x,z in P]+[(0,-.42,0)];f=[(i,10,(i+1)%10) for i in range(10)];me=D.meshes.new('t');me.from_pydata(vs,[],f);o=D.objects.new('t',me);bpy.context.collection.objects.link(o);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.05;fin(o,mat('#c9a868',.25,1,bump=.1,bscale=6),.05,False);return dict(rot=(8,-12),spin=(0,8,0))
def render(name,out,res,spp):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;info=globals()[name]();skip=info.get('skip',[])
    if 'spin' in info:
        g=group([o for o in D.objects if o.parent is None]);g.rotation_euler=[R(a) for a in info['spin']]
    s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=spp;c.use_denoising=True;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.max_bounces=10;c.transmission_bounces=8;c.caustics_refractive=False;s.render.film_transparent=True;c.film_transparent_glass=False
    s.view_settings.view_transform='AgX'
    try:s.view_settings.look='AgX - Medium High Contrast'
    except Exception:pass
    s.view_settings.exposure=.55
    w=D.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links;bg=n.get('Background') or n.new('ShaderNodeBackground');co=n.new('ShaderNodeTexCoord');se=n.new('ShaderNodeSeparateXYZ');ra=n.new('ShaderNodeValToRGB');ra.color_ramp.elements[0].color=(.09,.08,.075,1);ra.color_ramp.elements[1].color=(.85,.83,.8,1);ra.color_ramp.elements[0].position=.35;ra.color_ramp.elements[1].position=.95
    mp=n.new('ShaderNodeMath');mp.operation='MULTIPLY_ADD';mp.inputs[1].default_value=.5;mp.inputs[2].default_value=.5;l.new(co.outputs['Generated'],se.inputs[0]);l.new(se.outputs['Z'],mp.inputs[0]);l.new(mp.outputs[0],ra.inputs[0]);l.new(ra.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.7
    out_n=n.get('World Output') or n.new('ShaderNodeOutputWorld');l.new(bg.outputs[0],out_n.inputs[0])
    dg=bpy.context.evaluated_depsgraph_get();cs=[]
    for o in D.objects:
        if o.type in('MESH','CURVE') and o not in skip:
            e=o.evaluated_get(dg);cs+=[e.matrix_world@Vector(v) for v in e.bound_box]
    lo=Vector([min(c[i] for c in cs) for i in range(3)]);hi=Vector([max(c[i] for c in cs) for i in range(3)]);ce=(lo+hi)/2;S=(hi-lo).length
    el,az=info['rot'];cam=D.objects.new('cam',D.cameras.new('cam'));bpy.context.collection.objects.link(cam);cam.data.lens=95;s.camera=cam;d=Vector((math.sin(R(az))*math.cos(R(el)),-math.cos(R(az))*math.cos(R(el)),math.sin(R(el))));cam.location=ce+d*S*3.2;cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();s.render.resolution_x=s.render.resolution_y=res
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();pts=[]
    for o in D.objects:
        if o.type in('MESH','CURVE') and o not in skip:
            e=o.evaluated_get(dg);me=e.to_mesh();vv=me.vertices;st=max(1,len(vv)//600);pts+=[e.matrix_world@vv[i].co for i in range(0,len(vv),st)];e.to_mesh_clear()
    loc,_=cam.camera_fit_coords(dg,[x for p in pts for x in p]);cam.location=loc+d*S*.06
    def area(p,sz,e,col=(1,1,1)):
        L=D.lights.new('a','AREA');L.energy=e*S*S;L.size=sz*S;L.color=col;o=D.objects.new('a',L);bpy.context.collection.objects.link(o);o.location=ce+Vector(p)*S;o.rotation_euler=(ce-o.location).to_track_quat('-Z','Y').to_euler();o.visible_camera=False
    area((-1.1,-1.0,1.3),.8,26,(1,.96,.9));area((1.4,-.6,.5),.5,9,(.92,.96,1));area((.5,1.3,1.0),.6,16)
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath=f'{out}/{name}.png';s.render.threads_mode='FIXED';s.render.threads=TH;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    out,res,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
    for nme in sys.argv[4:]:
        t=time.time()
        try:render(nme,out,res,spp);print('OK',nme,round(time.time()-t,1),flush=True)
        except Exception as e:
            import traceback;print('ERR',nme,traceback.format_exc()[-500:],flush=True)
