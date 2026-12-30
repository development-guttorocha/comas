"""Vãos do pacote Meia Voz: a arquitetura vira moldura e o texto fica no vazio.

Uso: python vaos.py <pasta de saída> <largura em px> <amostras> <ids... | todos>
O vazio (céu do pátio, fundo da escada, passagem do arco) sai transparente: a cor da página aparece ali.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *

PEDRA = lambda c='#cdbfa8', r=.8: mat(c, r, bump=.09, bscale=9)
def lado(i, n, ap, itens):
    """Leva as peças montadas de frente (parede em y=0, olhando para -y) para o lado `i` do pátio."""
    a = 360 / n * i + 180 / n
    return group(itens, (math.cos(R(a)) * ap, math.sin(R(a)) * ap, 0), (0, 0, a - 90), 1)
def patio():
    """Pátio de oito lados visto do chão, com cornija, janela e balcão em cada andar."""
    n, ap = 8, 5.0; w = 2 * ap * math.tan(math.pi / n) + .02
    p, q, v, f = PEDRA(), PEDRA('#ded2bd', .75), mat('#2c3238', .12, coat=.6), mat('#1c1a18', .45, .6)
    for i in range(n):
        k = list(D.objects)
        box(0, .3, 4.9, w + .5, .6, 9.8, p, 0)
        for a in range(2):
            z = 1.2 + a * 4.3
            for x in ((-1.02, 1.02) if i % 2 else (0,)):
                ww = 1.05 if i % 2 else 1.55
                box(x, .0, z + 1.35, ww + .42, .22, 3.0, q, .03); box(x, -.09, z + 1.3, ww, .1, 2.5, v, 0)
                box(x, -.17, z + 1.3, .07, .08, 2.5, q, .01); box(x, -.17, z + 1.75, ww, .08, .07, q, .01)
                box(x, -.24, z + 2.98, ww + .7, .52, .16, q, .03); box(x, -.2, z + 2.8, ww + .5, .36, .14, q, .03)
                box(x, -.32, z + .0, ww + .5, .66, .12, q, .03)
                for j in range(9): cyl(x - ww / 2 - .12 + j * (ww + .24) / 8, -.58, z + .32, .018, .56, f, 0)
                box(x, -.58, z + .62, ww + .34, .05, .05, f, .01)
            box(0, -.16, z + 3.75, w + .3, .5, .2, q, .04); box(0, -.08, z + 3.55, w + .3, .3, .14, q, .03)
        box(0, -.5, 9.75, w + .7, 1.4, .3, q, .05); box(0, -.32, 9.5, w + .5, 1.0, .24, q, .04)
        for j in range(9): box(-w / 2 + .22 + j * (w - .44) / 8, -.42, 9.3, .16, .7, .22, q, .02)
        lado(i, n, ap, [o for o in D.objects if o not in k and o.parent is None])
    world((.93, .96, 1), 1.15); sun((38, 0, 62), 2.6, (1, .9, .76), .03); camera_((0, 0, .5), (0, .001, 10), 17)
def escada():
    """Escada em caracol vista de cima; o miolo é vazio."""
    p, q, c = PEDRA('#e4dccd', .7), PEDRA('#b9a88e', .7), mat('#5a3a24', .35, coat=.4); f = mat('#1f1c1a', .45, .5)
    n = 30; voltas = 2; H0 = -9.4
    top = []
    for i in range(n * voltas):
        a0, a1 = 360 / n * i, 360 / n * (i + 1) + .6; z = H0 + i * .165; ri, ro = 3.5, 5.6
        o = [(ri * math.cos(R(a0)), ri * math.sin(R(a0))), (ro * math.cos(R(a0)), ro * math.sin(R(a0))), (ro * math.cos(R(a1)), ro * math.sin(R(a1))), (ri * math.cos(R(a1)), ri * math.sin(R(a1)))]
        poly([o], .06, p if i % 2 else p, .012, (0, 0, z)); m = R((a0 + a1) / 2)
        cyl(3.57 * math.cos(m), 3.57 * math.sin(m), z + .5, .022, .95, f, 0); top.append((3.57 * math.cos(m), 3.57 * math.sin(m), z + 1.0))
    tube(top, .06, c)
    ex = [(5.6 * math.cos(R(a)), 5.6 * math.sin(R(a))) for a in range(0, 360, 6)]; fo = [(11 * math.cos(R(a)), 11 * math.sin(R(a))) for a in range(0, 360, 6)]
    poly([fo, ex], 9, q, 0, (0, 0, -8))
    world((1, .97, .92), .75); light((3, -4, 9), 3, 620, (1, .92, .8), (0, 0, -6)); light((0, 0, -14), 3, 260, (1, .95, .88), (0, 0, 0)); camera_((0, 0, 9.6), (0, .001, 0), 29)
def arco():
    """Passagem em arco numa parede grossa, com o sol entrando de lado."""
    p, q = PEDRA('#c9b096', .85), PEDRA('#d9c6ae', .85); r, h, W2 = 2.95, 5.4, 9
    def boca(r): return [(-r, 0), (-r, h)] + [(-r * math.cos(R(a)), h + r * math.sin(R(a))) for a in range(6, 180, 6)] + [(r, h), (r, 0)]
    def parede(r, y, t, m): 
        b = boca(r); o = [(-W2, 0), (-W2, 14), (W2, 14), (W2, 0)] + b[::-1]
        poly([o], t / 2 - .03, m, .03, (0, y, 0), (90, 0, 0))
    parede(r, 0, 1.6, p); parede(r + .34, -.9, .26, q)
    box(0, -5, -.1, 24, 14, .2, PEDRA('#bda58a', .7), 0)
    for i in range(-5, 6): box(i * 1.7, -5, .003, .03, 14, .012, mat('#8d7860', .9), 0)
    for y in (-10, -7.6, -5.4, -3.4, -1.8): box(0, y, .003, 24, .03, .012, mat('#8d7860', .9), 0)
    world((1, .97, .93), .55); sun((52, 0, -48), 3.4, (1, .88, .72), .02); camera_((0, -17.5, 4.6), (0, 0, 4.75), 40)

VAOS = ['patio', 'escada', 'arco']
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(out, exist_ok=True)
    for x in (VAOS if 'todos' in sys.argv[4:] else sys.argv[4:]):
        t = time.time()
        try:
            bpy.ops.wm.read_factory_settings(use_empty=True); s = base(w, round(w * 16 / 9), spp, True); globals()[x]()
            s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.render.filepath = f'{out}/{x}.png'; bpy.ops.render.render(write_still=True)
            print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-900:], flush=True)
