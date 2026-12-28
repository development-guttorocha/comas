"""Texturas de luz do pacote Ensaio (janela e folhas). Rodar na raiz do repositório: python3 scripts/objetos-3d/luz.py"""
from PIL import Image,ImageDraw,ImageFilter
import math,random
W,H=720,1280
# janela: sombra fora dos vidros
def shear(poly,sx=-.34,sy=.10,ox=150,oy=-20): return [(x+sx*y+ox+ .0*x, y+sy*x+oy) for x,y in poly]
m=Image.new('L',(W,H),255);d=ImageDraw.Draw(m)
for c in range(3):
    for r in range(5):
        x=90+c*205;y=-60+r*250
        d.polygon(shear([(x,y),(x+178,y),(x+178,y+222),(x,y+222)],ox=230),fill=0)
m=m.filter(ImageFilter.GaussianBlur(15))
g=Image.linear_gradient('L').resize((W,H))
a=m.point(lambda v:int(v*.42))
Image.merge('RGBA',(Image.new('L',(W,H),20),Image.new('L',(W,H),12),Image.new('L',(W,H),14),a)).save('public/studio-resources/luz/janela.webp',quality=60)
random.seed(7)
m=Image.new('L',(W,H),0)
def leaf(d,x,y,ang,l,w):
    p=[]
    for i in range(21):
        t=i/20;p.append((t*l,-math.sin(math.pi*t**.8)*w))
    for i in range(20,-1,-1):
        t=i/20;p.append((t*l,math.sin(math.pi*t**.8)*w))
    c,s=math.cos(ang),math.sin(ang);d.polygon([(x+a*c-b*s,y+a*s+b*c) for a,b in p],fill=255)
for (x0,y0,ang,n,blur,op) in [(-60,120,.55,15,16,150),(780,-40,2.35,17,9,190),(790,900,3.6,14,20,140),(-80,1240,-.75,13,11,170)]:
    k=Image.new('L',(W,H),0);d=ImageDraw.Draw(k);x,y=x0,y0
    for i in range(n):
        nx=x+math.cos(ang)*46;ny=y+math.sin(ang)*46
        d.line([(x,y),(nx,ny)],fill=255,width=5);x,y=nx,ny;ang+=.035
        L=190*(1-i/n*.62)
        leaf(d,x,y,ang+.85,L,L*.13);leaf(d,x,y,ang-.85,L,L*.13)
    k=k.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:int(v*op/255))
    from PIL import ImageChops;m=ImageChops.lighter(m,k)
a=m.point(lambda v:int(v*.75))
Image.merge('RGBA',(Image.new('L',(W,H),20),Image.new('L',(W,H),12),Image.new('L',(W,H),14),a)).save('public/studio-resources/luz/folhas.webp',quality=60)
