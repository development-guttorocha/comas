import sys,glob,os
from PIL import Image
src,dst,side=sys.argv[1],sys.argv[2],int(sys.argv[3])
import numpy as np
def clean(m):
    # tira o véu do chão e desmancha a sombra perto da borda, para a cena não ter moldura
    a=np.array(m).astype(float);A=a[...,3];h,w=A.shape
    A=np.clip((A-38)/(255-38),0,1)*255
    y,x=np.mgrid[0:h,0:w];d=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y))/(.13*w)
    solid=A>=235
    A=np.where(solid,A,A*(lambda t:t*t*(3-2*t))(np.clip(d,0,1)))
    a[...,3]=A;return Image.fromarray(a.round().astype('uint8'))
for f in sorted(glob.glob(src+'/*-*.png')+glob.glob(src+'/*_*.png')+[f'{src}/{n}.png' for n in ('lupa','tijolos','chaves','cadeiras') if os.path.exists(f'{src}/{n}.png')]):
    n=os.path.basename(f)[:-4].replace('_','-')
    if '-' not in n:n+='-1'
    m=Image.open(f).convert('RGBA');m=clean(m);b=m.getchannel('A').point(lambda v:255 if v>14 else 0).getbbox();m=m.crop(b)
    m.thumbnail((side,side),Image.LANCZOS);m.save(f'{dst}/{n}.webp',quality=86,method=5)
print(len(os.listdir(dst)))
