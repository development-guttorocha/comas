"""Peças do pacote de metáforas de marketing, em preto e branco: a cor do post vem do fundo e dos textos.

Uso: python metaforas.py <pasta de saída> <largura em px> <amostras> <ids... | todas>
O painel, a folha e a tela saem vazios de propósito: o texto é digitado por cima no editor.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *
PRETO = lambda r=.45: mat('#161617', r, coat=.25)
CINZA2 = lambda r=.45: mat('#8f8f91', r)
CLARO = lambda r=.7: mat('#ececea', r)

def outdoor():
    m = mat('#2a2a2c', .5, .4); s = SAT()
    box(0, 0, 0, 8.6, .34, 4.6, m, .05); box(0, -.19, 0, 8.2, .04, 4.2, CLARO(.6), .01)
    cyl(0, .3, -5.2, .34, 6, m, .02); box(0, .3, -2.35, 5.6, .3, .22, m, .03)
    box(0, -.55, -2.5, 8.8, .8, .07, m, .02)
    for i in range(23): box(-4.4 + i * .4, -.95, -2.2, .03, .03, .55, s, .005)
    for z in (-1.94, -2.2): box(0, -.95, z, 8.84, .035, .035, s, .005)
    for x in (-3, -1, 1, 3):
        tube([(x, 0, 2.3), (x, -.2, 2.75), (x, -.9, 2.95), (x, -1.25, 2.85)], .04, m); lathe([(0, .22), (.1, .2), (.3, -.08), (.27, -.08), (0, .1)], m, (x, -1.32, 2.78), (28, 0, 0)); sph(x, -1.32, 2.76, .1, mat('#ffffff', .4, emit=1.5))
    for o in D.objects:
        if o.type == 'CURVE' or o.location.y < -1: o.visible_shadow = False  # as luminárias não sujam o painel
    return (2, 0)
def cartola():
    f = mat('#141415', .62, sheen=.7, bump=.08, bscale=60); dentro = mat('#2c2c2e', .5, sheen=.4)
    lathe([(0, 0), (1.42, 0), (1.5, .06), (1.44, .8), (1.42, 1.6), (1.5, 2.4), (1.62, 2.86), (1.9, 2.93), (2.5, 2.98), (2.72, 3.1), (2.76, 3.16), (2.7, 3.18), (2.4, 3.06), (1.9, 3.0), (1.56, 2.96), (1.44, 2.4), (1.36, 1.6), (1.36, .3), (0, .3)], f)
    lathe([(1.46, 2.78), (1.33, 1.6), (1.33, .34), (0, .34)], dentro)
    lathe([(1.5, 2.05), (1.535, 2.07), (1.62, 2.75), (1.6, 2.8)], mat('#d9d9d8', .35, sheen=.3))
    return (17, 0)
def varinha():
    cyl(0, 0, 0, .1, 4.2, PRETO(.25), .02, (0, 90, 0)); w = mat('#f2f2f0', .3, coat=.4)
    for x in (-2.25, 2.25): cyl(x, 0, 0, .105, .62, w, .02, (0, 90, 0))
    for o in list(D.objects): o.location.z += .1
    return (8, 0)
def maquina():
    c = mat('#b9b9b8', .38, coat=.3); e = PRETO(.4); s = SAT()
    # corpo: base larga, frente inclinada e tampa
    box(0, .5, .55, 6.2, 3.6, 1.1, c, .28); box(0, 1.0, 1.35, 5.9, 2.3, 1.1, c, .32); box(0, -.12, 1.42, 3.3, .22, .5, e, .1, (-24, 0, 0))
    box(0, -1.65, .5, 5.5, 2.3, .5, e, .16, (13, 0, 0))
    t = mat('#efefec', .35, coat=.4)
    for r in range(4):
        n = 11 - (r % 2); y = -2.42 + r * .47; z = .72 + r * .13
        for i in range(n): x = (i - (n - 1) / 2) * .46; cyl(x, y, z, .185, .12, t, .03, (13, 0, 0), 40); cyl(x, y, z - .1, .07, .2, s, 0, (0, 0, 0), 16)
    box(0, -2.86, .56, 2.9, .24, .14, t, .06, (13, 0, 0))
    cyl(0, 1.05, 2.25, .36, 6.3, e, .03, (0, 90, 0))
    for x in (-3.45, 3.45): cyl(x, 1.05, 2.25, .42, .5, e, .08, (0, 90, 0))
    tube([(-3.1, .7, 2.3), (-3.5, .2, 2.7), (-3.9, -.1, 2.8)], .06, s); cyl(0, .66, 2.42, .05, 5.6, s, .01, (0, 90, 0))
    for x in (-1.7, 1.7): cyl(x, .64, 2.42, .11, .34, e, .02, (0, 90, 0))
    p = CLARO(.85); W = 4.3; grid(W, 1, 40, 60, lambda x, y: (x, 1.02 - .4 + .22 * (y + .5) ** 2, 2.3 + (y + .5) * 5.4), p)
    return (12, 0)
def monitor():
    c = mat('#202022', .5, bump=.05, bscale=70); v = mat('#0a0a0c', .08, coat=1)
    P = rrect(6.6, 5.5, .35); I = rrect(5.5, 4.2, .3)
    poly([P, [(x, y + .22) for x, y in I]], .3, c, .08, (0, 0, 0), (90, 0, 0)); box(0, 1.0, .1, 6.3, 1.6, 5.1, c, .3); box(0, 2.3, .1, 4.9, 1.6, 4.0, c, .5)
    grid(5.7, 4.4, 60, 50, lambda x, y: (x, -.06 - .22 * (1 - (x / 2.85) ** 2) * (1 - (y / 2.2) ** 2), y + .22), v)
    for i in range(4): box(1.4 + i * .34, -.4, -2.34, .2, .08, .1, CINZA2(), .02)
    cyl(2.85, -.4, -2.34, .1, .08, mat('#e8e8e6', .3, emit=.4), .01, (90, 0, 0)); box(-2.5, -.4, -2.34, .6, .03, .12, CINZA2(), .01)
    lathe([(0, -3.0), (1.0, -3.0), (1.15, -3.3), (0, -3.3)], c, (0, .9, 0)); box(0, .7, -3.4, 4.2, 3.2, .22, c, .1)
    return (4, 0)
def balde(furado=True):
    m = mat('#b4b4b5', .34, .95, bump=.12, bscale=5); prof = lambda e: (1.35 - e, 1.95 - e)
    n = 160; k = 90; FU = [(-88, 1.15, .17), (-58, .62, .13), (-112, .5, .15)] if furado else []  # furos: ângulo, altura, raio
    vs = []; fs = []
    for j in range(k + 1):
        z = 3.5 * j / k; r = 1.35 + .6 * z / 3.5 + (.035 * math.exp(-((z - 2.7) / .06) ** 2) + .035 * math.exp(-((z - 1.9) / .06) ** 2))
        for i in range(n): a = 2 * math.pi * i / n; vs.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(k):
        for i in range(n):
            z = 3.5 * (j + .5) / k; a = math.degrees(2 * math.pi * (i + .5) / n); r = 1.35 + .6 * z / 3.5
            if any(math.hypot(R(((a - fa + 180) % 360) - 180) * r, z - fz) < fr for fa, fz, fr in FU): continue
            fs.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    me = D.meshes.new('b'); me.from_pydata(vs, [], fs); o = link(D.objects.new('b', me)); x = o.modifiers.new('s', 'SOLIDIFY'); x.thickness = .05; fin(o, m)
    cyl(0, 0, .04, 1.36, .08, m, .02); tor(0, 0, 3.5, 1.95, .07, m)
    ag = mat('#e4e8ea', .03, 0, .85, 1.33); cyl(0, 0, 2.85, 1.78, .02, ag, 0)
    for fa, fz, fr in FU:
        r = 1.35 + .6 * fz / 3.5; c, s = math.cos(R(fa)), math.sin(R(fa)); L = math.sqrt(fz) * 1.15
        tube([(c * (r - .1 + L * t), s * (r - .1 + L * t), fz - (fz - .02) * t * t) for t in [i / 9 for i in range(10)]], fr * .8, ag, taper=[1, 1, .95, .9, .85, .8, .75, .75, .8, .9])
        pass
    if not furado: cyl(0, 0, 3.4, 1.9, .02, mat('#7d8a90', .03, .1, coat=1), 0)
    if furado: poca_()
    alca(); return (14, 0)
def poca_():
    grid(5.2, 2.6, 160, 90, lambda x, y: (x, y - 2.25, .05 * min(1, max(0, 1 - math.hypot(x / 2.5, y / 1.15) + .16 * N(x * 1.3, y * 1.6, 4)) * 9) - .012), mat('#c9ced0', .04, .15, coat=1)); poca = [o for o in D.objects if o.name.startswith('g')][-1]
    import bmesh; bm = bmesh.new(); bm.from_mesh(poca.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.004], context='VERTS'); bm.to_mesh(poca.data); bm.free()
def alca():
    tube([(-1.98, 0, 3.4), (-2.05, -.5, 4.2), (-1.3, -.9, 5.1), (0, -1.05, 5.45), (1.3, -.9, 5.1), (2.05, -.5, 4.2), (1.98, 0, 3.4)], .055, SAT()); cyl(0, -.97, 5.2, .13, 1.1, PRETO(), .03, (0, 90, 0))
def balde_cheio(): return balde(False)
def latas(firme=False):
    m = mat('#c4c4c5', .26, 1); e = mat('#3a3a3c', .4, .6)
    def lata(x, z, giro, sx):
        k = new(); pr = [(0, -1.25), (.98, -1.25), (1.02, -1.2), (1.02, -1.12), (.98, -1.08)] + [(.98 + .022 * math.sin(i * 1.2), -1.0 + i * .025) for i in range(80)] + [(.98, 1.08), (1.02, 1.12), (1.02, 1.2), (.97, 1.24), (.93, 1.2), (.93, -1.1), (0, -1.1)]
        lathe(pr, m, rot=(0, 90, 0)); return G(k, (x, 0, z), (0, giro, 0), sx)
    a = lata(-4.6, 0 if firme else .2, 180 if firme else 158, 1); b = lata(4.6, 0 if firme else .9, 0 if firme else 22, 1)
    f = mat('#e6e6e3', .9, bump=.4, bscale=30)
    if firme: tube([(-3.4, 0, 0), (-1, 0, 0), (1, 0, 0), (3.4, 0, 0)], .05, f)
    else: tube([(-3.42, 0, -.26), (-2.6, 0, -.62), (-1.2, 0, -1.02), (0, 0, -.98), (1.2, 0, -.62), (2.6, 0, .05), (3.42, 0, .42)], .05, f)
    return (6, 0)
def latas_firme(): return latas(True)
def anzol():
    s = mat('#c9c9cc', .16, 1); tor(0, 0, 3.0, .24, .075, s, (90, 0, 0))
    pts = [(0, 0, 2.76), (0, 0, 1.6), (0, 0, .2), (0, 0, -.9)] + [(1.15 - 1.15 * math.cos(R(q)), 0, -1.1 - 1.2 * math.sin(R(q))) for q in range(15, 176, 16)] + [(2.32, 0, -.8), (2.24, 0, -.2), (2.12, 0, .3)]
    tube(pts, .105, s, taper=[1] * (len(pts) - 3) + [.9, .55, .06]); tube([(2.3, 0, -.75), (2.1, 0, -.55), (1.82, 0, -.62)], .07, s, taper=[1, .7, .05])
    tube([(0, 0, 3.24), (.02, 0, 4.4), (-.03, 0, 6), (0, 0, 7.4)], .022, mat('#dededc', .4))
    return (0, 0)
def pedra(seed=11, raio=1, at=(0, 0, 0)):
    random.seed(seed); FACES = [(Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(), random.uniform(-.06, .1)) for _ in range(26)]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=2); o = bpy.context.object
    for v in o.data.vertices:
        d = v.co.normalized(); h = min(2.05 / max(.2, d.dot(q) + o_) for q, o_ in FACES) ; h = min(h, 2.35) + .16 * noise.noise(d * 2.2) + .05 * noise.noise(d * 6) + .022 * noise.noise(d * 17) + .012 * noise.noise(d * 40); v.co = Vector((d.x * 1.12, d.y, d.z * .92)) * h
    m = mat('#7c7c7b', .95, noise=.3, bscale=9, bump=1.2); fin(o, m); o.scale = (raio,) * 3; o.location = at; return (10, 0)
def pedras():
    for i, (x, y, q) in enumerate(((-3.3, 0, .52), (-1.35, .5, .68), (.75, -.1, .44), (2.2, .4, .56), (3.75, -.2, .3), (-.2, -1.5, .26), (1.6, -1.6, .2))): pedra(20 + i, q, (x, y, 1.75 * q))
    return (12, 0)
def domino():
    b = PRETO(.3); w = mat('#f1f1ee', .4); P = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)], 5: [(-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1)], 6: [(-1, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (1, -1)]}
    inc = [62, 50, 39, 28, 17, 7, 0, 0, 0]
    for i, a in enumerate(inc):
        k = new(); box(0, 0, 1.5, 1.5, .34, 3, b, .09); box(0, -.175, 1.5, 1.2, .012, .04, w, 0)
        for cz, q in ((2.25, (i * 2) % 6 + 1), (.75, (i * 5 + 2) % 6 + 1)):
            for dx, dz in P[q]: cyl(dx * .38, -.172, cz + dz * .42, .12, .02, w, .004, (90, 0, 0), 40)
        G(k, ((i - 4) * 1.02, 0, .17 * math.sin(R(a))), (0, 0, 78)).rotation_euler = (R(-a), 0, R(78))
    return (16, 42)
def regador():
    m = mat('#bdbdbe', .3, .9, bump=.08, bscale=6); lathe([(0, 0), (1.3, 0), (1.36, .06), (1.3, 1.2), (1.2, 2.1), (1.24, 2.16), (1.18, 2.2), (.6, 2.3), (0, 2.32)], m); tor(0, 0, 2.12, 1.22, .05, m); tor(0, 0, .12, 1.36, .05, m)
    tube([(-1.1, 0, .5), (-1.9, 0, 1.1), (-2.7, 0, 2.1), (-3.2, 0, 2.9)], .2, m, taper=[1.5, 1.1, .85, .8]); lathe([(0, .5), (.55, .5), (.58, .42), (.2, -.15), (0, -.15)], m, (-3.35, 0, 3.1), (0, -34, 0))
    tube([(.2, 0, 2.3), (.5, 0, 3.2), (1.4, 0, 3.3), (2.1, 0, 2.4), (2.0, 0, 1.2), (1.25, 0, .6)], .11, m); return (8, 0)

SOLTAS = ['outdoor', 'varinha', 'latas', 'latas_firme', 'anzol']  # sem sombra no chão: ficam soltas na página
def foto(name, out, w, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); el, az = globals()[name](); s = base(w, w, spp, True); s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.view_settings.exposure = -.05; world((1, 1, 1), .55)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in D.objects:
        if o.type in ('MESH', 'CURVE'):
            e = o.evaluated_get(dg); me = e.to_mesh(); st = max(1, len(me.vertices) // 400); pts += [e.matrix_world @ me.vertices[i].co for i in range(0, len(me.vertices), st)]; e.to_mesh_clear()
    d = Vector((math.sin(R(az)) * math.cos(R(el)), -math.cos(R(az)) * math.cos(R(el)), math.sin(R(el)))); luz = Vector((-.62, -.5, 1.3)); sun(luz, 3.5, (1, 1, 1), .12); z = min(p.z for p in pts); S = max((p - pts[0]).length for p in pts)
    light((1.4 * S, -.5 * S, z + .8 * S), S * .7, 9 * S * S, at=(0, 0, z + S * .3))
    if name not in SOLTAS:
        bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, z)); bpy.context.object.is_shadow_catcher = True; pts += [p + Vector((.62, .5, -1.3)) * (p.z - z) / 1.3 for p in pts]
    cam = link(D.objects.new('c', D.cameras.new('c'))); cam.data.lens = 85; s.camera = cam; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update(); loc, _ = cam.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), [x for p in pts for x in p]); cam.location = loc + d * S * .06
    s.render.filepath = f'{out}/{name.replace("_", "-")}.png'; bpy.ops.render.render(write_still=True)

TODAS = ['outdoor', 'cartola', 'varinha', 'maquina', 'monitor', 'balde', 'latas', 'anzol', 'pedra', 'pedras', 'balde_cheio', 'latas_firme', 'domino', 'regador']
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    for x in (TODAS if sys.argv[4] == 'todas' else sys.argv[4:]):
        t = time.time()
        try: foto(x, out, w, spp); print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-600:], flush=True)
