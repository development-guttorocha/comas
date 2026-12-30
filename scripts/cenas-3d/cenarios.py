"""Cenários e peças do pacote Entrelinhas: fundos de página inteira e objetos que ficam na frente da palavra.

Uso: python cenarios.py <pasta de saída> <largura em px> <amostras> <ids...>   (fundos ou peças ou fita_longa)
Os tecidos, a parede, a porta, o sofá e a fita saem em cinza claro de propósito: a cor vem do tratamento "Duas cores" do editor.
"""
import math, os, random, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../objetos-3d'))
os.environ.setdefault('TH', '4')
from obj import *
from mathutils import noise
CINZA = '#c9c7c4'

def link(o): bpy.context.collection.objects.link(o); return o
def G(k, *a, **b): return group([o for o in D.objects if o not in k and o.parent is None], *a, **b)
def grid(w, h, nx, ny, f, m, uv=None):
    vs = [(0, 0, 0)] * ((nx + 1) * (ny + 1)); i = 0
    for j in range(ny + 1):
        for k in range(nx + 1): vs[i] = f((k / nx - .5) * w, (j / ny - .5) * h); i += 1
    fs = [(j * (nx + 1) + k, j * (nx + 1) + k + 1, (j + 1) * (nx + 1) + k + 1, (j + 1) * (nx + 1) + k) for j in range(ny) for k in range(nx)]
    me = D.meshes.new('g'); me.from_pydata(vs, [], fs)
    if uv:
        L = me.uv_layers.new(); C = [uv((k / nx - .5) * w, (j / ny - .5) * h) for j in range(ny + 1) for k in range(nx + 1)]
        for p in me.polygons:
            for li in p.loop_indices: L.data[li].uv = C[me.loops[li].vertex_index]
    return fin(link(D.objects.new('g', me)), m)
def light(p, sz, e, col=(1, 1, 1), at=(0, 0, 0)):
    L = D.lights.new('a', 'AREA'); L.energy = e; L.size = sz; L.color = col; o = link(D.objects.new('a', L)); o.location = p; o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
def sun(d, e, col=(1, .95, .88), ang=.02):
    L = D.lights.new('s', 'SUN'); L.energy = e; L.angle = ang; L.color = col; link(D.objects.new('s', L)).rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
def world(c, k):
    w = D.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n = w.node_tree.nodes; b = n.get('Background') or n.new('ShaderNodeBackground'); b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = k; o = n.get('World Output') or n.new('ShaderNodeOutputWorld'); w.node_tree.links.new(b.outputs[0], o.inputs[0])
def camera_(pos, at, lens=50, ortho=None, focus=None, f=2.8):
    c = link(D.objects.new('cam', D.cameras.new('cam'))); bpy.context.scene.camera = c; c.location = pos; c.rotation_euler = (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lens
    if ortho: c.data.type = 'ORTHO'; c.data.ortho_scale = ortho
    if focus: c.data.dof.use_dof = True; c.data.dof.focus_distance = focus; c.data.dof.aperture_fstop = f
N = lambda x, y, z=0: noise.noise(Vector((x, y, z)))

# ------------------------------------------------------------------ tecidos vistos de cima (9 x 16)
def edredom():
    def f(x, y):
        a = x * .8 + y * .6; b = y * .8 - x * .6
        a += .9 * N(x * .35, y * .35, 3); b += .9 * N(x * .35, y * .35, 9)
        g = lambda v, e: math.sqrt(v * v + e * e)  # gomo cheio de um lado do vinco e do outro, com o fundo arredondado
        h = 2.0 * g(N(a * .42, b * .24, 1), .05) + .62 * g(N(a * .95, b * .5, 5), .05) + .1 * g(N(a * 2.2, b * .9, 7), .06)
        return (x, y, h * .62 + .035 * N(a * 3.2, b * .8, 11))
    m = mat(CINZA, .55, sheen=.3, bump=.12, bscale=7); grid(11, 18, 520, 850, f, m)
    world((.9, .94, 1), .35); sun((-1, .55, .75), 3.4, ang=.12); camera_((0, 0, 20), (0, 0, 0), ortho=16)
def seda():
    def f(x, y):
        a = x * .86 + y * .5; b = y * .86 - x * .5; a += .8 * N(x * .22, y * .22, 4) + .25 * N(x * .7, y * .5, 8)
        return (x, y, .55 * math.sin(a * 1.9 + 1.4 * N(b * .16, a * .2, 2)) * (.6 + .6 * N(x * .2, y * .2, 6)) + .22 * math.sin(a * 4.3 + 2 * N(b * .3, a * .3, 5)))
    grid(11, 18, 520, 850, f, mat(CINZA, .32, sheen=.5)); world((.9, .94, 1), .3); sun((-1, .35, .7), 3.3, ang=.1); camera_((0, 0, 20), (0, 0, 0), ortho=16)
def xadrez():
    def d(x, y): return (.5 * N(x * .28, y * .28, 3) + .16 * N(x * .8, y * .8, 6), .5 * N(x * .28, y * .28, 13) + .16 * N(x * .8, y * .8, 16))
    def f(x, y):
        a = x * .7 + y * .7 + 1.4 * N(x * .3, y * .3, 4)
        return (x, y, .3 * math.sin(a * 1.5) * (.5 + N(x * .25, y * .25, 6)) + .5 * max(0, N(x * .5, y * .4, 9)) + .1 * abs(N(x * 1.8, y * 1.6, 2)))
    m = mat('#ffffff', .8, sheen=.3, bump=.15, bscale=40); n = m.node_tree.nodes; l = m.node_tree.links; c = n.new('ShaderNodeTexChecker'); c.inputs['Color1'].default_value = srgb('#dedcd8'); c.inputs['Color2'].default_value = srgb('#26262a'); c.inputs['Scale'].default_value = 1
    u = n.new('ShaderNodeUVMap'); l.new(u.outputs[0], c.inputs['Vector']); l.new(c.outputs[0], n.get('Principled BSDF').inputs['Base Color'])
    grid(11, 18, 480, 780, f, m, lambda x, y: ((x + d(x, y)[0]) * .72 + 50.25, (y + d(x, y)[1]) * .72 + 50.25)); world((.95, .97, 1), .5); sun((-1, .5, .9), 3, ang=.1); camera_((0, 0, 20), (0, 0, 0), ortho=16)

# ------------------------------------------------------------------ parede com luz de janela e porta
def moldura_parede(cx, cz, w, h, m, y=-.03, t=.07):
    for s, r in ((0, .055), (.13, .03)):
        a, b = w / 2 - s, h / 2 - s
        for x in (-a, a): box(cx + x, y, cz, t if not s else .04, r * 2, 2 * b + t, m, .02)
        for z in (-b, b): box(cx, y, cz + z, 2 * a + t, r * 2, t if not s else .04, m, .02)
def parede():
    m = mat(CINZA, .75, bump=.06, bscale=18); box(0, .5, 8, 14, 1, 24, m, 0); box(0, -3, -.05, 14, 8, .1, mat('#bab8b5', .5, bump=.04, bscale=8, coat=.1), 0); box(0, -.09, .42, 14, .18, .84, m, .05); box(0, -.12, .86, 14, .24, .09, m, .03)
    moldura_parede(0, 7.6, 6.4, 11.4, m); moldura_parede(-7, 7.6, 6.4, 11.4, m); moldura_parede(7, 7.6, 6.4, 11.4, m)
    d = Vector((-1, -1.25, .95)).normalized(); o = Vector((.2, 0, 7.4)) + d * 9; k = new()  # caixilho entre o sol e a parede
    u = Vector((0, 0, 1)); W, H = 4.6, 7.6; b = BLK()
    for x0, z0, sx, sz in ((-10 - W / 2, 0, 20, 60), (10 + W / 2, 0, 20, 60), (0, 15 + H / 2, 40, 30), (0, -15 - H / 2, 40, 30), (0, 0, .22, H), (0, H * .2, W, .22), (0, -H * .2, W, .22)): box(x0, 0, z0, sx, .1, sz, b, 0)
    g = G(k, o); g.rotation_euler = Vector((d.x, d.y, 0)).to_track_quat('-Y', 'Z').to_euler()
    for ob in g.children: ob.visible_camera = False; ob.visible_glossy = False
    world((.86, .9, 1), .42); sun(d, 4.2, (1, .93, .84), .025); camera_((0, -26, 6.4), (0, 0, 6.4), 60)
def porta():
    m = mat(CINZA, .45, coat=.25, bump=.05, bscale=9); v = mat('#5c5f64', .32)
    box(0, .5, 8, 16, 1, 24, m, 0)
    for x in (-6.1, -1.5, 6.6): box(x, -.14, 8, .5, .5, 24, m, .06)
    for i in range(6):
        z = 3.6 + i * 2.05
        for dx in (-1.05, 1.05): box(-3.8 + dx, -.03, z, 1.9, .06, 1.86, v, 0)
    box(-3.8, -.1, 8, .16, .3, 24, m, .04); box(-3.8, -.12, 1.1, 4.2, .3, 2.9, m, .06); box(-3.8, -.3, 1.1, 3.2, .08, 1.9, m, .06)
    for i in range(7): box(-3.8, -.1, 2.58 + i * 2.05, 4.2, .3, .18, m, .04)
    moldura_parede(2.55, 8.9, 6.4, 11.2, m); moldura_parede(2.55, 1.2, 6.4, 2.6, m)
    world((.9, .95, 1), .5); light((-7, -9, 14), 5, 1500, (1, .95, .9), (0, 0, 7)); sun((-1, -1.1, 1.3), 1.6, ang=.2); camera_((-1.6, -26, 7.2), (1.0, 0, 7.0), 60)

# ------------------------------------------------------------------ mesa à noite
def mesa():
    box(0, 4, 5, 26, .3, 20, mat('#2b221c', .85, noise=.35, bscale=1.2, bump=.3), 0); w = wood('#5a3b26', '#2d1b10'); box(0, 0, -.2, 26, 9, .4, w, .03)
    s = mat('#8d8a86', .28, 1); lathe([(0, 0), (1.0, 0), (1.0, .1), (.2, .2), (.13, .3), (.13, 3.5), (0, 3.5)], s, (.55, .7, 0)); cup = lambda e: [((1.75 - e) * math.cos(R(q)), 3.0 + (1.66 - e) * math.sin(R(q))) for q in range(0, 91, 5)]; lathe(cup(0), s, (.55, .7, 0)); lathe(cup(.03), mat('#fff1dc', .6), (.55, .7, 0)); sph(.55, .7, 3.4, .32, mat('#ffcf94', .5, emit=16))
    L = D.lights.new('p', 'POINT'); L.energy = 1100; L.color = (1, .72, .42); L.shadow_soft_size = .4; link(D.objects.new('p', L)).location = (.55, .7, 2.9)
    k = new(); box(0, 0, 2.0, 2.7, .12, 3.9, BLK(), .02); box(0, -.07, 2.0, 2.5, .02, 3.7, mat('#efe7da', .8), 0); poly([[(-.8, -1.2), (.8, -1.2), (.8, .2), (0, 1.1), (-.8, .2)]], .01, mat('#a4532f', .8), 0, (0, -.09, 2.0), (90, 0, 0)); G(k, (3.7, 1.4, .02), (-9, 0, -14))
    k = new(); import obj; obj.camera(); G(k, (-2.7, -1.2, .82), (0, 0, 26), .85)
    lathe([(0, 0), (.5, 0), (.78, .3), (.8, .72), (.7, .72), (.66, .3), (0, .2)], mat('#b07a48', .5, bump=.5, bscale=5), (2.9, -1.5, .1)); cyl(2.9, -1.5, .48, .55, .3, mat('#ffe9c2', .4, sub=.6, emit=.7), .04); sph(2.9, -1.5, .78, .07, mat('#ffcf80', .5, emit=30), (.7, .7, 1.8)); box(2.9, -1.5, .05, 2.7, 1.9, .1, wood('#6d4327', '#3a2212'), .05)
    k = new(); box(0, 0, .1, 2.0, 2.8, .2, LEA('#1d1a18'), .04); G(k, (-.3, -2.0, 0), (0, 0, 74)); k = new(); pencil(2.4, GOLD()); G(k, (-.4, -2.0, .29), (90, 0, 60))
    light((-9, -9, 12), 6, 420, (.62, .72, 1), (0, 1, 3)); world((.35, .45, .7), .16); camera_((.4, -17, 6.0), (.4, 0, 5.6), 46, focus=17, f=2.0)

# ------------------------------------------------------------------ campo: o morro sai sem o céu
def tufo(seed, cor, H=.55, n=26):
    random.seed(seed); vs = []; fs = []
    for _ in range(n):
        a = random.uniform(0, 6.28); r = random.uniform(0, .3); x, y = r * math.cos(a), r * math.sin(a); h = H * random.uniform(.5, 1.1); b = random.uniform(0, 6.28); w = .013; lx, ly = .32 * h * math.cos(b), .32 * h * math.sin(b); c, s = math.cos(b + 1.57) * w, math.sin(b + 1.57) * w; i = len(vs)
        vs += [(x - c, y - s, 0), (x + c, y + s, 0), (x + c * .8 + lx * .35, y + s * .8 + ly * .35, h * .6), (x - c * .8 + lx * .35, y - s * .8 + ly * .35, h * .6), (x + lx, y + ly, h)]; fs += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    me = D.meshes.new('t'); me.from_pydata(vs, [], fs); o = D.objects.new('t', me); m = mat(cor, .6, sub=.2); me.materials.append(m); return o
def col(objs):
    c = D.collections.new('c')
    for o in objs: c.objects.link(o)
    return c
def put(c, loc, rz=0, s=1, tilt=(0, 0)):
    e = link(D.objects.new('i', None)); e.instance_type = 'COLLECTION'; e.instance_collection = c; e.location = loc; e.rotation_euler = (R(tilt[0]), R(tilt[1]), R(rz)); e.scale = (s, s, s)
def flor(cor):
    random.seed(4); me = D.meshes.new('f'); vs = []; fs = []
    for _ in range(9):
        x, y, z = random.uniform(-.3, .3), random.uniform(-.3, .3), random.uniform(.45, .8)
        for a in range(0, 360, 72):
            i = len(vs); vs += [(x, y, z), (x + .07 * math.cos(R(a)), y + .07 * math.sin(R(a)), z + .03), (x + .07 * math.cos(R(a + 50)), y + .07 * math.sin(R(a + 50)), z + .03)]; fs.append((i, i + 1, i + 2))
    me.from_pydata(vs, [], fs); o = D.objects.new('f', me); me.materials.append(mat(cor, .6, sub=.2)); return o
def relevo(x, y): return 1.5 * math.exp(-((x + 5.5) / 5) ** 2) * min(1, max(0, (y + 4) / 14)) + 1.9 * math.exp(-((x - 6) / 6) ** 2) * min(1, max(0, (y - 2) / 12)) + .35 * N(x * .2, y * .2, 3) + max(0, y) * .055
def _campo(rows, ymin, ymax, dens, flores=True):
    T = [col([tufo(i, c)]) for i, c in enumerate(('#5f8a35', '#6f9a3c', '#4c7430', '#84a647', '#557f34'))]; F = col([flor('#f0cf3e')]); rng = random.Random(6)
    y = ymin
    while y < ymax:
        dist = y + 13; st = max(.17, dist * .0125) / dens; hw = dist * .36 + 1
        x = -hw
        while x < hw:
            px, py = x + rng.uniform(-st, st) * .6, y + rng.uniform(-st, st) * .6; put(T[rng.randrange(5)], (px, py, relevo(px, py) - .03), rng.uniform(0, 360), rng.uniform(.8, 1.3) * (1 + dist * .012))
            if flores and rng.random() < .006 + .07 * max(0, N(px * .4, py * .4, 1)): put(F, (px, py, relevo(px, py)), rng.uniform(0, 360), 1.1)
            x += st
        y += st * .95
def campo():
    grid(50, 44, 160, 140, lambda x, y: (x, y + 12, relevo(x, y + 12) - .05), mat('#3f5f24', .95, noise=.3, bscale=2)); _campo(0, -8, 30, 1)
    world((.62, .78, 1), .75); sun((-1, .5, .75), 4.4, (1, .9, .74), .03); camera_((0, -13, 2.7), (0, 0, 3.35), 40)
def relva():
    _campo(0, -8.4, -6.6, 1.5, False); world((.62, .78, 1), .75); sun((-1, .5, .75), 4.4, (1, .9, .74), .03); camera_((0, -13, 1.1), (0, 0, .9), 46)

FUNDOS = ['edredom', 'seda', 'xadrez', 'parede', 'porta', 'mesa', 'campo', 'relva']

# ------------------------------------------------------------------ peças (recortadas, com sombra)
MAD = lambda: mat('#b98f5c', .5, noise=.18, bscale=2.2, bump=.12)
def _quadro(w, h, t, d, m):
    for x in (-1, 1): box(x * (w - t) / 2, 0, 0, t, d, h, m, .03)
    for z in (-1, 1): box(0, 0, z * (h - t) / 2, w - 2 * t + .02, d, t, m, .03)
def moldura_ouro():
    g = mat('#b98a34', .3, 1, bump=.35, bscale=9); W, H = 4.8, 6.2; random.seed(2)
    def perfil(o, off, r, sy=1):
        P = [(-W / 2 + off, -H / 2 + off), (W / 2 - off, -H / 2 + off), (W / 2 - off, H / 2 - off), (-W / 2 + off, H / 2 - off)]
        for a, b in zip(P, P[1:] + P[:1]):
            L = math.dist(a, b); box((a[0] + b[0]) / 2, -.1 * sy, (a[1] + b[1]) / 2, abs(b[0] - a[0]) + 2 * r, .34 * sy, abs(b[1] - a[1]) + 2 * r, g, r * .8)
    perfil(0, 0, .13, 1.1); perfil(0, .28, .12, .7); perfil(0, .62, .1, 1.2); perfil(0, .8, .035, 1.35)
    def folha(x, z, a, s=1):
        for i, (r, ln) in enumerate(((0, .34), (38, .27), (-38, .27), (76, .18), (-76, .18))): t = R(a + r); sph(x + math.cos(t) * ln * .55 * s, -.3, z + math.sin(t) * ln * .55 * s, .1 * s, g, (ln * 5.2, .8, .85), (0, -(a + r), 0))
        sph(x, -.38, z, .09 * s, g)
    a, b = W / 2 - .3, H / 2 - .3
    for i in range(-5, 6): [folha(i * a / 6.4, s * b, 90 if (i % 2) == 0 else -90, .72) for s in (-1, 1)]
    for i in range(-7, 8): [folha(s * a, i * b / 8.4, 0 if (i % 2) == 0 else 180, .72) for s in (-1, 1)]
    for sx in (-1, 1):
        for sz in (-1, 1):
            t = math.degrees(math.atan2(sz, sx)); folha(sx * (a + .02), sz * (b + .02), t, 1.75); folha(sx * (a - .1), sz * (b - .1), t + 180, 1.3); tor(sx * a, -.34, sz * b, .2, .06, g, (90, 0, 0)); sph(sx * a, -.42, sz * b, .15, g)
    for i in range(46): x = -W / 2 + .8 + i * (W - 1.6) / 45; [sph(x, -.36, s * (H / 2 - .8), .034, g) for s in (-1, 1)]
    for i in range(64): z = -H / 2 + .8 + i * (H - 1.6) / 63; [sph(s * (W / 2 - .8), -.36, z, .034, g) for s in (-1, 1)]
    return 'parede'
def moldura_madeira(): _quadro(4.0, 5.0, .2, .3, MAD()); _quadro(3.62, 4.62, .06, .2, GOLD()); return 'parede'
def moldura_preta(): _quadro(4.0, 5.0, .16, .3, BLK()); return 'parede'
def moldura_selo():
    W, H, n = 4.4, 5.4, 11; r = W / n / 2 * .52; P = []
    def lado(x0, y0, dx, dy, L, k):
        for i in range(k):
            c = (i + .5) * L / k; nx, ny = -dy, dx
            for q in range(13): a = math.pi * q / 12; P.append((x0 + dx * (c - r * math.cos(a)) + nx * r * math.sin(a), y0 + dy * (c - r * math.cos(a)) + ny * r * math.sin(a)))
        P.append((x0 + dx * L, y0 + dy * L))
    m = round(H / (W / n)); lado(-W / 2, -H / 2, 1, 0, W, n); lado(W / 2, -H / 2, 0, 1, H, m); lado(W / 2, H / 2, -1, 0, W, n); lado(-W / 2, H / 2, 0, -1, H, m)
    a, b = W / 2 - .52, H / 2 - .52; poly([P, [(-a, -b), (a, -b), (a, b), (-a, b)]], .035, mat('#efe9dc', .95, bump=.7, bscale=11), .012, rot=(90, 0, 0)); return 'parede'
def placa():
    m = mat('#efe3c6', .6, bump=.12, bscale=6); box(0, 0, 0, 3.6, .55, 4.3, m, .1); s = mat('#2a2c30', .4, .8)
    for x in (-1.15, 1.15): cyl(x, 0, 2.2, .1, .1, s); tor(x, 0, 2.4, .16, .04, s, (90, 0, 0)); tor(x, 0, 2.66, .16, .04, s, (0, 90, 0)); tor(x, 0, 2.92, .16, .04, s, (90, 0, 0))
    box(0, 0, 3.2, 4.4, .26, .3, s, .05); cyl(-2.2, 0, 3.2, .24, .3, s, .04, (0, 90, 0)); cyl(2.2, 0, 3.2, .24, .3, s, .04, (0, 90, 0)); return 'parede'
def caderno():
    W, H = 4.8, 6.0; p = mat('#fbfaf6', .9); l = mat('#c4d0da', .95)
    for i in range(5): box(.03 * i, -.02 * i, .05 * i - .2, W, H, .03, p, .01, (0, 0, .4 * (i - 4)))
    for i in range(1, 16): box(-W / 2 + i * W / 16 + .12, 0, .018, .012, H, .004, l, 0)
    for i in range(1, 20): box(.12, -H / 2 + i * H / 20, .018, W, .012, .004, l, 0)
    s = BLK()
    for i in range(15): y = -H / 2 + .35 + i * (H - .7) / 14; cyl(-W / 2 + .3, y, .02, .07, .02, mat('#8d8a86', .9), 0); tor(-W / 2 + .1, y, .02, .22, .03, s, (90, 0, 0))
    return 'mesa'
def prendedor():
    m = mat('#26221f', .35, .3, coat=.5); poly([[(-.42, 0), (.42, 0), (.1, 1.0), (-.1, 1.0)]], .85, m, .05, (0, 0, .42), (90, 0, 90)); s = CR()
    for q in (-1, 1): tube([(-.4, -.3, .42 + q * .3), (-.42, -.9, .42 + q * .36), (-.2, -1.35, .42 + q * .4), (.2, -1.35, .42 + q * .4), (.42, -.9, .42 + q * .36), (.4, -.3, .42 + q * .3)], .045, s)
    return 'mesa'
def sofa():
    v = mat(CINZA, .7, sheen=1, bump=.08, bscale=26); n = 13
    for i in range(n):  # encosto em gomos, como uma concha
        t = (i + .5) / n * 2 - 1; a = t * 82; x = 2.95 * math.sin(R(a)); y = 1.1 * math.cos(R(a)) - .2; h = 2.35 - .85 * abs(t) ** 2.2
        o = sph(x, y, .55 + h / 2, 1, v, (.43, .3, h / 2 + .12), (-9 * math.cos(R(a)), 11 * t, -a))
    k = lambda z, s, h: poly([[(3.0 * s * math.cos(a), (1.25 if math.sin(a) > 0 else .95) * s * math.sin(a)) for a in [2 * math.pi * i / 70 for i in range(70)]]], h, v, .1, (0, -.1, z)); k(.62, .98, .2); k(.98, .93, .13)
    for x, y in ((-2.1, -.7), (2.1, -.7), (-1.8, .8), (1.8, .8)): lathe([(0, 0), (.06, 0), (.12, .4), (0, .4)], wood('#8a5a34', '#5d381c'), (x, y, 0))
    return (6, -9)
def abajur():
    s = mat('#a9a6a2', .25, 1); lathe([(0, 0), (1.0, 0), (1.0, .1), (.2, .2), (.12, .3), (.12, 3.4), (0, 3.4)], s); cup = lambda e: [((1.7 - e) * math.cos(R(q)), 2.9 + (1.66 - e) * math.sin(R(q))) for q in range(0, 91, 5)]; lathe(cup(0), s); lathe(cup(.03), mat('#fff1dc', .6)); sph(0, 0, 3.2, .3, mat('#ffd9a0', .5, emit=8)); return (4, -20)
def _xic(z=0, liq='#5b2f17', c='#f4f1ea'):
    k = new(); m = mat(c, .18, coat=.6); lathe([(0, .05), (1.0, .02), (1.55, .16), (1.56, .2), (1.05, .08), (0, .1)], m); lathe([(0, .1), (.42, .1), (.72, .45), (.84, 1.0), (.8, 1.0), (.68, .47), (.38, .16), (0, .16)], m); cyl(0, 0, .86, .77, .02, mat(liq, .15, coat=.6), 0); tube([(.74, 0, .82), (1.3, 0, .98), (1.42, 0, .55), (.66, 0, .36)], .1, m); return G(k, (0, 0, z))
def livros_xicara():
    from obj import _book
    _book(0, 0, .22, 3.2, 4.2, .44, '#ded7cb', 82); _book(.1, .05, .63, 3.0, 3.9, .36, '#f1eee7', 97); g = _xic(.82); g.rotation_euler = (0, 0, R(-35)); return (18, -16)
def xicara_cima(): _xic(liq='#8aa04a').rotation_euler = (0, 0, R(70)); return (84, 0)
def fruteira():
    p = mat('#a89a86', .95, bump=1.2, bscale=4, noise=.15); lathe([(0, 0), (1.1, 0), (2.1, .35), (2.6, 1.0), (2.45, 1.05), (1.95, .5), (1.0, .2), (0, .2)], p, sub=1); y = mat('#f2c516', .38, bump=.35, bscale=22, sub=.15); random.seed(5); f = mat('#3f6b2c', .5, coat=.2)
    for x, yy, z, a in ((-1.3, -.2, 1.0, 10), (-.2, -.7, 1.05, 60), (1.0, -.5, 1.02, -30), (.3, .5, 1.1, 0), (-.6, .3, 1.75, 40), (.55, -.15, 1.8, -20), (1.4, .4, 1.15, 80)):
        k = new(); lathe([(0, -.82), (.1, -.78), (.2, -.66), (.48, -.42), (.6, 0), (.48, .42), (.2, .64), (.12, .74), (0, .78)], y, sub=1); G(k, (x, yy, z), (80, 0, a))
    for x, yy, z, a, t in ((.1, -.2, 2.35, 30, 20), (-.4, 0, 2.4, 140, -15), (.7, .2, 2.4, 80, 30), (-.95, -.3, 1.95, 200, 20)):
        vs = []; fs = []; n = 14
        for i in range(n + 1): u = i / n; w = .3 * math.sin(math.pi * u ** .8); vs += [(u * 1.2, -w, .1 * w + .25 * math.sin(u * 2.4)), (u * 1.2, 0, .25 * math.sin(u * 2.4) - .04), (u * 1.2, w, .1 * w + .25 * math.sin(u * 2.4))]
        for i in range(n): q = i * 3; fs += [(q, q + 3, q + 4, q + 1), (q + 1, q + 4, q + 5, q + 2)]
        me = D.meshes.new('l'); me.from_pydata(vs, [], fs); o = fin(link(D.objects.new('l', me)), f); o.location = (x, yy, z); o.rotation_euler = (R(t), 0, R(a))
    return (12, -10)
def portal():
    s = mat('#d9d6cf', .3, .7); _quadro(2.5, 5.6, .09, .22, s); m = mat('#ffffff', .5); n = m.node_tree.nodes; l = m.node_tree.links; g = n.new('ShaderNodeTexGradient'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, R(90), 0); mp.inputs['Scale'].default_value = (1, 1, 1); c = n.new('ShaderNodeTexCoord'); r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = srgb('#f7e3cf'); e[1].color = srgb('#8fb9dd')
    l.new(c.outputs['Generated'], mp.inputs[0]); l.new(mp.outputs[0], g.inputs[0]); l.new(g.outputs[0], r.inputs[0]); b = n.get('Principled BSDF'); l.new(r.outputs[0], b.inputs['Base Color']); l.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .5; box(0, 0, 0, 2.36, .06, 5.46, m, 0)
    for o in [o for o in D.objects if o.parent is None]: o.location.z += 2.8
    return (4, -26)
def fita_longa():
    W = 40; m = mat(CINZA, .3, sheen=.6, coat=.15)
    def f(x, y):
        u = x / W; c = 1.7 * math.sin(x * .42 + .6) + .8 * math.sin(x * .17 + 2); t = x * .42 + .6; w = 1.55 * (.72 + .28 * math.cos(x * .31)); q = 1.15 * math.sin(x * .36 + 1.1)
        return (x + .35 * N(x * .3, y * .5, 1), c + y * w * math.cos(q), 1.6 + y * w * math.sin(q) + .16 * math.sin(y * 7 + x * .9) + .1 * N(x * 1.2, y * 2, 4))
    grid(W + 4, 2, 1700, 60, f, m); return 'fita'

PECAS = ['moldura_ouro', 'moldura_madeira', 'moldura_preta', 'moldura_selo', 'placa', 'caderno', 'prendedor', 'sofa', 'abajur', 'livros_xicara', 'xicara_cima', 'fruteira', 'portal', 'fita_longa']
def base(w, h, spp, alpha):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.adaptive_threshold = .04; c.max_bounces = 5; s.render.film_transparent = alpha
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ['TH']); s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .3; return s
def go(name, out, w, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); info = globals()[name](); fundo = name in FUNDOS
    if fundo: s = base(w, w * 16 // 9, spp, name in ('campo', 'relva')); s.render.filepath = f'{out}/{name}.png'; return bpy.ops.render.render(write_still=True)
    s = base(w, w if info != 'fita' else w // 4, spp, True); s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.view_settings.exposure = -.1; world((.93, .96, 1), .75)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in D.objects:
        if o.type in ('MESH', 'CURVE') and o.visible_camera:
            e = o.evaluated_get(dg); me = e.to_mesh(); st = max(1, len(me.vertices) // 300); pts += [e.matrix_world @ me.vertices[i].co for i in range(0, len(me.vertices), st)]; e.to_mesh_clear()
    if info == 'fita': sun((-1, .5, 1.1), 3.1, ang=.08); bpy.ops.mesh.primitive_plane_add(size=120); bpy.context.object.is_shadow_catcher = True; camera_((0, 0, 30), (0, 0, 0), ortho=40)
    else:
        if info == 'parede': d = Vector((0, -1, 0)); luz = Vector((-1, -1.5, 1.35)); y = max(p.y for p in pts) + .02; bpy.ops.mesh.primitive_plane_add(size=80, location=(0, y, 0), rotation=(R(90), 0, 0)); sh = lambda p: p + Vector((1, 1.5, -1.35)) * (y - p.y) / 1.5
        else:
            el, az = (90, 0) if info == 'mesa' else info; d = Vector((math.sin(R(az)) * math.cos(R(el)), -math.cos(R(az)) * math.cos(R(el)), math.sin(R(el)))); luz = Vector((-1, -.25 if el < 60 else .6, 1.25)); z = min(p.z for p in pts); bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, z)); k = min(1, .75); sh = lambda p: p + Vector((1, .25 if el < 60 else -.6, -1.25)) * (p.z - z) / 1.25 * k
        bpy.context.object.is_shadow_catcher = True; sun(luz, 3.1, ang=.09); pts += [sh(p) for p in pts]
        cam = link(D.objects.new('c', D.cameras.new('c'))); cam.data.lens = 85; s.camera = cam; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler() if d.z < .99 else (0, 0, 0); bpy.context.view_layer.update(); loc, _ = cam.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), [x for p in pts for x in p]); cam.location = loc + d * .5
    s.render.filepath = f'{out}/{name.replace("_", "-")}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    for x in {'fundos': FUNDOS, 'pecas': PECAS}.get(sys.argv[4], sys.argv[4:]):
        t = time.time()
        try: go(x, out, w, spp); print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-600:], flush=True)
