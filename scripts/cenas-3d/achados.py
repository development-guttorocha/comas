"""Peças do pacote Achados: móveis e aparelhos fora do lugar, feitos para ficar no meio do campo.

Uso: python achados.py <pasta de saída> <largura em px> <amostras> <ids... | todas>
A tela do computador e a da televisão ficam escuras e de frente: o texto é digitado por cima no editor.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *
import metaforas as M

def MADEIRA():
    m = wood('#a8703f', '#8a552b'); w = next(n for n in m.node_tree.nodes if n.type == 'TEX_WAVE')
    w.inputs['Scale'].default_value = .55; w.inputs['Distortion'].default_value = 5; w.inputs['Detail'].default_value = 3; w.inputs['Detail Scale'].default_value = 1.6; return m
def tecla(x, y, z, sx, sy, m): box(x, y, z, sx, sy, .1, m, .025)
def cadeira(at, rz, s=1):
    k = new(); w = MADEIRA(); v = mat('#b9402c', .75, sheen=.6, bump=.1, bscale=40)
    box(0, 0, 2.35, 2.3, 2.1, .16, w, .06); box(0, -.02, 2.52, 2.05, 1.85, .26, v, .12)
    for x in (-1, 1):
        tube([(x, -.9, 2.3), (x * 1.04, -.95, 1.2), (x * 1.08, -1.0, 0)], .1, w, taper=[1, .9, .65])
        tube([(x * 1.06, 1.2, 0), (x, .95, 1.4), (x, .95, 2.6), (x * .98, 1.15, 4.0), (x * .95, 1.35, 5.0)], .1, w, taper=[.65, .9, 1, .95, .8])
        tube([(x, -.9, 1.2), (x, .95, 1.2)], .055, w)
    for z, h in ((4.65, .62), (3.75, .34)): box(0, 1.16 + (z - 4) * .2, z, 2.0, .12, h, w, .05, (-11, 0, 0))
    G(k, at, (0, 0, rz), s)
def computador(z):
    b = mat('#d9cfb6', .5, bump=.05, bscale=80); e = mat('#c3b899', .55); v = mat('#0d1512', .07, coat=1); p = BLK()
    box(0, .35, z + .52, 4.3, 3.1, 1.0, b, .1)  # gabinete deitado
    box(1.05, -1.22, z + .68, 1.5, .05, .1, p, .01); box(1.05, -1.22, z + .4, 1.5, .05, .1, p, .01); box(-1.5, -1.22, z + .34, .5, .05, .16, e, .02); cyl(-.95, -1.22, z + .34, .05, .05, mat('#7be06a', .4, emit=3), 0, (90, 0, 0))
    for i in range(9): box(-1.7 + i * .16, -1.22, z + .72, .07, .04, .3, e, .01)
    lathe([(0, 0), (1.1, 0), (.9, .22), (0, .22)], e, (0, .45, z + 1.02))
    k = new(); P = rrect(3.9, 3.3, .22); I = rrect(3.1, 2.4, .22)
    poly([P, [(x, y + .16) for x, y in I]], .22, b, .07, (0, 0, 0), (90, 0, 0)); box(0, .95, .02, 3.7, 1.5, 3.05, b, .22); box(0, 1.9, 0, 2.8, 1.1, 2.3, b, .4)
    grid(3.25, 2.55, 60, 50, lambda x, y: (x, -.02 - .13 * (1 - (x / 1.62) ** 2) * (1 - (y / 1.27) ** 2), y + .16), v)
    box(-1.35, -.3, -1.36, .55, .04, .1, e, .01)
    for i in range(3): cyl(.85 + i * .3, -.32, -1.36, .075, .08, e, .02, (90, 0, 0))
    G(k, (0, .2, z + 2.98))
    k = new(); box(0, 0, .12, 3.9, 1.35, .2, b, .06)  # teclado
    for r in range(4):
        for i in range(14): tecla(-1.72 + i * .245 + r * .03, .42 - r * .25, .27, .2, .2, e if i in (0, 13) or r == 3 and i in (1, 12) else b)
    tecla(-.1, -.56, .27, 1.7, .18, b); g = G(k, (-.25, -2.15, z)); g.rotation_euler = (R(4), 0, 0)
    box(2.35, -2.1, z + .14, .62, .95, .26, b, .1); tube([(2.35, -1.6, z + .12), (2.5, -.9, z + .06), (2.9, -.2, z + .05), (2.6, .9, z + .06)], .03, e)
def escritorio():
    w = MADEIRA(); k = CINZA; box(0, -.5, 4.5, 9.4, 5.0, .28, w, .05)
    for x in (-4.3, 4.3):
        for y in (-2.7, 1.7): box(x, y, 2.2, .34, .34, 4.4, w, .04)
    box(0, 1.7, 3.95, 8.4, .1, .8, w, .02); box(3.0, -.5, 3.7, 2.4, 4.2, 1.35, w, .04)
    for z in (4.03, 3.38): box(3.0, -2.64, z, 2.2, .08, .56, w, .03); sph(3.0, -2.76, z, .1, GOLD())
    computador(4.64); lathe([(0, 0), (.32, 0), (.36, .1), (.38, .8), (.34, .82), (.32, .12), (0, .1)], mat('#c8432e', .25, coat=.8), (-3.1, -1.7, 4.64)); tor(-3.52, -1.7, 5.05, .2, .05, mat('#c8432e', .25, coat=.8), (90, 0, 0)); cyl(-3.1, -1.7, 5.3, .33, .02, mat('#3a2114', .2), 0)
    for i, (c, a) in enumerate((('#2f5d8a', 6), ('#e0b33c', -5), ('#7a2f3a', 9))): box(-3.15, .55, 4.78 + i * .27, 1.9, 1.35, .24, mat(c, .6), .03, (0, 0, a))
    cadeira((-1.4, -5.1, 0), 205, 1.12); return (7, 0)
def orelhao():
    c = mat('#f07a1c', .22, coat=1); i = mat('#f7efe0', .4); s = mat('#9a9da1', .3, .9); p = BLK()
    # Casca de ovo: anéis em volta do eixo da boca, para a beira sair lisa.
    f = Vector((0, 1, .42)).normalized(); u = f.cross(Vector((1, 0, 0))).normalized(); r_ = f.cross(u); n, q = 180, 90; vs = []
    for a in range(q + 1):
        t = R(122) * a / q
        for b in range(n): k = 2 * math.pi * b / n; d = f * math.cos(t) + (u * math.cos(k) + r_ * math.sin(k)) * math.sin(t); vs.append((d.x * 2.35, d.y * 2.1, d.z * (3.05 if d.z > 0 else 2.75)))
    fs = [(a * n + b, a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b) for a in range(q) for b in range(n)]
    me = D.meshes.new('o'); me.from_pydata(vs, [], fs); me.validate(); o = link(D.objects.new('o', me)); o.location = (0, 0, 8.2)
    w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .001
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.001); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.faces.ensure_lookup_table()
    if bm.faces[0].normal.dot(f) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); o.data.materials.append(c); o.data.materials.append(i); d = o.modifiers.new('s', 'SOLIDIFY'); d.thickness = .16; d.material_offset = 1; d.material_offset_rim = 0; d.offset = -1
    for x in o.data.polygons: x.use_smooth = True
    d2 = o.modifiers.new('b', 'BEVEL'); d2.width = .05; d2.segments = 3; d2.limit_method = 'ANGLE'
    cyl(0, 1.5, 3.9, .24, 7.8, s, .02); lathe([(0, 0), (.95, 0), (.95, .12), (.4, .22), (.3, .5), (0, .5)], s, (0, 1.5, 0))
    box(0, 1.35, 7.9, 1.75, .7, 2.5, mat('#23272b', .35, coat=.4), .12); box(0, .98, 8.75, 1.2, .06, .38, mat('#a9c7a0', .3), .02)
    for r in range(4):
        for k in range(3): box(.05 + k * .3 - .1, .97, 8.25 - r * .24, .2, .08, .16, s, .03)
    k = new(); tube([(0, 0, -.85), (0, -.28, -.55), (0, -.32, 0), (0, -.28, .55), (0, 0, .85)], .15, p, taper=[1.5, 1, .95, 1, 1.5]); G(k, (-.6, .82, 7.9))
    n = 260; tube([(-.6 + .06 * math.cos(j * .5) + .9 * j / n, .75 + .06 * math.sin(j * .5) - .25 * math.sin(math.pi * j / n), 7.0 - 1.3 * math.sin(math.pi * j / n)) for j in range(n)], .035, s)
    return (5, -24)
def televisao():
    w = MADEIRA(); e = mat('#cfc5ad', .5); v = mat('#10161a', .07, coat=1); s = mat('#b9bcc0', .22, 1)
    poly([rrect(6.6, 4.7, .5), [(x - .75, y) for x, y in rrect(4.3, 3.6, .55)]], .3, w, .07, (0, -1.35, 7.1), (90, 0, 0)); box(0, .25, 7.1, 6.3, 2.9, 4.4, w, .3)
    grid(4.5, 3.8, 60, 50, lambda x, y: (x - .75, -1.42 - .2 * (1 - (x / 2.25) ** 2) * (1 - (y / 1.9) ** 2), y + 7.1), v)
    poly([rrect(1.35, 3.7, .2)], .03, e, .03, (2.38, -1.7, 7.1), (90, 0, 0))
    for z in (8.25, 7.25): cyl(2.38, -1.85, z, .4, .26, s, .05, (90, 0, 0)); box(2.38, -2.0, z, .08, .06, .6, BLK(), .01, (0, 30 if z > 8 else -40, 0))
    for i in range(6): box(2.38, -1.75, 6.45 - i * .16, 1.0, .05, .06, BLK(), .01)
    lathe([(0, 0), (.75, 0), (.6, .25), (0, .3)], BLK(), (0, .2, 9.42))
    for a in (-1, 1): tube([(0, .2, 9.65), (a * 1.0, .1, 11.2), (a * 2.0, 0, 12.8)], .045, s, taper=[1.2, 1, .8]); sph(a * 2.0, 0, 12.8, .1, s)
    lathe([(0, 4.3), (2.0, 4.3), (2.1, 4.4), (2.1, 4.62), (2.0, 4.72), (0, 4.72)], w)
    for a in (45, 135, 225, 315): x, y = math.cos(R(a)), math.sin(R(a)); tube([(x * 1.4, y * 1.4, 4.4), (x * 1.75, y * 1.75, 2.2), (x * 2.1, y * 2.1, 0)], .16, w, taper=[1.1, 1, .7])
    tor(0, 0, 1.75, 1.78, .07, w); return (4, 0)
def estante():
    w = MADEIRA(); random.seed(8); C = ['#c8432e', '#e0b33c', '#2f5d8a', '#e9e2d0', '#3f6b4f', '#7a2f3a', '#d98a4e', '#23272b', '#8fa7b8']; M_ = {c: mat(c, .62) for c in C}; o = GOLD()
    for x in (-2.9, 2.9): box(x, 0, 5.4, .24, 1.9, 10.8, w, .04)
    box(0, .88, 5.4, 5.7, .1, 10.6, w, .01); Z = [.35, 2.85, 5.35, 7.85, 10.65]
    for z in Z: box(0, 0, z, 5.7, 1.9, .2, w, .03)
    for r, z in enumerate(Z[:-1]):
        x = -2.7; lim = 2.7 if r % 2 else 1.2
        while x < lim - .5:
            t = random.uniform(.26, .5); h = random.uniform(1.55, 2.1); c = random.choice(C); box(x + t / 2, -.12, z + .1 + h / 2, t - .02, 1.35, h, M_[c], .03)
            if random.random() < .6: box(x + t / 2, -.8, z + .1 + h * .78, t - .04, .03, .06, o, 0)
            x += t
        if r == 0: [box(2.0, -.1, z + .25 + i * .3, 1.35, 1.2, .28, M_[C[i * 2]], .03, (0, 0, i * 5 - 4)) for i in range(3)]
        if r == 2: lathe([(0, 0), (.42, 0), (.55, .5), (.36, 1.0), (.24, 1.15), (.3, 1.3), (0, 1.25)], mat('#e9e2d0', .3, coat=.6), (1.95, -.1, z + .1))
    return (5, -22)

TODAS = ['escritorio', 'orelhao', 'televisao', 'estante']
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(out, exist_ok=True)
    for x in (TODAS if sys.argv[4] == 'todas' else sys.argv[4:]):
        t = time.time()
        try: setattr(M, x, globals()[x]); M.foto(x, out, w, spp); print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-600:], flush=True)
