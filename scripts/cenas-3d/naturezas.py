"""Peças do pacote Natureza-morta: uma mesa de veludo, uma parede de estúdio e oito objetos, cada um inteiro e em restos.

Uso: python naturezas.py <pasta de saída> <largura em px> <amostras> <ids... | todas>
Parede e mesa saem em cinza claro de propósito: a cor vem do tratamento "Duas cores" do editor, uma para cada.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *
import metaforas as M

# ------------------------------------------------------------------ cenário
def parede_estudio():
    m = mat(CINZA, .85, bump=.35, bscale=3, noise=.05)
    box(-4, .5, 8, 20, 1, 24, m, 0); box(3.5, -5, 8, 1, 12, 24, m, 0)  # duas paredes: o canto dá profundidade
    world((.95, .96, 1), .4); light((-6, -9, 13), 2.2, 2100, (1, .96, .9), (0, 0, 7)); camera_((0, -26, 7), (0, 0, 7), 60)
def mesa_veludo():
    m = mat('#bdbab7', .8, sheen=1, bump=.12, bscale=50); RX = 4.6
    n = 420; k = 150; vs = []; fs = []
    for j in range(k + 1):
        t = j / k
        for i in range(n):
            a = 2 * math.pi * i / n
            if t < .4: r = RX * t / .4; z = .02 * N(r * math.cos(a) * 1.3, r * math.sin(a) * 1.3, 2); dob = 0
            else:
                q = (t - .4) / .6; dob = min(1, q * 2.2); w = math.sin(a * 17 + 2.2 * N(math.cos(a) * 2, math.sin(a) * 2, 5)) + .45 * math.sin(a * 31 + 3 * N(math.cos(a) * 3, math.sin(a) * 3, 9))
                r = RX + .12 * math.sin(min(1, q * 8) * math.pi / 2) + dob * (.2 * w + .3 * q); z = -5.6 * q - .1 * min(1, q * 8)
            vs.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(k):
        for i in range(n): fs.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    me = D.meshes.new('v'); me.from_pydata(vs, [], fs); fin(link(D.objects.new('v', me)), m); return (15, 0)

# ------------------------------------------------------------------ objetos
CERA = lambda c='#f1e4c8': mat(c, .38, sub=.35, coat=.15)
def chama(x, y, z, s=1):
    lathe([(0, 0), (.1, .06), (.155, .22), (.13, .42), (.06, .66), (0, .86)], mat('#ffb743', .5, emit=5), (x, y, z), (0, 0, 0)); lathe([(0, .05), (.05, .1), (.07, .22), (.03, .4), (0, .48)], mat('#fff3cf', .5, emit=9), (x, y - .1, z))
def castical():
    g = mat('#b98a34', .24, 1); lathe([(0, 0), (1.5, 0), (1.62, .08), (1.6, .2), (1.3, .2), (.6, .3), (.28, .5), (.24, .8), (.4, .95), (.24, 1.1), (.22, 1.4), (.5, 1.6), (.56, 1.95), (.5, 1.97), (.45, 1.75), (0, 1.75)], g); tor(1.75, 0, .32, .34, .07, g, (90, 0, 0))
def pingo(x, y, z, L, c, r=.07): tube([(x, y, z), (x * 1.04, y * 1.04, z - L * .5), (x * 1.05, y * 1.05, z - L)], r, c, taper=[.7, .85, 1.35]); sph(x * 1.05, y * 1.05, z - L, r * 1.3, c)
def vela():
    c = CERA(); castical(); lathe([(0, 1.7), (.4, 1.7), (.4, 5.3), (.43, 5.42), (.38, 5.46), (.28, 5.36), (0, 5.33)], c)
    for a, L in ((-100, 1.5), (-60, .7), (-140, .9), (-20, 1.1)): pingo(.4 * math.cos(R(a)), .4 * math.sin(R(a)), 5.4, L, c)
    tube([(0, 0, 5.3), (.02, 0, 5.55), (.05, 0, 5.72)], .03, BLK()); chama(.05, 0, 5.62); return (9, 0)
def vela_fim():
    c = CERA(); castical(); lathe([(0, 1.7), (.4, 1.7), (.42, 2.1), (.5, 2.2), (.44, 2.28), (.3, 2.2), (0, 2.16)], c)
    for a, L in ((-95, 1.0), (-60, .6), (-135, .7), (-20, .8)): pingo(.54 * math.cos(R(a)), .54 * math.sin(R(a)), 2.18, L, c, .08)
    lathe([(0, .19), (.9, .19), (1.05, .24), (.9, .3), (.5, .33), (0, .34)], c); tube([(0, 0, 2.1), (.03, 0, 2.3), (.12, 0, 2.42)], .03, BLK())
    f = mat('#d9d6d2', .9, alpha=.32); tube([(.12, 0, 2.5), (.25, 0, 3.0), (-.1, 0, 3.6), (.3, 0, 4.3), (.05, 0, 5.0), (.45, 0, 5.7)], .06, f, taper=[.4, .8, 1.1, 1.4, 1.2, .3]); return (9, 0)
def _ratoeira(armada=True):
    w = wood('#d9b482', '#c39a66'); s = SAT(); box(0, 0, .15, 5.6, 2.9, .3, w, .04)
    for y in (-.95, .95): tube([(0, y, .42)] + [(.17 * math.sin(q * .9), y + (.012 * q if y < 0 else -.012 * q), .42 + .17 * math.cos(q * .9)) for q in range(56)], .035, s)
    cyl(0, 0, .42, .06, 2.5, s, 0, (90, 0, 0)); sgn = 1 if armada else -1; q = .5 if armada else .42
    tube([(0, -1.15, .42), (sgn * 2.45, -1.15, q), (sgn * 2.5, -1.05, q), (sgn * 2.5, 1.05, q), (sgn * 2.45, 1.15, q), (0, 1.15, .42)], .065, s)
    box(-1.35, 0, .36, .95, .8, .05, mat('#c08a3a', .3, 1), .02, (0, -7 if armada else 0, 0))
    if armada: tube([(2.6, .15, .42), (1.4, .1, .72), (0, .05, .8), (-.9, 0, .5)], .035, s)
def queijo(x, y, z, s=1, rz=0):
    k = new(); c = mat('#f0b838', .42, sub=.2, coat=.15); o = poly([[(-1.1, -.62), (1.1, -.62), (1.1, .62)]], .5, c, .04, (0, 0, .5)); bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    for a, b, d, r in ((.62, -.66, .18, .27), (-.1, -.66, -.2, .17), (.98, -.6, -.26, .15), (.2, -.66, .3, .11), (.25, -.05, .56, .2), (.8, .25, .56, .15)):
        q = sph(a, b, .5 + d, r, None); m = o.modifiers.new('f', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = q; q.hide_render = True; q.name = 'furo'
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    for q in [q for q in D.objects if q.name.startswith('furo')]: D.objects.remove(q)
    G(k, (x, y, z), (0, 0, rz), s)
def ratoeira(): _ratoeira(); queijo(-1.35, 0, .42, .75, 14); return (30, 26)
def ratoeira_fim():
    _ratoeira(False); random.seed(3); c = mat('#eeb63a', .5, sub=.2)
    for _ in range(16): sph(-1.4 + random.gauss(0, .9), -.3 + random.gauss(0, .8), .36, random.uniform(.05, .13), c, (1, .8, .7))
    return (30, 26)
def carta(naipe='espada', verso=False):
    w = mat('#f7f3ea', .5, coat=.2); P = rrect(1.75, 2.5, .14); poly([P], .022, w, .004)
    v = mat('#b3261f', .5); p = mat('#1b1a1a', .5)
    def ic(x, y, s):
        m = v if naipe in ('ouro', 'copa') else p
        if naipe == 'ouro': L = [(0, .5), (.34, 0), (0, -.5), (-.34, 0)]
        else:
            L = [(.028 * 16 * math.sin(R(a)) ** 3, .028 * (13 * math.cos(R(a)) - 5 * math.cos(R(2 * a)) - 2 * math.cos(R(3 * a)) - math.cos(R(4 * a)))) for a in range(0, 360, 8)]
            if naipe == 'espada': L = [(a, -b) for a, b in L]; poly([[(x - .16 * s, y - .56 * s), (x + .16 * s, y - .56 * s), (x + .03 * s, y - .1 * s), (x - .03 * s, y - .1 * s)]], .006, m, 0, (0, 0, .026))
        poly([[(x + a * s, y + b * s) for a, b in L]], .006, m, 0, (0, 0, .026))
    if verso: poly([rrect(1.5, 2.25, .08)], .006, v, 0, (0, 0, .026)); [poly([[(x, y + .09), (x + .06, y), (x, y - .09), (x - .06, y)]], .006, w, 0, (0, 0, .034)) for x in (-.5, -.25, 0, .25, .5) for y in (-.8, -.53, -.27, 0, .27, .53, .8)]
    else: ic(0, 0, 1.25); ic(-.66, .95, .36); ic(.66, -.95, .36)
def cartas():
    NA = ['espada', 'ouro', 'copa']; i = 0; h = 2.5 * math.cos(R(20)); d = 2.5 * math.sin(R(20)); z = 0
    for f, n in enumerate((3, 2, 1)):
        for c in range(n):
            x0 = (c - (n - 1) / 2) * 2 * d
            for s in (-1, 1):
                k = new(); carta(NA[i % 3], s > 0 and i % 2 == 1); i += 1; G(k, (x0 + s * d / 2, 0, z + h / 2 + .02), (0, 0, 0)).rotation_euler = Euler((R(90), 0, 0)).to_matrix().to_euler()
                e = [o for o in D.objects if o.type == 'EMPTY'][-1]; e.rotation_euler = (Euler((0, R(-s * 20), 0)).to_matrix() @ Euler((0, 0, R(90))).to_matrix() @ Euler((R(90), 0, 0)).to_matrix()).to_euler()
        z += h + .04
        if n > 1:
            for c in range(n - 1): k = new(); carta('ouro'); G(k, ((c - (n - 2) / 2) * 2 * d, 0, z), (0, 0, 90))
            z += .05
    return (12, 34)
def cartas_fim():
    random.seed(8); NA = ['espada', 'ouro', 'copa']
    for i in range(13): k = new(); carta(NA[i % 3], i % 4 == 1); G(k, (random.gauss(0, 1.5), random.gauss(0, 1.1), .03 + i * .05), (random.uniform(-7, 7), random.uniform(-7, 7), random.uniform(0, 360)))
    k = new(); carta('copa'); e = G(k, (.3, .5, 1.35)); e.rotation_euler = (R(62), R(8), R(-14)); return (34, 0)
GELO = lambda: mat('#eef6fa', .06, 0, .96, 1.31, bump=.18, bscale=1.6)
def cubo(x, y, z, s, rot, seed):
    o = box(0, 0, 0, s, s, s, None, 0); a = o.modifiers.new('b', 'BEVEL'); a.width = .16 * s; a.segments = 5; b = o.modifiers.new('s', 'SUBSURF'); b.levels = b.render_levels = 3; t = D.textures.new('t', 'CLOUDS'); t.noise_scale = .7; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = .14 * s; d.mid_level = .5; d.texture_coords = 'GLOBAL'
    fin(o, GELO()); o.location = (x, y, z); o.rotation_euler = [R(q) for q in rot]
def agua(rx, ry, y=0, seed=1.6):
    grid(rx * 2.3, ry * 2.3, 170, 110, lambda a, b: (a, b + y, .07 * min(1, max(0, 1 - math.hypot(a / rx, b / ry) + .22 * N(a * .9, b * 1.2, seed)) * 7) - .014), mat('#dfeaf0', .03, 0, .9, 1.33)); o = [x for x in D.objects if x.type == 'MESH'][-1]
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.004], context='VERTS'); bm.to_mesh(o.data); bm.free()
def gelo(): cubo(-1.05, 0, .95, 1.8, (0, 0, 14), 1); cubo(1.05, .2, .92, 1.75, (0, 0, -20), 2); cubo(.05, -.05, 2.62, 1.7, (4, 3, 38), 3); agua(2.6, 1.3, -.2); return (16, 0)
def gelo_fim(): cubo(.3, .1, .3, .95, (0, 0, 24), 5); cubo(-1.2, -.2, .16, .5, (0, 0, 50), 6); agua(3.3, 1.7, 0, 4); return (24, 0)
def pirulito_(mordido):
    c = mat('#d5273e', .1, sub=.25, coat=1); w = mat('#fbf1ea', .12, coat=1); k = new()
    n = 300; pts = [(.02 + 1.62 * i / n, 2 * math.pi * 4.2 * i / n) for i in range(n)]
    for off, m in ((0, c), (math.pi, w)): tube([(r * math.cos(a + off), 0, r * math.sin(a + off)) for r, a in pts], .2, m, taper=[min(1, .3 + i / 12) for i in range(n)])
    cyl(0, 0, 0, 1.62, .2, c, .05, (90, 0, 0)); return k
def doce():
    k = pirulito_(False); cyl(0, 0, -3.1, .1, 3.4, mat('#f6f2ea', .6), .03); e = G(k, (0, 0, 4.85)); e.rotation_euler = (0, R(7), 0); return (4, 0)
def doce_fim():
    cyl(-1.2, 0, .12, .1, 3.6, mat('#f6f2ea', .6), .03, (0, 90, 0)); random.seed(5); c = mat('#d5273e', .1, sub=.25, coat=1); w = mat('#fbf1ea', .12, coat=1)
    for i in range(11):
        k = new(); q = random.uniform(.55, 1.5); a0 = random.uniform(0, 6); n = random.randint(9, 16)
        for f, m in enumerate((c, w, c)[:2 + i % 2]): tube([((q + f * .37) * math.cos(a0 + t * .07), (q + f * .37) * math.sin(a0 + t * .07), 0) for t in range(n)], .19, m, loc=(-(q + .3) * math.cos(a0 + n * .035), -(q + .3) * math.sin(a0 + n * .035), 0))
        G(k, (2.0 + random.uniform(-1.5, 1.5), random.uniform(-1.3, 1.1), .2), (random.uniform(-12, 12), random.uniform(-12, 12), 0))
    for i in range(16):
        s = random.uniform(.05, .14); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=s, location=(1.8 + random.uniform(-2.4, 2.1), random.uniform(-1.7, 1.4), s * .6)); fin(bpy.context.object, c if i % 3 else w, .01, False)
    return (28, 0)
def lapis_(L, ponta=True):
    a = mat('#e2a51f', .3, coat=.6); w = mat('#e2bd8a', .7, noise=.1, bscale=8); g = mat('#2a2a2c', .5); s = mat('#c9c9cc', .3, 1, bump=.3, bscale=12); b = mat('#d9767c', .7); k = new()
    cyl(0, 0, L / 2, .3, L, a, .02, (0, 0, 0), 6)
    lathe([(0, 0), (.3, 0), (.295, -.05), (.1, -.72), (0, -.72)], w, n=48); lathe([(0, -.69), (.105, -.69), (.02, -.95), (0, -.95)], g) if ponta else None
    cyl(0, 0, L + .22, .32, .46, s, .02); [tor(0, 0, L + z, .32, .025, s) for z in (.08, .2, .32)]; cyl(0, 0, L + .68, .29, .5, b, .1); return k
def apara(x, y, r, seed, m, e):
    random.seed(seed); n = 90; vs = []; fs = []; t0 = random.uniform(0, 6)
    for i in range(n + 1):
        a = t0 + 5.2 * i / n; rr = r * (1 + .1 * i / n)
        for q, z in ((.45, .5), (1.0 + .05 * math.sin(i * 1.4), .1), ): vs.append((rr * q * math.cos(a), rr * q * math.sin(a), z * r + .03 * math.sin(i * .7)))
    for i in range(n): fs.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me = D.meshes.new('a'); me.from_pydata(vs, [], fs); o = link(D.objects.new('a', me)); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .025; fin(o, m); o.location = (x, y, .02); o.rotation_euler = (random.uniform(-.5, .5), random.uniform(-.5, .5), 0)
def lapis_mesa(): k = lapis_(6.2); e = G(k, (3.3, 0, .27)); e.rotation_euler = (0, R(-90), 0); w = mat('#e2bd8a', .7); apara(-3.4, -1.0, .6, 1, w, 0); return (22, -24)
def lapis_fim():
    k = lapis_(.7); e = G(k, (.6, -.2, .27)); e.rotation_euler = (0, R(-90), R(-18)); w = mat('#e2bd8a', .7); y = mat('#e2a51f', .4)
    for i, (x, yy, r) in enumerate(((-1.9, .3, .75), (-1.0, 1.1, .6), (.5, 1.2, .8), (2.0, .9, .65), (-2.3, -.9, .5), (2.3, -.4, .55), (-.9, -1.2, .6), (1.3, -1.3, .5))): apara(x, yy, r, i + 2, w if i % 3 else y, 0)
    return (30, 0)
def casca(o_, m, corte, seed):
    n = 180; k = 80; vs = []; fs = []; cr = lambda a: corte + .16 * N(math.cos(a) * 2.4, math.sin(a) * 2.4, seed) + .11 * (abs((a * 5.4 + seed) % 2 - 1) - .5)
    for j in range(k + 1):
        for i in range(n):
            a = 2 * math.pi * i / n; t = -math.pi / 2 + (math.asin(max(-1, min(1, cr(a)))) + math.pi / 2) * j / k; z = 1.32 * math.sin(t) * (1.12 if t > 0 else 1); r = math.cos(t) * (1 - .06 * math.sin(t)); vs.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(k):
        for i in range(n): fs.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    me = D.meshes.new('c'); me.from_pydata(vs, [], fs); o = link(D.objects.new('c', me)); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .045; q.offset = -1; fin(o, m); return o
CASCA = lambda: mat('#e3b48c', .55, sub=.12, bump=.12, bscale=26, noise=.06)
def oveiro(): lathe([(0, 0), (.85, 0), (.9, .07), (.6, .16), (.2, .4), (.18, .75), (.5, 1.0), (.86, 1.35), (.95, 1.85), (.9, 1.87), (.8, 1.4), (.4, 1.12), (0, 1.08)], mat('#f3efe8', .18, coat=.9))
def ovo():
    oveiro(); m = CASCA(); n = 96; lathe([(math.cos(t) * (1 - .06 * math.sin(t)), 2.45 + 1.32 * math.sin(t) * (1.12 if t > 0 else 1)) for t in [-math.pi / 2 + math.pi * i / n for i in range(n + 1)]], m); return (8, 0)
def ovo_fim():
    m = CASCA(); g = mat('#f4a71c', .12, sub=.3, coat=1); cl = mat('#f6f4ea', .06, 0, .55, 1.35, coat=.6)
    a = casca(0, m, .02, 3); a.location = (-1.9, .5, .92); a.rotation_euler = (R(18), R(-34), R(10)); b = casca(0, m, -.12, 7); b.location = (2.0, .65, .9); b.rotation_euler = (R(-10), R(52), R(40))
    grid(5.6, 3.6, 170, 110, lambda x, y: (x, y - .7, .12 * min(1, max(0, 1 - math.hypot(x / 2.2, y / 1.35) + .3 * N(x * .8, y * 1.0, 6)) * 3) - .014), cl); o = [x for x in D.objects if x.type == 'MESH'][-1]
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.004], context='VERTS'); bm.to_mesh(o.data); bm.free()
    sph(.1, -.75, .2, .72, g, (1, 1, .55)); random.seed(2)
    for i in range(6):
        h = random.uniform(.13, .26); L = [(h * random.uniform(.7, 1.2) * math.cos(R(a)), h * random.uniform(.7, 1.2) * math.sin(R(a))) for a in range(0, 360, 72)]; o = poly([L], .025, m, .01, (random.uniform(-2.6, 2.6), random.uniform(-2.1, -1.6), .06)); o.rotation_euler = (random.uniform(-.25, .25), random.uniform(-.25, .25), 0)
    return (32, 0)
def tel_corpo():
    c = mat('#1c1b1c', .16, coat=1); s = mat('#c9c9cc', .18, 1); w = mat('#f3efe6', .5)
    P = [(-1.9, 0), (1.9, 0), (1.75, .35), (1.05, 1.75), (.8, 1.95), (-.8, 1.95), (-1.05, 1.75), (-1.75, .35)]
    o = poly([[(-1.95, 0), (1.5, 0), (1.5, .3), (1.1, 1.8), (.05, 1.8), (-1.95, .35)]], 1.75, c, .2, (0, 0, 0), (90, 0, 90)); o.location = (0, 0, .1)
    k = new(); cyl(0, 0, 0, 1.22, .12, s, .03); cyl(0, 0, .06, 1.14, .1, w, .01)
    cyl(0, 0, .16, 1.12, .07, mat('#2a292b', .2, coat=1), .03); [cyl(.8 * math.cos(R(-50 + i * 30)), .8 * math.sin(R(-50 + i * 30)), .2, .15, .03, w, .01, (0, 0, 0), 40) for i in range(10)]; cyl(0, 0, .2, .42, .06, s, .02); cyl(0, 0, .24, .34, .03, w, .01)
    return k, c, s
def fone_(c):
    k = new(); tube([(-2.0, 0, 0), (-1.5, 0, .42), (-.6, 0, .62), (.6, 0, .62), (1.5, 0, .42), (2.0, 0, 0)], .27, c, taper=[1.2, 1, .95, .95, 1, 1.2])
    for x in (-2, 2): lathe([(0, .25), (.5, .2), (.66, -.05), (.7, -.4), (.62, -.5), (0, -.46)], c, (x, 0, 0), (0, 12 * (1 if x > 0 else -1), 0))
    return k
def telefone():
    k, c, s = tel_corpo(); e = G(k, (0, -1.02, 1.36)); e.rotation_euler = (R(36), 0, 0)
    for x in (-1.15, 1.15): box(x, .6, 2.1, .24, .8, .5, c, .08)
    G(fone_(c), (0, .6, 2.6)); return (16, -26)
def telefone_fim():
    k, c, s = tel_corpo(); e = G(k, (0, -1.02, 1.36)); e.rotation_euler = (R(36), 0, 0)
    for x in (-1.15, 1.15): box(x, .6, 2.1, .24, .8, .5, c, .08)
    e = G(fone_(c), (3.6, -1.9, .62)); e.rotation_euler = (R(180 - 8), 0, R(28)); e.location.z = .5
    n = 900; tube([(-1.9 - .0 + 0, 0, 0)] and [((-1.85 + 3.6 * (i / n) - 1.0 * math.sin(math.pi * i / n)) + .13 * math.cos(i * .45), (-.2 - 2.75 * math.sin(math.pi * .5 * i / n) - .75 * math.sin(math.pi * i / n)) + .13 * math.sin(i * .45) * .6, .2 + .13 * math.sin(i * .45)) for i in range(n)], .045, c); return (20, -20)

FUNDO = ['parede_estudio']; TODAS = ['mesa_veludo'] + [x + y for x in ('vela', 'ratoeira', 'cartas', 'gelo', 'doce', 'lapis', 'ovo', 'telefone') for y in ('', '_fim')]
lapis = lapis_mesa
M.SOLTAS += ['mesa_veludo', 'doce']
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(out, exist_ok=True)
    for x in (FUNDO + TODAS if sys.argv[4] == 'todas' else sys.argv[4:]):
        t = time.time()
        try:
            if x in FUNDO: bpy.ops.wm.read_factory_settings(use_empty=True); globals()[x](); s = base(w, w * 16 // 9, spp, False); s.render.filepath = f'{out}/{x.replace("_", "-")}.png'; bpy.ops.render.render(write_still=True)
            else: setattr(M, x, globals()[x]); M.foto(x, out, w, spp)
            print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-600:], flush=True)
