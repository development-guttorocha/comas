"""Figurinhas 3D brilhantes, soltas do fundo: entram em qualquer post e aparecem em Objetos.

Uso: python emojis.py <pasta de saída> <largura em px> <amostras> <ids... | todas>
Depois: PASTA=figurinhas python -I pecas-webp.py <pasta de saída>
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *
import metaforas
P = lambda cor, r=.22: mat(cor, r, coat=.7, sub=.12)

def fofa(raio, alto, m, x=0, y=0, z=0, giro=0, gordo=2.0, n=180, k=26):
    """Forma cheia de ar: `raio(a)` é o contorno, em ângulo, e `alto` é a espessura."""
    vs = []; fs = []
    for lado in (-1, 1):
        for j in range(k + 1):
            t = math.sin(j / k * math.pi / 2); h = lado * alto * (1 - t ** gordo) ** .5
            for i in range(n):
                a = 2 * math.pi * i / n; r = raio(a) * t; vs.append((r * math.cos(a), h, r * math.sin(a)))
    for s in (0, 1):
        o = s * (k + 1) * n
        for j in range(k):
            for i in range(n):
                q = (o + j * n + i, o + j * n + (i + 1) % n, o + (j + 1) * n + (i + 1) % n, o + (j + 1) * n + i); fs.append(q if s else q[::-1])
    me = D.meshes.new('f'); me.from_pydata(vs, [], fs); me.validate(); o = link(D.objects.new('f', me)); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .002
    o.location = (x, y, z); o.rotation_euler = (0, R(giro), 0); return fin(o, m)
def pontas(n, fora, dentro, suave=1.0, fase=90):
    """Contorno de estrela: reto entre as pontas, com a ponta arredondada por `suave`."""
    def f(a):
        u = ((a - R(fase)) / (2 * math.pi) * n) % 1; u = min(u, 1 - u) * 2; u = math.sqrt(u * u + (.09 * suave) ** 2) - .09 * suave * (1 - u)
        b = math.pi / n; ax, ay = fora, 0; bx, by = dentro * math.cos(b), dentro * math.sin(b); t = u * b; d = math.cos(t) * (by - ay) - math.sin(t) * (bx - ax)
        return (ax * (by - ay) - ay * (bx - ax)) / d
    return f
def contorno(pts, cx=0, cz=0):
    """Raio por ângulo a partir de pontos em volta do centro, com curva suave."""
    q = sorted((math.atan2(z - cz, x - cx) % (2 * math.pi), math.hypot(x - cx, z - cz)) for x, z in pts); n = len(q)
    def f(a):
        a %= 2 * math.pi; i = next((i for i in range(n) if q[i][0] > a), n) - 1; g = lambda k: (q[k % n][0] + 2 * math.pi * (k // n), q[k % n][1])
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2); t = (a - p1[0]) / (p2[0] - p1[0]); m1 = (p2[1] - p0[1]) / 2; m2 = (p3[1] - p1[1]) / 2
        return (2 * t ** 3 - 3 * t ** 2 + 1) * p1[1] + (t ** 3 - 2 * t ** 2 + t) * m1 + (-2 * t ** 3 + 3 * t ** 2) * p2[1] + (t ** 3 - t ** 2) * m2
    return f

def olhos():
    b = P('#fbfaf6', .16); p = mat('#0c0b0c', .12, coat=1); w = mat('#ffffff', .2, emit=1.2)
    for x in (-1.08, 1.08):
        sph(x, 0, 0, 1, b, (1.0, .62, 1.34)); sph(x - .3, -.44, -.12, 1, p, (.5, .26, .72)); sph(x - .46, -.69, .22, .13, w, (1, .4, 1.2))
    return (4, 14)
def flor():
    m = P('#ff8fc0')
    for i in range(5): a = R(90 + 72 * i); sph(1.12 * math.cos(a), 0, 1.12 * math.sin(a), 1, m, (.98, .42, .86), (0, -(90 + 72 * i), 0))
    sph(0, -.22, 0, .62, P('#ffc93c'), (1, .62, 1)); return (6, 16)
def brilhos():
    m = P('#ffcf2e', .2); f = lambda s: (lambda a: s * (abs(math.cos(a)) ** .62 + abs(math.sin(a)) ** .62) ** (-1 / .62) * 1.0)
    fofa(f(2.0), .5, m, 0, 0, 0, 0, 1.5); fofa(f(1.05), .3, m, 1.75, .1, 1.45, 0, 1.5); fofa(f(.8), .25, m, 1.55, -.1, -1.35, 0, 1.5); return (5, 14)
def estrela(): fofa(pontas(5, 2, 1.12, 1.8), .72, P('#ffc91f'), gordo=1.7); return (8, 18)
def fogo():
    F = [(0, 2.55), (.45, 1.7), (1.0, 1.05), (1.35, .1), (1.3, -.8), (.75, -1.5), (0, -1.7), (-.75, -1.5), (-1.3, -.85), (-1.32, 0), (-1.05, .75), (-.62, .7), (-.35, 1.5)]
    fofa(contorno(F, 0, -.4), .72, P('#ff5a1f'), 0, 0, -.4); g = [(x * .56, z * .56 - .5) for x, z in F]; fofa(contorno(g, 0, -.75), .5, P('#ffc42e'), 0, -.42, -.75); return (5, 14)
def raio():
    B = [(.35, 2.2), (-1.25, -.2), (-.15, -.2), (-.55, -2.2), (1.3, .5), (.2, .5), (1.05, 2.2)]
    poly([B], .5, P('#ffd21f'), .16, (0, 0, 0), (90, 0, 0)); return (6, 22)
def cereja():
    r = P('#d3122c', .12); c = P('#4f7a2b', .4)
    for x, z, k in ((-1.0, -.75, 1), (.95, -1.05, .95)): lathe([(0, .74), (.18, .8), (.55, .82), (.88, .52), (1.0, 0), (.86, -.55), (.45, -.9), (0, -.98)], r, (x, 0, z), (0, 0, 0), 96, 2)
    tube([(-1.0, 0, -.05), (-.85, 0, .9), (-.2, 0, 1.75), (.35, 0, 2.2)], .055, c); tube([(.95, 0, -.4), (.95, 0, .6), (.7, 0, 1.5), (.35, 0, 2.2)], .055, c)
    fofa(contorno([(1.25, 0), (.5, .42), (-.4, .4), (-1.0, 0), (-.4, -.4), (.5, -.42)]), .1, P('#6ea53c', .35), 1.35, 0, 2.05, 18); return (8, 14)
def laco():
    m = P('#f3a6cf', .3); e = P('#c95c8d', .45)
    for s in (1, -1):
        L = [(2.5, 1.05), (2.72, .2), (2.45, -.7), (1.3, -.5), (.1, -.2), (.1, .3), (1.3, .72)]
        fofa(contorno([(x * s, z) for x, z in L], 1.5 * s, .1), .62, m, 1.5 * s, 0, .4)
        sph(1.55 * s, -.5, .42, 1, e, (.62, .16, .2), (0, -8 * s, 0))
        poly([[(-.3, 1.3), (.3, 1.3), (.62, -1.15), (.05, -.8), (-.55, -1.2)]], .1, m, .09, (.86 * s, .16, -1.0), (90, 0, 0)).rotation_euler = (R(90), R(-24 * s), 0)
    sph(0, -.3, .42, .52, m, (.9, .8, 1.1)); return (6, 16)
def sacola():
    m = mat('#f4a9cd', .5); d = mat('#e58fb9', .55); c = P('#fbfaf6', .5)
    box(0, 0, 0, 3.0, 1.35, 3.5, m, .05); box(0, 0, 1.72, 2.84, 1.2, .1, d, .02)
    for y in (-.52, .52): tube([(-.7, y, 1.5), (-.72, y, 2.3), (-.4, y, 2.95), (.4, y, 2.95), (.72, y, 2.3), (.7, y, 1.5)], .06, c)
    fofa(lambda a: .62 * (abs(math.cos(a)) ** .62 + abs(math.sin(a)) ** .62) ** (-1 / .62) * 1.6, .06, c, 0, -.7, -.05, 0, 1.6); return (14, 28)
def gelado():
    v = mat('#ffffff', .04, trans=1, ior=1.12); t = P('#fbfaf6', .3); q = mat('#8fae4f', .35, sub=.3); l = mat('#e9e6c6', .35, sub=.3)
    lathe([(0, -2), (.98, -2), (1.02, -1.95), (1.36, 1.75), (1.42, 1.82), (1.36, 1.84), (1.3, 1.75), (.96, -1.9), (0, -1.9)], v)
    lathe([(0, -1.86), (.93, -1.86), (1.06, -.55), (0, -.55)], l); lathe([(0, -.545), (1.06, -.545), (1.24, 1.3), (0, 1.3)], q)
    for x, y, z, a in ((-.5, -.5, 1.3, 20), (.45, -.6, 1.2, -25), (0, .5, 1.35, 40)): box(x, y, z, .62, .62, .62, mat('#f3f7ec', .08, trans=.6, ior=1.2), .1, (15, a, a))
    lathe([(1.46, 1.8), (1.46, 1.95), (1.3, 2.35), (.8, 2.66), (.3, 2.76), (.3, 2.72), (.78, 2.62), (1.26, 2.32), (1.42, 1.95)], mat('#ffffff', .05, trans=.92, ior=1.1))
    cyl(.28, 0, 1.6, .11, 4.6, P('#ff8fc0', .35), .02, (0, 9, 0)); box(0, -1.22, -.2, 1.05, .05, 1.0, t, .02, (-5, 0, 0)); return (10, 0)
def croissant():
    m = mat('#c9792d', .34, coat=.35, noise=.22, bscale=2.4, sub=.1); n = 9
    for i in range(n):
        u = i / (n - 1) * 2 - 1; a = R(90 + u * 104); r = .98 - .66 * abs(u) ** 1.5; x, z = 1.75 * math.cos(a), 1.5 * math.sin(a)
        sph(x, 0, z, 1, m, (r * .52 + .1, r * .82, r), (0, -(math.degrees(a)) , 0))
    return (24, 12)
def globo():
    # Cada espelhinho reflete um pedaço diferente da sala: por isso os tons sorteados.
    random.seed(4); T = [mat(c, .12, .55, coat=.6) for c in ('#ffffff', '#e9ebf2', '#c3c7d4', '#8d92a3', '#5c6070', '#f6d3e6', '#cfe0ff')]
    n = 22; g = 2.0
    for j in range(n):
        p0, p1 = math.pi * j / n, math.pi * (j + 1) / n; k = max(6, round(2 * n * math.sin((p0 + p1) / 2)))
        for i in range(k):
            a0, a1 = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k; f = .06; vs = []
            for p, a in ((p0, a0), (p0, a1), (p1, a1), (p1, a0)):
                p2 = p + (f if p == p0 else -f) * (p1 - p0); a2 = a + (f if a == a0 else -f) * (a1 - a0); vs.append((g * math.sin(p2) * math.cos(a2), g * math.sin(p2) * math.sin(a2), g * math.cos(p2)))
            me = D.meshes.new('e'); me.from_pydata(vs, [], [(0, 3, 2, 1)]); fin(link(D.objects.new('e', me)), random.choices(T, (5, 4, 4, 3, 2, 1, 1))[0], sm=False)
    sph(0, 0, 0, 1.965, mat('#3b3b40', .5)); cyl(0, 0, 2.05, .28, .24, SAT(), .04); tor(0, 0, 2.3, .16, .04, SAT(), (90, 0, 0)); return (6, 10)
def selo():
    fofa(lambda a: 1.85 + .17 * math.cos(12 * a), .62, P('#2f8bff'), gordo=3.2)
    w = P('#ffffff', .25); poly([[(-.98, .02), (-.7, .3), (-.24, -.16), (.74, .82), (1.02, .54), (-.24, -.72)]], .1, w, .09, (0, -.66, -.04), (90, 0, 0)); return (5, 16)
def sino():
    o = P('#ffc21a'); lathe([(0, 1.9), (.32, 1.84), (.86, 1.45), (1.12, .8), (1.2, 0), (1.38, -.7), (1.78, -1.2), (1.84, -1.42), (1.66, -1.5), (0, -1.5)], o, n=96, sub=1)
    sph(0, 0, -1.66, .46, P('#d98a0b')); tor(0, 0, 2.02, .24, .1, o, (90, 0, 0)); return (8, 0)

TODAS = ['olhos', 'flor', 'brilhos', 'estrela', 'fogo', 'raio', 'cereja', 'laco', 'sacola', 'gelado', 'croissant', 'globo', 'selo', 'sino']
if __name__ == '__main__':
    metaforas.SOLTAS = TODAS  # nenhuma tem sombra no chão
    for n in TODAS: setattr(metaforas, n, globals()[n])
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    for x in (TODAS if sys.argv[4] == 'todas' else sys.argv[4:]):
        t = time.time()
        try: metaforas.foto(x, out, w, spp); print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-500:], flush=True)
