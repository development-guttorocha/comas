"""Alfabeto em miçangas 3D (public/studio-resources/letras).

Uso: python letras.py <pasta de saída> <fonte .ttf> <lado em px> <amostras> <ids... ou todas>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cenas
from cenas import *

IDS = {**{c.lower(): c for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'}, 'a-agudo': 'Á', 'a-til': 'Ã', 'a-circunflexo': 'Â', 'e-agudo': 'É', 'e-circunflexo': 'Ê', 'i-agudo': 'Í', 'o-agudo': 'Ó', 'o-til': 'Õ', 'o-circunflexo': 'Ô', 'u-agudo': 'Ú', 'c-cedilha': 'Ç', 'exclamacao': '!', 'interrogacao': '?', 'e-comercial': '&', 'diferente': '≠', 'igual': '=', 'mais': '+', 'coracao': '♥'}
FONTE = None

def micanga(ch):
    """Miçanga branca achatada, de borda redonda, com a letra preta gravada por cima."""
    lathe([(0, .02), (1.1, .02), (1.36, .1), (1.5, .28), (1.53, .5), (1.47, .74), (1.32, .92), (1.12, 1.0), (.95, 1.01), (0, 1.0)], mat('#f8f6f1', .2, coat=.8, sub=.12))
    if ch == '♥':
        P = [(.062*16*math.sin(a)*abs(math.sin(a)), .062*(13*math.cos(a) - 5*math.cos(2*a) - 2*math.cos(3*a) - math.cos(4*a)) + .1) for a in [i*2*math.pi/90 for i in range(90)]]
        poly([P], .012, mat('#d8322b', .3, coat=.5), .012, (0, 0, 1.015)); return
    c = D.curves.new('t', 'FONT'); c.body = ch; c.font = FONTE; c.size = 2.0; c.align_x = 'CENTER'; c.extrude = .012; c.bevel_depth = .012; c.bevel_resolution = 3
    o = link(D.objects.new('t', c)); c.materials.append(mat('#17161b', .3, coat=.5)); bpy.context.view_layer.update()
    xs = [v[0] for v in o.bound_box]; ys = [v[1] for v in o.bound_box]; s = min(1.5, 2.05/(max(ys)-min(ys)), 1.95/(max(xs)-min(xs)))
    o.scale = (s, s, 1); o.location = (-s*(max(xs)+min(xs))/2, -s*(max(ys)+min(ys))/2, 1.015)

def faz(ch):
    def cena():
        global FONTE
        FONTE = D.fonts.load(TTF); micanga(ch); return ((0, -1.6, 10), (0, 0, 0))
    return cena

if __name__ == '__main__':
    out, TTF = sys.argv[1:3]; side, spp = int(sys.argv[3]), int(sys.argv[4])
    for k, ch in IDS.items():
        if sys.argv[5] != 'todas' and k not in sys.argv[5:]: continue
        setattr(cenas, f'letra_{k}', faz(ch)); go(f'letra_{k}', out, side, spp); print('OK', k, flush=True)
