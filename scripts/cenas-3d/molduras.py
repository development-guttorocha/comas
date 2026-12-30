"""Peças do pacote Mesma Tecla: moldura oval dourada e folha amassada de página inteira.

Uso: python molduras.py <pasta de saída> <largura em px> <amostras> <ids... | todas>
A folha sai em cinza claro de propósito: a cor vem do tratamento "Duas cores" do editor.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *
import cenarios as C

A, B = 2.0, 2.65  # semieixos da abertura da moldura
def moldura_oval():
    g = mat('#e0ae4a', .2, 1, bump=.18, bscale=14); esc = mat('#6d4a12', .5, 1)
    def anel(k, r, y, m=g, n=160): tube([((A + k) * math.cos(2 * math.pi * i / n), y, (B + k) * math.sin(2 * math.pi * i / n)) for i in range(n + 1)], r, m)
    anel(.07, .08, -.2); anel(.3, .19, -.08, esc); anel(.52, .11, -.24); anel(.72, .09, -.1)
    for i in range(120): t = 2 * math.pi * i / 120; sph((A + .2) * math.cos(t), -.3, (B + .2) * math.sin(t), .045, g)
    def ponto(t, k): return Vector(((A + k) * math.cos(t), 0, (B + k) * math.sin(t)))
    def voluta(t, lado, s=1, k=.62, gira=0):
        """Rolo em C preso no anel: abre para fora e enrola na ponta."""
        p = ponto(t, k); nx = Vector((math.cos(t) / A, 0, math.sin(t) / B)).normalized(); tg = Vector((-nx.z, 0, nx.x)) * lado; P = []
        for i in range(46):
            u = i / 45; a = -1.1 + 6.6 * u + gira; r = .62 * s * (1 - u) ** .8 + .035
            c = p + nx * (.34 * s) + tg * (.1 * s); q = c + nx * (r * math.sin(a)) + tg * (r * math.cos(a)); P.append((q.x, -.2 - .22 * u, q.z))
        tube(P, .105 * s, g, taper=[.5 + min(1, i / 8) * .8 - .55 * i / 45 for i in range(46)]); q = P[-1]; sph(q[0], q[1] - .05, q[2], .13 * s, g)
    def folha(t, k, giro, s=1, y=-.26):
        p = ponto(t, k); a0 = math.degrees(math.atan2(math.sin(t) / B, math.cos(t) / A)) + giro
        for r, ln in ((0, .5), (30, .42), (-30, .42), (62, .29), (-62, .29)):
            a = R(a0 + r); sph(p.x + math.cos(a) * ln * .6 * s, y, p.z + math.sin(a) * ln * .6 * s, .1 * s, g, (ln * 6, .9, .95), (0, -(a0 + r), 0))
        sph(p.x, y - .1, p.z, .11 * s, g)
    n = 12
    for i in range(n):
        t = 2 * math.pi * (i + .5) / n
        s = .82
        voluta(t - .1, 1, s); voluta(t + .1, -1, s); folha(t, .62, 0, .95)
    for i in range(n): folha(2 * math.pi * i / n, .5, 180, .5, -.34)
    for t, s in ((math.pi / 2, 1), (-math.pi / 2, .85)):  # coroamento em cima e embaixo
        folha(t, 1.15, 0, 2.1 * s, -.42); folha(t, .95, 58, 1.35 * s, -.4); folha(t, .95, -58, 1.35 * s, -.4); p = ponto(t, 1.0); sph(p.x, -.62, p.z, .26 * s, g, (1, .8, 1.15))
        for l in (-1, 1): voluta(t + l * .2, l, 1.15 * s, .82, .3)
    for t in (0, math.pi): folha(t, .95, 0, 1.45, -.4); p = ponto(t, .85); sph(p.x, -.52, p.z, .18, g)
    # Faixas de luz e um cartão escuro para o metal ter o que refletir.
    light((-5, -7, 6), 3, 520); light((6, -6, -1), 1.6, 160, (1, .9, .75)); light((-6, -5, -5), 1.2, 110)
    k = box(3, -13, 5, 9, .1, 5, mat('#241707', 1), 0); k.visible_camera = False; k.visible_shadow = False; k.visible_diffuse = False
    return 'parede'

def folha_amassada():
    def f(x, y):
        z = 0
        for esc, amp, q in ((.3, .85, 1), (.62, .42, 5), (1.3, .15, 9)):
            d, _ = noise.voronoi(Vector((x * esc + .35 * N(x * .5, y * .5, q), y * esc + .35 * N(x * .5, y * .5, q + 3), q))); z += amp * (.8 - min(.8, d[1] - d[0]))
        return (x, y, z * .55 + .5 * N(x * .16, y * .16, 4))
    grid(11, 18, 440, 720, f, mat('#dcdad7', .9, bump=.12, bscale=60))
    world((.95, .97, 1), .75); sun((-1, .8, 1.5), 1.7, (1, .98, .95), .25); camera_((0, 0, 20), (0, 0, 0), ortho=16)

C.FUNDOS.append('folha_amassada')
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(out, exist_ok=True)
    for x in (['folha_amassada', 'moldura_oval'] if sys.argv[4] == 'todas' else sys.argv[4:]):
        t = time.time()
        try: setattr(C, x, globals()[x]); C.go(x, out, w, spp); print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-600:], flush=True)
