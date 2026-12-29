"""Objetos do pacote Palavra de Ordem, com as mesmas peças e a mesma luz de `obj.py`.

Uso: python luta.py <pasta de saída> <lado em px> <amostras> <ids...>   ex.: python luta.py /tmp/luta 760 48 punho megafone
"""
import math,os,random,sys,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import obj
from obj import *
RUBRO='#b3201a'
def caps(a,b,r1,r2,m):
    """Segmento arredondado entre dois pontos."""
    n=14;P=[tuple(a[i]+(b[i]-a[i])*t/(n-1) for i in range(3)) for t in range(n)];tube(P,1,m,taper=[r1+(r2-r1)*t/(n-1) for t in range(n)]);sph(*a,r1,m);sph(*b,r2,m)
def punho(tom='#b98363',luz='#c99a80',pulso=None):
    s=mat(tom,.5,sub=.1,bump=.12,bscale=26);u=mat(luz,.4,coat=.2);p=mat(pulso or RUBRO,.8,bump=.4,bscale=60)
    box(0,.12,.1,1.3,.72,1.25,s,.3);sph(0,.1,-.5,.56,s,(1.02,.78,.8));tube([(0,.1,-.5),(0,.1,-1.2),(.02,.12,-2.1),(.03,.14,-3.0)],1,s,taper=[.5,.43,.52,.6])
    for i,(x,h) in enumerate(((-.51,.66),(-.17,.76),(.17,.74),(.5,.62))):
        caps((x,.2,h),(x,-.32,h-.02),.185,.19,s);caps((x,-.32,h-.02),(x,-.42,h-.5),.19,.18,s);caps((x,-.42,h-.5),(x,-.2,h-.62),.17,.15,s)
    caps((-.62,-.1,-.42),(-.42,-.52,-.12),.25,.22,s);caps((-.42,-.52,-.12),(.16,-.6,.12),.21,.17,s);sph(.2,-.72,.15,.13,u,(1.1,.45,.8))
    tor(.02,.12,-1.42,.5,.1,p,s=(1,.95,1.6));cyl(.02,.12,-1.42,.5,.3,p,.05)
    return dict(rot=(4,-16),spin=(0,-7,0))
def megafone():
    r=mat(RUBRO,.35,coat=.5);c=CREAM(.35);b=BLK();k=new()
    lathe([(.3,-1.0),(.36,-.5),(.55,.2),(.9,.85),(1.32,1.3),(1.36,1.36),(1.3,1.38),(.86,.92),(.5,.25),(.3,-.45),(0,-.5)],r);tor(0,0,1.36,1.33,.06,c);lathe([(0,.1),(.2,.12),(.3,.5),(.34,.62),(0,.72)],c);cyl(0,0,-1.12,.36,.42,b,.06);cyl(0,0,-1.42,.24,.24,c,.05)
    g=group(since(k),(0,0,.2),(0,68,0))
    box(-.55,0,-.75,.26,.24,1.0,b,.08,(0,14,0));box(-.28,0,-.52,.1,.12,.4,c,.03,(0,14,0));tube([(-1.1,.25,.0),(-1.0,.35,-.9),(-.2,.38,-1.3),(.5,.3,-.7),(.6,.22,.1)],.04,b)
    return dict(rot=(10,-24),spin=(0,8,0))
def corrente():
    m=mat('#8f8f94',.34,1,bump=.25,bscale=16)
    def elo(x,z,rx,ab=0,q=0):
        k=new();P=[(.62*math.cos(R(a))*(1),0,.34*math.sin(R(a))) for a in range(0,360,12)];P=[(p[0]+(.22 if p[0]>0 else -.22),0,p[2]) for p in P]
        if ab:P=P[2:-2];tube(P,.17,m)
        else:tube(P,.17,m,True)
        return group(since(k),(x,0,z),(rx,q,0))
    elo(-2.1,-.42,20,0,-14);elo(-1.05,-.1,100,0,-16);elo(-.12,.22,18,1,-30);elo(1.15,.32,200,1,24);elo(2.1,-.05,98,0,18);elo(3.05,-.42,20,0,20)
    for x,z,q in((.42,1.0,30),(.7,.78,-20),(.5,-.5,60)):box(x,-.1,z,.2,.12,.1,m,.02,(20,q,10))
    return dict(rot=(16,-12),spin=(0,-10,0))
def marmita():
    s=SAT();k=new()
    poly([rrect(3.0,2.1,.4)],.42,s,.05);poly([rrect(3.2,2.3,.46)],.03,s,.03,(0,0,.44));poly([rrect(2.8,1.9,.36)],.02,mat('#6b6b70',.4,1),.01,(0,0,.455))
    random.seed(4);a=mat('#f4ecd9',.6,sub=.1)
    for _ in range(420):
        x,y=random.uniform(-1.3,-.1),random.uniform(-.82,.82);sph(x,y,.5+random.uniform(0,.16)*(1-abs(y)),.06,a,(1.9,.8,.8),(0,0,random.uniform(0,180)))
    f=mat('#3a1712',.35,coat=.6)
    for _ in range(120):x,y=random.uniform(.05,1.25),random.uniform(-.8,.05);sph(x,y,.52+random.uniform(0,.12),.1,f,(1.35,.85,.8),(0,0,random.uniform(0,180)))
    v=mat('#3f7a35',.5)
    for _ in range(26):_l=obj._leaf(v,(random.uniform(.2,1.15),random.uniform(.25,.75),.56),(random.uniform(-50,50),random.uniform(-40,40),random.uniform(0,360)),.42,.16)
    sph(.45,.45,.6,.22,mat('#c22a1d',.2,coat=.6));sph(.85,.55,.62,.2,mat('#c22a1d',.2,coat=.6))
    k2=new();box(0,0,0,.14,1.5,.05,s,.02);box(0,1.05,0,.4,.6,.05,s,.03)
    for i in(-1.5,-.5,.5,1.5):box(i*.1,1.6,0,.05,.6,.05,s,.02)
    group(since(k2),(2.2,-.3,-.35),(0,0,-6));return dict(rot=(48,-14),spin=(0,-4,0))
def rosa():
    r=mat('#a5171c',.6,sheen=.4,bump=.1,bscale=20);g=mat('#3c5c2c',.6,bump=.2)
    for L,(n,R0,h,tl) in enumerate(((3,.16,.72,6),(4,.3,.74,8),(5,.44,.72,15),(5,.58,.66,26),(5,.72,.56,40))):
        for i in range(n):
            a=2*math.pi*i/n+L*.7;vs=[];fs=[];N=10
            for u in range(N+1):
                for v in range(N+1):
                    s=(u/N-.5)*2;t=v/N;w=(.95 if L else 1.6)*(3.3/n)*math.sin(math.pi*(.12+t*.84))**.55;ang=s*w;rad=R0*(.35+t*.9)+t**3*R(tl)*.55-(s*s)*.05*t;z=h*t*1.35-.1-(t**4)*R(tl)*.35-(s*s)*.12*t
                    vs.append((rad*math.cos(a+ang),rad*math.sin(a+ang),z))
            for u in range(N):
                for v in range(N):q=u*(N+1)+v;fs.append((q,q+N+1,q+N+2,q+1))
            me=D.meshes.new('p');me.from_pydata(vs,[],fs);o=D.objects.new('p',me);bpy.context.collection.objects.link(o);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.035;x=o.modifiers.new('b','SUBSURF');x.levels=x.render_levels=1;fin(o,r)
    sph(0,0,-.12,.26,g,(1,1,.8));tube([(0,0,-.1),(.05,0,-1.0),(-.05,0,-2.0),(.1,0,-3.1)],.075,g)
    for z,q in((-.8,1),(-1.4,-1),(-2.1,1)):cyl(q*.12,0,z,.035,.16,g,.0,(0,q*70,0))
    obj._leaf(g,(.1,0,-1.5),(30,50,0),1.0,.34);obj._leaf(g,(-.08,0,-1.15),(30,-60,180),.9,.3);return dict(rot=(32,-12),spin=(0,-14,0))
def tocha():
    w=wood();m=mat(RUBRO,.5);f=mat('#f0a02a',.5,emit=.5);h=mat('#e0481e',.5,emit=.3)
    lathe([(0,-2.6),(.14,-2.6),(.2,-1.2),(.27,-.1),(0,-.1)],w);lathe([(.24,-.4),(.4,-.1),(.62,.28),(.56,.3),(.0,.1)],SAT());tor(0,0,-.32,.3,.06,m)
    for q,(x,y,H,r,c) in enumerate(((0,0,2.0,.46,h),(-.26,-.1,1.25,.3,h),(.28,-.08,1.45,.32,h),(0,-.3,1.15,.27,f),(.14,-.34,.8,.18,f))):
        pr=[(0,0)]+[(r*math.sin(math.pi*(t/12)**.62)**1.0,H*t/12) for t in range(1,12)]+[(0,H)];o=lathe(pr,c,(x,y,.15),(0,(q%3-1)*9,0));d=o.modifiers.new('d','SIMPLE_DEFORM');d.deform_method='BEND';d.angle=R((-1)**q*34);d.deform_axis='Y'
    return dict(rot=(8,-16),spin=(0,14,0))
def bandeira():
    w=wood();r=mat(RUBRO,.7,bump=.15,bscale=40,sheen=.3);cyl(-1.6,0,-.7,.07,4.6,w,.02);sph(-1.6,0,1.68,.13,GOLD())
    N,M=60,26;vs=[];fs=[]
    for i in range(N+1):
        for j in range(M+1):
            u,v=i/N,j/M;vs.append((-1.55+3.3*u,.62*math.sin(u*10+v*1.5)*(u**.5)+.16*math.sin(u*19+v*5)*u,1.5-1.95*v+.3*math.sin(u*6)*u-.12*u))
    for i in range(N):
        for j in range(M):a=i*(M+1)+j;fs.append((a,a+M+1,a+M+2,a+1))
    me=D.meshes.new('b');me.from_pydata(vs,[],fs);o=D.objects.new('b',me);bpy.context.collection.objects.link(o);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.03;fin(o,r);return dict(rot=(6,-18),spin=(0,8,0))
def trigo():
    m=mat('#d3a13e',.5,bump=.15);r=mat(RUBRO,.7)
    for q,(x,a) in enumerate(((-.5,-20),(-.22,-9),(0,2),(.24,11),(.52,22))):
        k=new();tube([(0,0,-2.3),(0,0,-1),(0,0,.4)],.045,m)
        for i in range(9):
            z=.1+i*.21;s=1-.05*i
            for d in(-1,1):sph(d*.14*s,(-.06 if i%2 else .06),z,.15*s,m,(.6,.6,1.25),(0,d*28,0));cyl(d*.34*s,0,z+.42,.011,.62,m,0,(0,d*24,0),8)
        sph(0,0,2.05,.12,m,(.7,.7,1.4));group(since(k),(x*.35,(q%2)*.16,0),(0,a,0))
    tor(0,.05,-.95,.3,.09,r,s=(1,.8,1.8));return dict(rot=(8,-10),spin=(0,0,0))
def onibus():
    r=mat(RUBRO,.3,coat=.6);c=CREAM(.35);v=mat('#20262b',.08,coat=1);b=BLK();s=SAT();y=mat('#f1d48a',.3,emit=.4)
    box(0,0,.35,4.4,1.5,1.9,r,.2);box(0,0,1.0,4.42,1.52,.12,c,.03);box(0,0,-.2,4.42,1.52,.16,c,.03);box(0,0,1.34,4.0,1.2,.14,c,.06)
    for i in range(5):box(-1.32+i*.72,-.75,.5,.6,.05,.66,v,.05)
    box(1.86,-.75,.1,.5,.05,1.4,v,.04);box(1.86,-.78,.1,.03,.05,1.4,s,.005);box(-2.2,0,.55,.06,1.28,.8,v,.06);box(-2.22,0,1.12,.06,1.0,.2,y,.03)
    for q in(-1,1):sph(-2.2,q*.52,-.25,.13,y,(.4,1,1))
    box(-2.24,0,-.48,.12,1.5,.16,s,.04)
    for x in(-1.35,1.25):
        for q in(-1,1):cyl(x,q*.68,-.62,.4,.26,b,.06,(90,0,0));cyl(x,q*.8,-.62,.2,.06,s,.02,(90,0,0))
    return dict(rot=(16,-38))
for n,f in list(globals().items()):
    if callable(f) and getattr(f,'__module__','')==__name__:setattr(obj,n,f)
if __name__=='__main__':
    out,res,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
    for n in sys.argv[4:]:
        t=time.time()
        try:obj.render(n,out,res,spp);print('OK',n,round(time.time()-t,1),flush=True)
        except Exception:
            import traceback;print('ERR',n,traceback.format_exc()[-600:],flush=True)
