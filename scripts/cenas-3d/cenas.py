"""Cenas 3D do pacote Ideia em Cena, com fundo transparente e sombra (pip install bpy; as texturas de página saem de texturas-livro.cjs e texturas-folhas.cjs, rodados na pasta que contém tex/; webp.py limpa o véu do chão e recorta).

Uso: python cenas.py <pasta de saída> <pasta das texturas> <lado em px> <amostras> <ids...>   (ids "todas" renderiza tudo)
"""
import sys, os, math, random, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../objetos-3d'))
os.environ.setdefault('TH', '4')
from obj import *
TEX = 'tex'
Y = '#e6fa10'; INK = '#15161a'; CREME = '#f5efe2'; LARANJA = '#ee5a2a'; VERM = '#e5261f'; CORAL = '#ff6f4d'

def link(o): bpy.context.collection.objects.link(o); return o
def roots(k): return [o for o in D.objects if o not in k and o.parent is None]
def G(k, *a, **b): return group(roots(k), *a, **b)
def tex(name, rough=.8):
    m = mat('#ffffff', rough); n = m.node_tree.nodes; l = m.node_tree.links; t = n.new('ShaderNodeTexImage'); t.image = D.images.load(f'{TEX}/{name}.png'); t.extension = 'EXTEND'; l.new(t.outputs[0], n.get('Principled BSDF').inputs['Base Color']); return m
def mesh(vs, f, m, smooth=True, name='m'):
    me = D.meshes.new(name); me.from_pydata(vs, [], f); return fin(link(D.objects.new(name, me)), m, 0, smooth)

# ------------------------------------------------------------------ marca-texto
def zz(u): return .34 * (1 - math.exp(-u * 9)) * (1 - .45 * u ** 1.6) + .02
def openbook(l, r, W=2.5, H=3.5, cover=INK):
    N = 40
    for s, t in ((-1, l), (1, r)):
        vs = []; uv = []; f = []
        for i in range(N + 1):
            u = (i / N) ** 1.5
            for y in (0, 1): vs.append((s * u * W, (y - .5) * H, zz(u))); uv.append((1 - u if s < 0 else u, y))
        for i in range(N):
            a = i * 2; f.append((a, a + 2, a + 3, a + 1) if s > 0 else (a + 1, a + 3, a + 2, a))
        o = mesh(vs, f, tex(t, .75)); me = o.data; L = me.uv_layers.new()
        for p in me.polygons:
            for li in p.loop_indices: L.data[li].uv = uv[me.loops[li].vertex_index]
        vs = []; f = []
        for i in range(N + 1):
            u = (i / N) ** 1.5
            for y in (0, 1): vs += [(s * u * W * .998, (y - .5) * H * .997, zz(u) - .006), (s * u * W, (y - .5) * H, 0)]
        for i in range(N):
            a = i * 4; f += [(a, a + 1, a + 5, a + 4), (a + 2, a + 6, a + 7, a + 3)]
        a = N * 4; f.append((a, a + 1, a + 3, a + 2)); mesh(vs, f, mat('#ece4d2', .9), False)
        box(s * (W + .09) / 2, 0, -.035, W + .09, H + .18, .07, mat(cover, .5, bump=.1), .02)
def capm(loc=(0, 0, 0), rot=(0, 0, 0)):
    k = new(); b = mat(Y, .28, coat=.6); lathe([(.3, 0), (.355, 0), (.355, .06), (.345, .1), (.335, 1.0), (.3, 1.12), (0, 1.14)], b); box(.37, 0, .56, .07, .16, 1.0, b, .03); return G(k, loc, rot)
def marker(open_=True, L=3.0):
    k = new(); b = mat(Y, .28, coat=.6); d = mat(INK, .35, coat=.3)
    lathe([(0, -L/2), (.27, -L/2), (.31, -L/2+.05), (.33, -L/2+.3), (.33, L/2-.9), (.31, L/2-.86)], b)
    lathe([(.31, L/2-.88), (.3, L/2-.8), (.29, L/2-.45), (.2, L/2-.12), (.17, L/2-.02), (0, L/2-.02)], d)
    lathe([(.3315, -L/2+.62), (.334, -L/2+.62), (.334, L/2-1.2), (.3315, L/2-1.2)], d); lathe([(.336, -L/2+1.0), (.3375, -L/2+1.0), (.3375, -L/2+1.12), (.336, -L/2+1.12)], b)
    if open_: poly([[(-.12, 0), (.12, 0), (.12, .2), (-.12, .36)]], .055, mat('#dff000', .95), .02, (0, 0, L/2-.04), (90, 0, 0))
    else: capm((0, 0, L/2-.86))
    return G(k)
def lie(g, x, y, az, z=.34): g.location = (x, y, z); g.rotation_euler = (R(90), 0, R(az)); return g
def sheet(t='folha', loc=(0, 0, 0), rz=6):
    vs = []; f = []; uv = []; n = 24
    for j in range(n + 1):
        for i in range(n + 1):
            x = (i/n - .5) * 3.6; y = (j/n - .5) * 5.04; vs.append((x, y, .02 + .25 * max(0, (x + y * .5 - 2.0) / 1.2) ** 2)); uv.append((i/n, j/n))
    for j in range(n):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1))
    o = mesh(vs, f, tex(t)); me = o.data; L = me.uv_layers.new()
    for p in me.polygons:
        for li in p.loop_indices: L.data[li].uv = uv[me.loops[li].vertex_index]
    o.location = loc; o.rotation_euler = (0, 0, R(rz)); return o
def marca_1():
    k = new(); openbook('all_l', 'all_r'); G(k, (.1, -.1, .08), (0, 0, -12)); lie(marker(), .95, -1.15, 62, .72)
    return ((0, -7, 10.6), (0, 0, 0))
def marca_2():
    k = new(); box(0, 0, .5, 3.3, 4.5, .86, mat('#f0f24a', .9, bump=.3, bscale=30), 0)
    c = lambda: mat(INK, .45, bump=.08); box(-.02, 0, .97, 3.5, 4.66, .09, c(), .03); box(-.02, 0, .04, 3.5, 4.66, .09, c(), .03); box(-1.72, 0, .5, .1, 4.66, .98, c(), .04); G(k, (0, .55, 0), (0, 0, 24))
    bl = []; random.seed(8)
    for i in range(48):
        a = i/48*2*math.pi; r = 1 + .16*math.sin(3*a+1) + .1*math.sin(5*a) + .05*random.random(); bl.append((2.9*r*math.cos(a), 2.0*r*math.sin(a)))
    poly([bl], .012, mat(Y, .08, coat=1), .02, (.9, -1.35, .012), (0, 0, 24), True); lie(marker(False), .25, .35, 70, 1.36)
    return ((0, -9.4, 8.6), (0, 0, 0))
def marca_3():
    sheet(); lie(group(pencil(3.0, mat('#1b1c20', .35, coat=.5))), 1.75, -2.35, -112, .1); lie(marker(False), 2.45, .75, -14)
    return ((0, -5.4, 12), (0, 0, 0))
def marca_4():
    k = new(); openbook('none_l', 'one_r'); G(k, (-1.0, -.35, .08), (0, 0, 9)); m = marker(); d = Vector((.62, -.42, .62)).normalized(); t = Vector((1.02, .93, .42)); m.rotation_euler = (-d).to_track_quat('Z', 'Y').to_euler(); m.location = t + d*1.76
    return ((.9, -6.2, 8.2), (0, 0, 0))
def marca_5():
    m = marker(False); m.location = (1.0, 0, 1.5); m.rotation_euler = (0, 0, R(-30)); pts = [(-2.05 + i*.105, -1.2 + .02*math.sin(i*.9)) for i in range(27)]
    poly([[(x, y + .42) for x, y in pts] + [(x, y - .42) for x, y in pts[::-1]]], .002, mat(Y, .5), 0, (0, 0, .004)); return ((0, -13, 3.4), (0, 0, 1.4))

# ------------------------------------------------------------------ escada
def steps(gap=True, cream=False):
    w = .95; h = .62
    for i in range(7):
        if i == 3 and gap: continue
        box(-2.9 + i*w, 1.2, (i+1)*h/2, w, 2.6, (i+1)*h, mat(CREME if i == 3 and cream else LARANJA, .75), .015)
def ball(x, y, z, r=.36): return sph(x, y, z + r, r, mat(CREME, .25, coat=.6))
E_CAM = ((-1.8, -16, 6.2), (0, 0, 0))
def escada_1(): steps(); ball(-1.02, .55, 1.86); return E_CAM
def escada_2(): steps(); ball(-.05, .2, 0); return E_CAM
def escada_3():
    box(0, 0, 1.24, .95, 2.6, 2.48, mat(CREME, .7), .015); box(1.5, .4, .31, .95, 2.6, .62, mat(LARANJA, .75), .015); ball(-1.5, -.5, 0, .42); return ((-6, -15, 7.5), (0, 0, 0))
def escada_4(): steps(); box(-.05, 1.2, 3.6, .95, 2.6, 2.48, mat(CREME, .7), .015); ball(-1.02, .55, 1.86); return E_CAM
def escada_5(): steps(False, True); ball(2.8, .75, 4.34); return E_CAM

# ------------------------------------------------------------------ torre de papel
def pile(h, x=0, y=0, seed=5, w=1.5, d=2.0, z=0):
    random.seed(seed); a = mat('#f4efe3', .85); b = mat('#e6decb', .85)
    top = z + h
    while z < top:
        t = random.uniform(.05, .16); box(x + random.uniform(-.05, .05) + .05*math.sin(z*1.3), y + random.uniform(-.05, .05), z + t/2, w, d, t*.93, random.choice((a, a, b)), .008, (0, 0, random.uniform(-3.5, 3.5))); z += t
    return z
def chair(x=0, y=0, z=0, rz=-28, c='#ff5a36', s=1):
    k = new(); r = mat(c, .4, coat=.3); box(0, 0, .62, .86, .82, .08, r, .03)
    for px in (-.37, .37):
        for py in (-.35, .35): box(px, py, .3, .07, .07, .6, r, .015)
        box(px, .37, 1.1, .07, .07, .95, r, .015)
    box(0, .37, 1.42, .8, .06, .3, r, .02); box(0, .37, 1.05, .8, .06, .12, r, .02); return G(k, (x, y, z), (0, 0, rz), s)
def torre_1(): z = pile(5.4); chair(.05, -.05, z); return ((-2.4, -17, 5.0), (0, 0, 0))
def torre_2():
    for i, h in enumerate((1.5, 1.2, 1.6, 1.1)): pile(h, -3.15 + i*2.1, 0, i + 2)
    return ((-2.4, -17, 7), (0, 0, 0))
def torre_3():
    pile(.35, 0, 0, 3, 2.1, 2.9); sheet('capa', (0, 0, 0), 0).scale = (.58, .57, 1); D.objects[-1]
    o = [x for x in D.objects if x.data and x.data.materials and any(n.type == 'TEX_IMAGE' for n in x.data.materials[0].node_tree.nodes)][0]; o.location = (0, 0, .40)
    box(0, 1.36, .43, .7, .22, .12, mat('#ff5a36', .35, .2, coat=.5), .03); lie(group(pencil(2.6, mat('#ff5a36', .35, coat=.5))), 1.55, -.4, -14, .1); return ((-1.2, -8, 9), (0, 0, 0))
def torre_4():
    for i, h in enumerate((.6, 1.25, 1.9, 2.55)): z = pile(h, -2.35 + i*1.56, 0, i + 2)
    chair(-2.35 + 3*1.56, 0, z, -20); return ((-3.0, -17, 6), (0, 0, 0))
def torre_5(): chair(0, 0, 0, -30, s=1); pile(.5, 1.6, .3, 4, 1.0, 1.35); return ((-2.4, -14, 5), (0, 0, 0))

# ------------------------------------------------------------------ gaiola
def cage(door=False):
    g = mat('#1c1a20', .3, .6); r = 1.75; h = 2.6; cyl(0, 0, .12, r + .14, .2, g, .04)
    for i in range(20):
        a = 2*math.pi*i/20 + .157
        if door and i in (13, 14, 15, 16): 
            x, y = r*math.cos(a), r*math.sin(a); tube([(x, y, h), (x*.98, y*.98, h+.7), (x*.72, y*.72, h+1.35), (x*.3, y*.3, h+1.72), (0, 0, h+1.78)], .032, g); continue
        x, y = r*math.cos(a), r*math.sin(a); tube([(x, y, .2), (x, y, 1.2), (x, y, h), (x*.98, y*.98, h+.7), (x*.72, y*.72, h+1.35), (x*.3, y*.3, h+1.72), (0, 0, h+1.78)], .032, g)
    tor(0, 0, h, r, .045, g)
    if not door: tor(0, 0, 1.35, r, .035, g)
    else:
        k = new(); w = 1.7
        for i in range(5): tube([(i*w/4, 0, 0), (i*w/4, 0, 1.2), (i*w/4, 0, 2.3)], .032, g)
        for z in (0, 1.15, 2.3): tube([(0, 0, z), (w/2, 0, z), (w, 0, z)], .04, g)
        a = 2*math.pi*16.6/20 + .157; G(k, (r*math.cos(a), r*math.sin(a), .25), (0, 0, -62))
    tor(0, 0, h+2.05, .25, .05, g, (90, 0, 0)); sph(0, 0, h+1.8, .12, g)
def bubble(x=0, y=0, z=1.95, c=VERM, s=1, dots=3, flip=1, rz=0, dot='#fff6ea'):
    k = new(); b = mat(c, .25, coat=.7); poly([rrect(2.35, 1.5, .62, 10)], .24, b, .09, (0, 0, 0), (90, 0, 0)); poly([[(-.75*flip, 0), (-.05*flip, 0), (-.72*flip, -.62)]], .24, b, .07, (0, 0, -.65), (90, 0, 0))
    for i in range(dots): sph((i - (dots-1)/2)*.6, -.36, 0, .17, mat(dot, .3, coat=.5), (1, .5, 1))
    return G(k, (x, y, z), (0, 0, rz), s)
def gaiola_1(): cage(); bubble(); return ((-2.2, -16, 4.6), (0, 0, 0))
def gaiola_2(): cage(True); bubble(rz=-6); return ((-2.2, -16, 4.6), (0, 0, 0))
def gaiola_3(): cage(True); bubble(-2.7, -1.6, .98, s=.72, dots=1, rz=-10); return ((-1.4, -16, 4.6), (0, 0, 0))
def gaiola_4(): bubble(-1.25, 0, 2.75, s=1.05, rz=-6); bubble(1.35, -.5, 1.32, '#1c1a20', .95, 2, -1, 6); return ((-1.4, -15, 3.4), (0, 0, 0))
def gaiola_5(): cage(True); bubble(.1, 0, 6.05, s=.86, dots=3, rz=-8); return ((-2.2, -17, 5.6), (0, 0, 0))

# ------------------------------------------------------------------ novelo
CORD = lambda: mat(CORAL, .55, bump=.12, bscale=30)
def knot(seed, R0, n, z=0, r=.13, start=None, end=None):
    random.seed(seed); P = [start] if start else []
    for i in range(n):
        a = i*2.4 + random.uniform(-.5, .5); b = random.uniform(-1.1, 1.1); q = R0*random.uniform(.72, 1.0); P.append((q*math.cos(a)*math.cos(b), q*math.sin(a)*math.cos(b), z + R0 + q*math.sin(b)*.9))
    if end: P += end
    return tube(P, r, CORD())
def novelo_1(): knot(4, 2.0, 70, 0, .13, (-3.1, -1.0, .14), [(1.9, -1.6, .3), (2.5, -1.4, .14), (3.2, -1.8, .14)]); return ((-1, -14, 6), (0, 0, 0))
def novelo_2(): knot(9, 1.6, 48, 0, .13, None, [(1.4, -1.0, .4), (2.0, -.9, .14), (2.6, -.9, .14), (3.6, -.9, .14), (4.6, -.9, .14)]); return ((-1, -14, 6), (0, 0, 0))
def novelo_3():
    P = [(-4.2, 0, .14)]
    for c in (-2.4, 0, 2.4):
        for i in range(9): a = -math.pi/2 + i*2*math.pi/8; P.append((c + .85*math.cos(a) + (i-4)*.09, .85*math.sin(a) + .85, .14 + (.26 if 3 < i < 6 else 0) + i*.02))
    P.append((4.2, 0, .14)); tube(P, .13, CORD()); return ((-1, -12, 9), (0, 0, 0))
def novelo_4():
    P = []
    for i in range(120): a = i*.32; q = .5 + i*.0165; P.append((q*math.cos(a), q*math.sin(a), .14))
    a = 119*.32; q = 2.46; P += [(q*math.cos(a)+.5, q*math.sin(a)-.9, .14), (q*math.cos(a)+1.2, q*math.sin(a)-1.6, .14)]; tube(P, .13, CORD()); return ((-1, -11, 9), (0, 0, 0))
def novelo_5():
    tube([(-3.2, 0, .2), (-2, 0, .2), (0, 0, .2), (1.5, 0, .2), (2.6, 0, .2)], .19, CORD()); cyl(3.0, 0, 1.5, .05, 3.0, mat('#f5efe2', .4, coat=.4), .01); cyl(3.0, 0, .06, .42, .12, mat('#f5efe2', .4, coat=.4), .03)
    vs = []; f = []
    for i in range(21):
        u = i/20
        for v in (0, 1): vs.append((3.05 + u*1.7, .12*math.sin(u*6), 2.95 - v*1.05 - u*.02))
    for i in range(20): a = i*2; f.append((a, a+1, a+3, a+2))
    o = mesh(vs, f, mat(CORAL, .7)); x = o.modifiers.new('s', 'SOLIDIFY'); x.thickness = .03; return ((-1.5, -14, 4.6), (0, 0, 0))

# ------------------------------------------------------------------ relógio em fatias
def wedge(a0, a1, r, h, m, top, x=0, y=0, z=0, bev=.03):
    n = max(3, int((a1-a0)/4)); P = [(0, 0)] + [(r*math.cos(R(a0+(a1-a0)*i/n)), r*math.sin(R(a0+(a1-a0)*i/n))) for i in range(n+1)]
    if a1 - a0 >= 359.9: P = P[1:-1]
    k = new(); poly([P], h/2, m, bev, (0, 0, h/2)); q = [(px*.965, py*.965) for px, py in P]; 
    if a1 - a0 < 359.9:
        c = R((a0+a1)/2); q = [(px + .06*math.cos(c), py + .06*math.sin(c)) for px, py in q]
    poly([q], .012, top, .01, (0, 0, h + bev + .012)); return roots(k)
def face(h, skip=()):
    ink = mat(INK, .4)
    for i in range(12):
        a = 90 - i*30
        if i in skip: continue
        L = .34 if i % 3 == 0 else .2; q = 2.0 - L/2; box(q*math.cos(R(a)), q*math.sin(R(a)), h + .07, L, .075, .03, ink, .01, (0, 0, a))
def hands(h, hr=10, mn=2):
    ink = mat(INK, .35, coat=.4); t = lambda L, a, z, w: box(L/2*math.cos(R(a)), L/2*math.sin(R(a)), z, L, w, .05, ink, .02, (0, 0, a)); t(1.15, 90-hr*30, h+.12, .12); t(1.65, 90-mn*30, h+.17, .09); cyl(0, 0, h+.15, .14, .16, mat('#d8333a', .3, coat=.6), .02)
MASSA = lambda: mat('#e79a8c', .6); TOPO = lambda: mat('#fbf2e4', .5, coat=.2); FATIA = lambda: mat('#ffc94d', .5, coat=.3)
R_CAM = ((-1.2, -9.5, 9.5), (0, 0, 0))
def relogio_1(): wedge(0, 360, 2.25, .7, MASSA(), TOPO()); face(.7); hands(.7); return R_CAM
def relogio_2():
    wedge(30, 360, 2.25, .7, MASSA(), TOPO()); face(.7, (2,3)); hands(.7, 10, 7); k = new(); wedge(0, 30, 2.25, .7, MASSA(), FATIA()); G(k, (1.35, .15, 0), (0, 0, -3)); return R_CAM
def relogio_3():
    c = mat('#ffffff', .15, coat=.8); lathe([(0, .02), (1.2, .02), (1.35, .06), (1.95, .2), (1.98, .24), (1.9, .25), (1.3, .12), (0, .1)], c); k = new(); wedge(-15, 15, 2.25, .7, MASSA(), FATIA()); G(k, (-1.15, .15, .12), (0, 0, 14))
    s = mat('#d9d9de', .18, 1); k = new(); box(0, -.7, .05, .13, 1.7, .06, s, .03); box(0, .3, .05, .4, .4, .06, s, .05)
    for i in range(4): box(-.15+i*.1, .72, .05, .05, .55, .05, s, .02)
    G(k, (2.55, -.1, 0), (0, 0, -8)); return R_CAM
def relogio_4():
    for i in range(5): k = new(); wedge(-15, 15, 1.9, .6, MASSA(), FATIA() if i < 3 else TOPO()); G(k, (-2.7 + i*1.35, -.9, 0), (0, 0, 90))
    return ((-1.2, -9, 8.4), (0, 0, 0))
def relogio_5(): wedge(30, 360, 2.25, .7, MASSA(), TOPO()); wedge(0, 30, 2.25, .7, MASSA(), FATIA()); face(.7); hands(.7, 9, 3); return R_CAM

# ------------------------------------------------------------------ papel amassado
PAPEL = lambda: mat('#fbfaf6', .85)
def crumple(x, y, r, seed):
    from mathutils import noise
    random.seed(seed); off = Vector((seed*3.7, seed*1.3, seed*2.1)); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1); o = bpy.context.object
    for v in o.data.vertices:
        d = v.co.normalized(); a, _ = noise.voronoi(d*1.9 + off); b, _ = noise.voronoi(d*4.6 + off); q = 1.05 - .42*min(.6, a[1]-a[0]) - .17*min(.6, b[1]-b[0]) + .1*noise.noise(d*2 + off); v.co = d*q
    fin(o, PAPEL(), 0, False); o.scale = (r, r, r*.94); o.rotation_euler = (seed, seed*2, seed*3); o.location = (x, y, r*.86); return o
def crumpled_sheet(amp=.5, W=3.4, H=4.4, rz=10, dome=0):
    from mathutils import noise
    n = 90; vs = []; f = []
    for j in range(n+1):
        for i in range(n+1):
            x = (i/n-.5)*W; y = (j/n-.5)*H; p = Vector((x*.8, y*.8, 3.1)); a, _ = noise.voronoi(p); b, _ = noise.voronoi(p*2.3); e = max(0, abs(x)/(W/2)-.55)+max(0, abs(y)/(H/2)-.6)
            vs.append((x*(1-.12*amp), y*(1-.12*amp), .06 + amp*(.75*(.7-min(.7, a[1]-a[0])) + .3*(.7-min(.7, b[1]-b[0]))) + dome*e*e*2))
    for j in range(n):
        for i in range(n): a = j*(n+1)+i; f.append((a, a+1, a+n+2, a+n+1))
    o = mesh(vs, f, PAPEL(), False); o.rotation_euler = (0, 0, R(rz)); x = o.modifiers.new('s', 'SOLIDIFY'); x.thickness = .012; return o
def plane(loc=(0, 0, 0), rot=(0, 0, 0), s=1):
    n = (0, 3.0, .35); vs = [n, (0, -1.6, -.55), (-.16, -1.6, .42), (.16, -1.6, .42), (-1.75, -1.6, .62), (1.75, -1.6, .62)]
    o = mesh(vs, [(0, 1, 2), (0, 3, 1), (0, 2, 4), (0, 5, 3)], PAPEL(), False); x = o.modifiers.new('s', 'SOLIDIFY'); x.thickness = .02; o.location = loc; o.rotation_euler = [R(a) for a in rot]; o.scale = (s, s, s); return o
def papel_1():
    for x, y, r, q in ((-1.7, .3, .95, 1), (.3, .9, 1.05, 2), (1.9, .1, .85, 3), (-.5, -1.0, .78, 4), (1.0, -1.35, .62, 5), (-2.6, -1.1, .55, 6)): crumple(x, y, r, q)
    crumple(.0, .35, .9, 7).location.z = 2.05; return ((-1.5, -14, 7), (0, 0, 0))
def papel_2(): crumple(0, 0, 1.4, 2); return ((-1.5, -14, 6), (0, 0, 0))
def papel_3(): crumpled_sheet(.75, dome=.5); lie(group(pencil(2.8, mat('#ff6f4d', .35, coat=.5))), 2.3, -.9, -18, .1); return ((-1, -9, 11), (0, 0, 0))
def papel_4(): plane((0, 0, .6), (0, 0, -38), 1.1); return ((-1.5, -11, 7.5), (0, 0, 0))
def papel_5():
    for x, y, r, q in ((-2.3, .2, .6, 1), (-1.3, -.5, .5, 4), (-3.1, -.6, .42, 5)): crumple(x, y, r, q)
    plane((1.0, .2, 3.1), (24, -14, -62), .95); return ((-1.5, -15, 5), (0, 0, 0))

# ------------------------------------------------------------------ fósforos
def match(x, y=0, burnt=False, flame=False, half=False, L=2.7):
    random.seed(int(x*10)+3); w = mat('#e3c08e', .7); k = mat('#1a1615', .9, bump=.5, bscale=12); z = L*(.45 if half else 1)
    if burnt:
        tube([(x, y, 0), (x, y, L*.35), (x+.03, y, L*.5)], .085, w); tube([(x+.03, y, L*.48), (x+.07, y, L*.7), (x+.24*random.choice((-1, 1)), y, L*.93)], .075, k); sph(x+.24*random.choice((-1, 1))*0+.1, y, L*.94, .0001, k)
    else:
        box(x, y, L/2, .16, .16, L, w, .01); sph(x, y, L+.02, .17, mat('#d92b1f', .7, bump=.25, bscale=30), (1, 1, 1.45))
    if flame: lathe([(0, 0), (.16, .1), (.26, .32), (.22, .62), (.1, .95), (0, 1.25)], mat('#ff9a1f', .5, emit=3.2), (x, y, L-.05), sub=1); lathe([(0, .08), (.1, .18), (.13, .36), (.06, .62), (0, .75)], mat('#fff0b0', .5, emit=6), (x, y-.2, L-.02), sub=1)
F_CAM = ((-2.0, -15, 4.2), (0, 0, 0))
def fosforo_1():
    for i in range(7): match(-2.7 + i*.9, flame=i == 0)
    return F_CAM
def fosforo_2():
    for i in range(7): match(-2.7 + i*.9, burnt=True)
    return F_CAM
def fosforo_3():
    for i in range(7): match(-2.7 + i*.9, y=-1.5 if i == 3 else 0, burnt=i < 3)
    return F_CAM
def fosforo_4(): match(0); return F_CAM
def fosforo_5():
    k = new(); c = mat('#d92b1f', .6); box(0, 0, .45, 3.4, 2.0, .9, c, .02); box(0, -1.005, .45, 3.3, .02, .6, mat('#3a2a26', .95, bump=.6, bscale=50), 0); box(0, 0, .905, 2.6, 1.3, .01, mat(CREME, .7), 0); box(.95, 0, .42, 3.3, 1.86, .7, mat('#efe3cc', .8), .01); G(k, (0, .4, 0), (0, 0, -14))
    for i, a in enumerate((78, 96, 70)): k2 = new(); match(0); g = G(k2); lie(g, -.2+i*.75, -1.75-i*.2, a, .1)
    return ((-1.5, -11, 7), (0, 0, 0))

# ------------------------------------------------------------------ cenas soltas
def lupa():
    sheet('lupa', rz=-5); m = mat(INK, .3, coat=.5); k = new(); tor(0, 0, 0, 1.12, .11, m)
    n = 64; vs = [(1.08*math.cos(2*math.pi*i/n), 1.08*math.sin(2*math.pi*i/n), 0) for i in range(n)]; o = mesh(vs, [tuple(range(n))], tex('lente', .3)); L = o.data.uv_layers.new(); s = math.cos(R(43)); t = math.sin(R(43))
    for li in o.data.polygons[0].loop_indices: x, y, _ = o.data.vertices[o.data.loops[li].vertex_index].co; L.data[li].uv = (.5 + (x*s + y*t)/2.2, .5 + (-x*t + y*s)/2.2)
    cyl(1.95, 0, 0, .15, 1.6, mat(VERM, .3, coat=.6), .04, (0, 90, 0)); cyl(1.2, 0, 0, .12, .3, SAT(), .02, (0, 90, 0)); G(k, (-.45, -.7, .5), (0, 0, -48)); return ((0, -5.4, 12), (0, 0, 0))
def tijolos():
    k = 0; random.seed(2)
    for j in range(4):
        n = 5 if j < 3 else 2
        for i in range(n):
            x = -2.3 + i*1.12 + (.56 if j % 2 else 0); box(x, 0, .27 + j*.54, 1.06, .7, .48, mat(random.choice(('#b9502f', '#c25a36', '#ad4728')), .9, bump=.35, bscale=25), .03)
    box(.72, -.05, 2.35, 1.06, .7, .48, mat('#fff3df', .8, bump=.2, bscale=25), .03, (0, 9, 0)); return ((-3, -14, 5), (0, 0, 0))
def chaves():
    m = SAT(); tor(0, 0, .12, .95, .05, m); random.seed(6)
    for i in range(9):
        a = -90 + (i-4)*24; red = i == 4; c = mat(VERM, .3, coat=.6) if red else mat(random.choice(('#c9a65a', '#b9b9be', '#a98345')), .28, 1); k = new()
        O = [(.42*math.cos(R(t)), .42*math.sin(R(t))) for t in range(0, 360, 10)]; I = [(.15*math.cos(R(t))-.18, .15*math.sin(R(t))) for t in range(0, 360, 15)]; poly([O, I], .035, c, .015, (0, 0, 0), (0, 0, 0), True)
        L = 2.35 if red else random.uniform(1.6, 1.95); poly([[(.36, .09), (L, .09), (L+.09, 0), (L, -.1), (L-.12, -.1), (L-.12, -.32), (L-.28, -.32), (L-.28, -.2), (L-.42, -.2), (L-.42, -.36), (L-.58, -.36), (L-.58, -.1), (.36, -.1)]], .035, c, .012)
        G(k, (1.1*math.cos(R(a)), 1.1*math.sin(R(a)), .08 + (i % 3)*.09), (0, 0, a))
    return ((-.6, -7, 11), (0, 0, 0))
def cadeiras():
    for j in range(3):
        for i in range(4): red = (i, j) == (2, 1); chair(-2.55 + i*1.7, 1.8 - j*1.9, 0, 180-8, '#ff5a36' if red else '#f3ecdc')
    return ((-5, -13, 9), (0, 0, 0))

# ------------------------------------------------------------------ bonecas de encaixe: a raiva por fora, o que veio antes por dentro
CORES = {'g': ('#a82a1c', '#5e120d', '#e9b04c'), 'm': ('#d08f26', '#7c4710', '#f6e3bd'), 'p': ('#5f86b3', '#274a75', '#f1e2c6')}
PERFIL = [(0, 0), (.86, 0), (.98, .05), (1.1, .4), (1.17, .85), (1.15, 1.25)]
CABECA = [(1.15, 1.25), (1.06, 1.6), (.86, 1.9), (.76, 2.06), (.8, 2.3), (.8, 2.55), (.68, 2.86), (.42, 3.08), (0, 3.16)]
def curva(P, k=7): return suave(P, k)
def petalas(z, n, larg, alt, m, raio, vira=0):
    for i in range(n):
        a = 6.2832*i/n + vira; q = raio(z); sph(math.cos(a)*q, math.sin(a)*q, z, 1, m, (.02, larg, alt), (0, 0, math.degrees(a)))
def raio_em(P):
    C = curva(P)
    def f(z):
        for (r0, z0), (r1, z1) in zip(C, C[1:]):
            if z0 <= z <= z1 and z1 > z0: return r0 + (r1 - r0)*(z - z0)/(z1 - z0)
        return C[-1][0]
    return f
def boneca_baixo(c, aberta=False):
    a, b, d = CORES[c]; m = mat(a, .3, coat=.55); corpo = [(.98, .05), (1.1, .4), (1.17, .85), (1.15, 1.25)]
    lathe([(0, 0), (.9, 0)] + curva(corpo) + ([(1.05, 1.25), (1.02, .8), (.9, .2), (0, .16)] if aberta else [(0, 1.25)]), m)
    lathe([(1.12, 1.15), (1.172, 1.15), (1.168, 1.25), (1.1, 1.25)], mat(b, .35, coat=.4))
    lathe([(.95, .02), (1.0, .05), (1.04, .16), (1.0, .16)], mat(b, .4, coat=.4))
    f = raio_em(corpo); petalas(.66, 14, .085, .24, mat(d, .4, coat=.4), f); petalas(.66, 14, .035, .11, mat(b, .4, coat=.4), lambda z: f(z) + .012); petalas(1.0, 14, .03, .03, mat(d, .4), f, .224)
def boneca_cima(c):
    a, b, d = CORES[c]; lathe([(0, 1.25)] + curva(CABECA), mat(a, .3, coat=.55)); lathe([(1.1, 1.25), (1.168, 1.25), (1.15, 1.34), (1.08, 1.34)], mat(b, .35, coat=.4))
    f = raio_em(CABECA[:5]); petalas(1.55, 14, .03, .03, mat(d, .4), f, .224)
    sph(0, -.155, 2.44, .66, mat(d, .45, coat=.3), (.96, 1, .92)); sph(0, -.2, 2.42, .64, mat('#f3dfc6', .5, coat=.25), (.94, 1, .9))
    t = mat('#2a1a16', .5); y = lambda x, z: -.2 - math.sqrt(max(.001, .64**2 - (x/.94)**2 - ((z-2.42)/.9)**2)) - .003
    def traco(P, r=.013): tube([(x, y(x, z), z) for x, z in P], r, t)
    for s in (-1, 1):
        traco([(s*.1, 2.43), (s*.17, 2.385), (s*.25, 2.375), (s*.33, 2.41)], .017)  # pálpebra fechada
        for q in (.17, .24, .31): traco([(s*q, 2.38), (s*(q + .018), 2.335)], .008)
        traco({'g': [(s*.07, 2.52), (s*.2, 2.58), (s*.35, 2.61)], 'm': [(s*.1, 2.63), (s*.2, 2.62), (s*.34, 2.55)], 'p': [(s*.1, 2.58), (s*.22, 2.6), (s*.35, 2.55)]}[c], .016)
    b0 = mat('#a3281d', .4); sph(0, y(0, 2.15), 2.15, .05, b0, (1.5, .35, .55) if c != 'm' else (.8, .35, .8)); traco([(.0, 2.36), (.03, 2.27), (.0, 2.255)], .009)
def boneca(c, x=0, y=0, s=1, rz=0, z=0): k = new(); boneca_baixo(c); boneca_cima(c); return G(k, (x, y, z), (0, 0, rz), s)
def metade(c, qual, loc, rot=(0, 0, 0), s=1):
    k = new(); boneca_baixo(c, True) if qual == 'baixo' else boneca_cima(c); return G(k, loc, rot, s)
B_CAM = ((-1.6, -15, 4.4), (0, 0, 0))
def boneca_1(): boneca('g', rz=-6); return B_CAM
def boneca_2(): metade('g', 'baixo', (0, 0, 0)); boneca('m', 0, 0, .8, -6, .16); metade('g', 'cima', (2.5, -.3, -1.25), (0, 0, 14)); return B_CAM
def boneca_3(): boneca('g', -2.35, .3, 1, -4); boneca('m', .1, 0, .78, -4); boneca('p', 2.0, -.3, .56, -4); return B_CAM
def boneca_4(): metade('m', 'baixo', (0, 0, 0)); boneca('p', 0, 0, .8, -6, .16); metade('m', 'cima', (-2.3, .5, -1.25), (0, 0, -20)); metade('g', 'baixo', (2.7, 1.0, 0), s=1.15); return B_CAM
def boneca_5(): boneca('g', -1.35, 1.2, 1, 10); boneca('m', 1.0, .9, .8, -14); boneca('p', -.1, -.9, .62, -4); return B_CAM

# ------------------------------------------------------------------ travesseiro com pedras
def travesseiro(loc=(0, 0, 0), rz=0, peso=(), c='#f4eee2'):
    from mathutils import noise
    n = 70; vs = []; f = []
    def ponto(i, j, lado):
        u = i/n*2 - 1; v = j/n*2 - 1; q = (1 - abs(u)**3.2) * (1 - abs(v)**3.2); x = u*2.35*(1 - .1*(1 - v*v)); y = v*1.6*(1 - .1*(1 - u*u))
        h = max(0, q)**.42*.62
        if lado > 0:
            for px, py, pr, pd in peso: h -= pd*math.exp(-((x-px)**2 + (y-py)**2)/(pr*pr))*min(1, q*3)
            h += .05*noise.noise(Vector((x*1.6, y*1.6, 3)))*min(1, q*2) + .035*math.sin(5*math.atan2(y, x) + 2*math.hypot(x, y))*min(1, q*2)*(1.2 if peso else .5)
        return (x, y, .6 + (max(h, -.3) if lado > 0 else -h*.92))
    for lado in (1, -1):
        base = len(vs); vs += [ponto(i, j, lado) for j in range(n+1) for i in range(n+1)]
        for j in range(n):
            for i in range(n): a = base + j*(n+1) + i; F = (a, a+1, a+n+2, a+n+1); f.append(F if lado > 0 else F[::-1])
    o = mesh(vs, f, mat(c, .9, bump=.12, bscale=60)); borda = [(ponto(i, j, 1)) for i, j in [(i, 0) for i in range(0, n, 5)] + [(n, j) for j in range(0, n, 5)] + [(i, n) for i in range(n, 0, -5)] + [(0, j) for j in range(n, 0, -5)]]
    k = [o, tube(borda + borda[:1], .035, mat('#d8c9ae', .8))]; return group(k, loc, (0, 0, rz))
def pedra(x, y, z, r, seed, c='#5b5a60', achat=.72):
    from mathutils import noise
    off = Vector((seed*3.1, seed*1.7, seed*2.3)); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1); o = bpy.context.object
    for v in o.data.vertices:
        d = v.co.normalized(); v.co = d*(1 + .28*noise.noise(d*1.1 + off) + .1*noise.noise(d*2.6 + off))
    fin(o, mat(c, .82, bump=.45, bscale=14), 0, True); o.scale = (r*1.15, r*.95, r*achat); o.rotation_euler = (0, 0, seed*1.3); o.location = (x, y, z + r*achat*.9); return o
CINZAS = ('#5b5a60', '#75727a', '#4a484f', '#8b8782')
T_CAM = ((-2.0, -13, 7.0), (0, 0, 0))
def trav_1():
    travesseiro(rz=-6, peso=((-.7, 0, 1.0, .55), (.85, .1, .9, .5)))
    for i, (x, y, z, r) in enumerate(((-.75, .05, .62, .95), (.95, .15, .66, .82), (.1, -.5, 1.05, .5), (.05, .35, 1.75, .72), (-.35, .1, 2.65, .42))): pedra(x, y, z, r, i+1, CINZAS[i % 4])
    return T_CAM
def etiqueta(x, y, z, rz=-12):
    k = new(); poly([[(-.62, -.34), (.5, -.34), (.72, 0), (.5, .34), (-.62, .34)], [(.44 + .07*math.cos(a/8*6.283), .07*math.sin(a/8*6.283)) for a in range(8)]], .02, mat(CORAL, .6), .008, (0, 0, 0), (0, 0, 0), True); box(-.12, .09, .03, .72, .05, .012, mat('#fff3df', .8), 0); box(-.22, -.09, .03, .52, .05, .012, mat('#fff3df', .8), 0); return G(k, (x, y, z), (0, 0, rz))
def corda(o, c):
    bpy.context.view_layer.update(); inv = o.matrix_world.inverted(); P = []
    for i in range(48):
        a = 6.2832*i/48; d = Vector((.12*math.sin(a), math.cos(a), math.sin(a))); f = Vector(c) + d*6
        ok, h, n, _ = o.ray_cast(inv @ f, (inv.to_3x3() @ -d).normalized())
        if ok: P.append(tuple(o.matrix_world @ h + d*.02))
    tube(P, .032, mat('#efe2c8', .8), True)
def trav_2():
    o = pedra(-.5, .3, 0, 1.35, 3, CINZAS[0]); corda(o, (-.35, .3, .95)); tube([(-.18, -1.02, .35), (.3, -1.35, .06), (.9, -1.5, .04), (1.3, -1.6, .06)], .028, mat('#efe2c8', .8)); etiqueta(1.9, -1.75, .05, 170); return T_CAM
def trav_3():
    for i, (x, y, r) in enumerate(((-2.6, .2, .72), (-1.7, -.5, .5), (-2.0, .9, .55))): pedra(x, y, 0, r, i+1, CINZAS[i % 4])
    pedra(-2.2, .2, 1.0, .5, 7, CINZAS[1]); pedra(1.9, -.2, 0, .5, 5, CORAL); return T_CAM
def trav_4(): travesseiro(rz=-6, peso=((.1, 0, 1.2, .3),)); pedra(3.1, -1.3, 0, .42, 5, CORAL); return T_CAM
def trav_5():
    travesseiro(rz=-6)
    for i, (x, y, r) in enumerate(((3.3, .9, .6), (4.3, .5, .48), (3.75, .75, .4))): pedra(x, y, .82 if i == 2 else 0, r, i+1, CINZAS[i % 4])
    return T_CAM

# ------------------------------------------------------------------ cabeça com fio
PERF = [(-.85, -2.3), (-.82, -1.75), (-.98, -1.25), (-1.38, -.7), (-1.66, -.05), (-1.74, .62), (-1.5, 1.32), (-.95, 1.86), (-.15, 2.1), (.6, 1.98), (1.12, 1.56), (1.34, 1.05), (1.35, .66), (1.3, .36), (1.44, .08), (1.68, -.24), (1.64, -.38), (1.42, -.44), (1.5, -.6), (1.42, -.74), (1.49, -.88), (1.34, -1.02), (1.4, -1.24), (1.24, -1.5), (.86, -1.58), (.45, -1.5), (.3, -1.75), (.36, -2.3)]
def suave(P, k=6, fechado=False):
    out = []; n = len(P)
    for i in range(n - 1):
        a, b, c, d = P[max(0, i-1)], P[i], P[i+1], P[min(n-1, i+2)]
        for j in range(k):
            t = j/k; out.append(tuple(.5*(2*b[q] + (c[q]-a[q])*t + (2*a[q]-5*b[q]+4*c[q]-d[q])*t*t + (3*b[q]-a[q]-3*c[q]+d[q])*t**3) for q in (0, 1)))
    return out + [P[-1]]
def cabeca(c='#f3ead8'):
    vao = [(-.2 + 1.16*math.cos(a/40*6.2832), .62 + 1.08*math.sin(a/40*6.2832)) for a in range(40)]
    k = new(); m = mat(c, .5, coat=.25); poly([suave(PERF), vao], .42, m, .05, (0, 0, 2.3), (90, 0, 0)); poly([vao], .02, mat('#d9ccb3', .8), 0, (0, .4, 2.3), (90, 0, 0)); return G(k)
def fio(P, r=.085): return tube(P, r, CORD())
def bolo(n, R0, seed, extra=()):
    R0 *= 1.32
    random.seed(seed); P = []
    for i in range(n):
        a = i*2.4 + random.uniform(-.5, .5); q = R0*random.uniform(.5, 1); P.append((-.2 + q*math.cos(a), random.uniform(-.42, .2), 2.92 + q*math.sin(a)*.95))
    return fio(P + list(extra))
def espiral(x, y, voltas=4, r0=.16, passo=.2): return [(x + (r0 + passo*a/6.2832)*math.cos(a), y + (r0 + passo*a/6.2832)*math.sin(a), .09) for a in [i*.4 for i in range(int(voltas*6.2832/.4))]]
C_CAM = ((-2.6, -16, 4.2), (0, 0, 0))
def cabeca_1(): cabeca(); bolo(74, .98, 4); return C_CAM
def cabeca_2(): cabeca(); bolo(60, .95, 4, [(-.1, -.7, 2.2), (.5, -.95, 1.2), (1.2, -1.1, .3), (2.0, -1.1, .09), (2.8, -1.0, .09), (3.6, -1.2, .09)]); return C_CAM
def cabeca_3():
    cabeca(); s = espiral(3.1, -.9, 2.2, .3, .26)[::-1]; bolo(24, .85, 9, [(-.1, -.7, 2.2), (.5, -.95, 1.2), (1.2, -1.3, .3), (2.0, -1.6, .09)] + s[::1]); return C_CAM
def cabeca_4(): cabeca(); s = espiral(3.2, -.8, 4.4, .16, .24); fio(s); return C_CAM
def cabeca_5(): cabeca(); fio([(-1.2, -.3, 2.75), (-.85, -.3, 3.1), (-.5, -.3, 2.75), (-.15, -.3, 2.4), (.2, -.3, 2.75), (.5, -.3, 3.1), (.8, -.3, 2.8)], .1); return C_CAM

# ------------------------------------------------------------------ porta no muro
MURO = lambda: mat('#e8d3b4', .85, bump=.12, bscale=18)
def muro(vao=True, W=5.4, H=3.5, w=1.7, h=2.6, e=.55):
    if not vao: box(0, 0, H/2, W, e, H, MURO(), .03); return
    l = (W - w)/2; box(-(w + l)/2, 0, H/2, l, e, H, MURO(), .03); box((w + l)/2, 0, H/2, l, e, H, MURO(), .03); box(0, 0, h + (H-h)/2, w + .02, e, H - h, MURO(), .02)
def folha(ang=0, w=1.62, h=2.54, c='#2f7d6b', lado=1):
    k = new(); m = mat(c, .4, coat=.4); box(w/2, 0, h/2, w, .12, h, m, .02)
    for z0, a in ((.72, .95), (1.84, .95)): box(w/2, -.07, z0, w*.66, .04, a, mat('#27695a', .45, coat=.3), .02)
    if lado: sph(w - .2, -.17, 1.22, .1, mat('#e0b04a', .2, 1)); cyl(w - .2, -.09, 1.22, .05, .12, mat('#e0b04a', .2, 1), .01).rotation_euler = (R(90), 0, 0)
    return G(k, (-.81, -.1, .02), (0, 0, -ang))
def bola(x, y, c=CREME, r=.42): return sph(x, y, r, r, mat(c, .25, coat=.6))
P_CAM = ((-3.2, -15, 5.6), (0, 0, 0))
def porta_1(): muro(False); bola(.9, -1.6, CORAL); return P_CAM
def porta_2(): muro(); folha(); bola(.9, -1.6, CORAL); return P_CAM
def porta_3(): folha(0, 2.2, 3.4); bola(2.1, -1.0, CORAL, .5); return ((-2.2, -13, 3.6), (0, 0, 0))
def porta_4(): muro(); folha(112); bola(1.3, -1.7, CORAL); box(0, -1.0, .03, 1.5, .8, .06, mat('#b4472c', .95, bump=.5, bscale=60), .02); return P_CAM
def porta_5(): muro(); folha(112); bola(.45, -1.75, CORAL); bola(1.6, -2.0, '#8fb3d9', .36); box(0, -1.0, .03, 1.5, .8, .06, mat('#b4472c', .95, bump=.5, bscale=60), .02); return P_CAM


# ------------------------------------------------------------------ Mão de Gente: miçangas
MIC = ['#e9532f', '#f2b632', '#2f7d6b', '#ef9db5', '#2e55c9']
def conta(x, y, z=0, c='#f8f6f1', r=.3, ch=None, rot=(0, 0, 0)):
    """Miçanga achatada de lado ou de frente; com letra, igual às do alfabeto."""
    k = new(); lathe([(0, 0), (.72, 0), (.89, .06), (.98, .18), (1, .33), (.96, .48), (.86, .6), (.73, .66), (0, .66)], mat(c, .2, coat=.8, sub=.1))
    if ch:
        t = D.curves.new('t', 'FONT'); t.body = ch; t.size = 1.45; t.align_x = 'CENTER'; t.extrude = .01; t.offset = .035; o = link(D.objects.new('t', t)); t.materials.append(mat('#17161b', .3)); o.location = (0, -.5, .67)
    return G(k, (x, y, z), rot, r)
def bolinha(x, y, c, r=.2, z=None): return sph(x, y, r if z is None else z, r, mat(c, .2, coat=.8))
def solta(n, seed, rx, ry, evita=0):
    random.seed(seed); feito = []
    while len(feito) < n:
        x, y = random.uniform(-rx, rx), random.uniform(-ry, ry)
        if (x/rx)**2 + (y/ry)**2 > 1 or math.hypot(x, y*1.2) < evita or any(math.hypot(x-a, y-b) < .56 for a, b in feito): continue
        i = len(feito); feito.append((x, y))
        if i % 3: bolinha(x, y, MIC[i % 5], random.uniform(.17, .23))
        else: conta(x, y, 0, ch='MEUSA'[i//3 % 5], r=.29, rot=(0, 0, random.uniform(-50, 50)))
def linha_fio(P, r=.032): return tube([(x, y, z) for x, y, z in P], r, mat('#d9402f', .6))
MI_CAM = ((0, -4.6, 9), (0, 0, 0))
def micanga_1():
    linha_fio([(-3.6, 1.1, .1), (-2.6, 1.6, .15), (-1.5, 1.2, .2), (-.6, 1.5, .2), (.2, 1.1, .1), (.8, 1.5, .05)]); linha_fio([(1.6, .9, .05), (2.2, 1.4, .1), (3.0, 1.0, .1), (3.7, 1.5, .05)])
    for x, y, c in ((-2.6, 1.55, 0), (-2.18, 1.47, 1), (-1.76, 1.3, 3)): bolinha(x, y, MIC[c], .21)
    random.seed(3); pts = [(-2.9, -.3), (-1.7, .1), (-.7, .35), (.35, .1), (1.4, .1), (2.6, -.1), (-2.2, -1.2), (-1.0, -.7), (.2, -.9), (1.2, -.8), (2.2, -1.1), (-.4, -1.8), (.9, -1.9), (-1.5, -2.0)]
    for i, (x, y) in enumerate(pts):
        if i % 2: conta(x, y, 0, ch='MEUSA'[i//2 % 5], r=.33, rot=(0, 0, random.uniform(-60, 60)))
        else: bolinha(x, y, MIC[i//2 % 5], .23)
    return MI_CAM
def micanga_2():
    lathe([(0, .06), (1.6, .06), (2.1, .3), (2.35, .75), (2.45, .75), (2.2, .2), (1.6, 0), (0, 0)], mat('#2f7d6b', .25, coat=.8)); random.seed(5); n = 0
    for z, R0, q in ((.32, 1.7, 26), (.62, 1.35, 18), (.9, .8, 9)):
        for i in range(q):
            a = i*2.39996; r = R0*math.sqrt((i+.5)/q); x, y = r*math.cos(a), r*math.sin(a); n += 1
            if n % 4: bolinha(x, y, MIC[n % 5], .24, z)
            else: conta(x, y, z - .02, ch='MEUSA'[n//4 % 5], r=.33, rot=(random.uniform(-14, 14), random.uniform(-14, 14), random.uniform(-60, 60)))
    bolinha(2.9, -1.2, MIC[0], .24); conta(-2.8, -1.3, ch='U', r=.33, rot=(0, 0, 20)); return ((0, -5.5, 7.5), (0, 0, 0))
def micanga_3():
    P = [(-3.4, -.4, .05), (-2.6, .5, .08), (-1.5, .1, .15), (-.4, .35, .3), (.3, .3, .3)]; linha_fio(P)
    tube([(.3, .3, .3), (1.6, .3, .3), (3.1, .3, .3)], .055, mat('#d9dbe0', .12, 1), taper=[1, .9, .1])
    o = conta(1.0, .3, .3, c=MIC[0], r=.44, rot=(0, 90, 0)); o.location = (.85, .3, .3)
    for i, (x, c) in enumerate(((-1.4, '#f8f6f1'), (-.4, '#f8f6f1'), (.6, '#f8f6f1'))): conta(x, -1.2, ch='MEU'[i], r=.4, rot=(0, 0, (-8, 6, -4)[i]))
    bolinha(1.6, -1.15, MIC[1], .26); bolinha(2.3, -1.2, MIC[4], .26); return MI_CAM
def pulseira(n, total=24, R0=2.0, letras='MEU'):
    pos = lambda i: (R0*1.12*math.cos(-math.pi/2 + (i - total/2 + .5)*2*math.pi/total), R0*.92*math.sin(-math.pi/2 + (i - total/2 + .5)*2*math.pi/total))
    m = total//2; ks = range(total) if n >= total else range(m - n//2, m - n//2 + n)
    for i in ks:
        x, y = pos(i); j = i - (m - 2)
        if 0 <= j < 3: conta(x, y, .02, ch=letras[j], r=.32, rot=(0, 0, (i - m + .5)*360/total*.5))
        else: bolinha(x, y, MIC[i % 5], .255, .26)
    return pos
def micanga_4():
    pos = pulseira(13); a, b = pos(5.4), pos(18.4); linha_fio([(a[0], a[1], .25), (a[0] - .3, a[1] + .8, .2), (a[0] + .4, a[1] + 1.7, .1), (a[0] - .2, a[1] + 2.4, .05)]); linha_fio([(b[0], b[1], .25), (b[0] + .4, b[1] + .7, .2), (b[0] - .1, b[1] + 1.5, .1), (b[0] + .5, b[1] + 2.2, .05)])
    return MI_CAM
def micanga_5(): pulseira(24); return MI_CAM

# ------------------------------------------------------------------ Mão de Gente: estrela cromada
CROMO = lambda: mat('#e9ecf2', .06, 1)
BARRO = lambda c='#c9c2b6': mat(c, .9, bump=.35, bscale=7)
def inflada(contorno, m, alt=.5, loc=(0, 0, 0), rot=(0, 0, 0), s=1, murcha=0):
    """Balão a partir do raio em cada ângulo."""
    n, q = 180, 26; vs = [(0, 0, alt), (0, 0, -alt)]; f = []
    for lado in (1, -1):
        for j in range(1, q + 1):
            u = j/q
            for i in range(n):
                a = 2*math.pi*i/n; r = contorno(a)*math.sin(u*math.pi/2); z = lado*alt*math.cos(u*math.pi/2)**.8*(.72 + .28*contorno(a)); z -= murcha*.12*math.sin(5*a + 3*u)*math.sin(u*math.pi); vs.append((r*math.cos(a), r*math.sin(a), z))
    for l in (0, 1):
        b = 2 + l*n*q
        for i in range(n):
            t = (l, b + i, b + (i+1) % n); f.append(t if l == 0 else t[::-1])
            for j in range(q - 1):
                g = (b + j*n + i, b + (j+1)*n + i, b + (j+1)*n + (i+1) % n, b + j*n + (i+1) % n); f.append(g if l == 0 else g[::-1])
    o = mesh(vs, f, m); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .002; o.location = loc; o.rotation_euler = [R(x) for x in rot]; o.scale = (s, s, s); return o
def cinco(a): t = (a - math.pi/2) % (2*math.pi/5) - math.pi/5; return .56 + .47*(abs(t)/(math.pi/5))**1.45
def quatro(a): t = (a - math.pi/2) % (math.pi/2) - math.pi/4; return .24 + .8*(abs(t)/(math.pi/4))**2.6
def estrela(m, x=0, y=0, z=1.0, s=1, rz=0, alt=.42, incl=82, murcha=0): return inflada(cinco, m, alt, (x, y, z*s), (incl, 0, rz), s, murcha)
CR_CAM = ((-2.4, -14, 5), (0, 0, 0))
def cromo_1():
    for i, x in enumerate((-3.6, -1.95, 1.95, 3.6)): estrela(BARRO(), x, .2, .82, 1, -6)
    estrela(CROMO(), 0, -.5, .84, 1.35, -6); return CR_CAM
def cromo_2():
    estrela(CROMO(), -3.3, 0, .84, 1.3, -6); estrela(BARRO('#b9bcc4'), -.7, .1, .82, 1.05, -6, .3, 78, .5); estrela(BARRO('#c0b9ae'), 1.6, .1, .6, .95, 8, .2, 48, 1); estrela(BARRO(), 3.6, -.3, .16, .9, 20, .13, 4, 1); return CR_CAM
def cromo_3():
    sph(-2.2, .2, .95, 1.0, BARRO('#e9532f'), (1, .95, .92)); estrela(BARRO('#e9532f'), .9, -.2, .84, 1.35, -6)
    for x, y, r in ((-.7, -1.3, .24), (2.6, -1.0, .3), (3.1, -.3, .17)): sph(x, y, r*.9, r, BARRO('#e9532f'), (1.1, 1, .9))
    return CR_CAM
def cromo_4():
    estrela(CROMO(), 0, 0, .84, 2.0, -8, .44)
    for x, y, z, r in ((-2.9, -.6, .42, .42), (2.7, -.8, .3, .3), (3.4, .2, .5, .5), (-3.5, .3, .2, .2)): sph(x, y, z, r, CROMO())
    return CR_CAM
def cromo_5():
    cyl(0, 0, .55, 1.45, 1.1, mat('#e9532f', .6), .05); cyl(0, 0, 1.3, 1.1, .4, mat('#f3e9d6', .6), .04); o = estrela(CROMO(), 0, 0, 0, 1.55, -8, .44); o.location.z = 1.5 + 1.3; return CR_CAM

# ------------------------------------------------------------------ Mão de Gente: abas abertas
def janela(loc=(0, 0, 0), rot=(0, 0, 0), c='#f5efe2', barra='#2e55c9', w=3.2, h=2.3, linhas=3, foco=None):
    """Janela de navegador em pé: a base fica na origem."""
    k = new(); poly([[(x, y + h/2) for x, y in rrect(w, h, .16)]], .07, mat(c, .45, coat=.3), .02, (0, 0, 0), (90, 0, 0)); t = .42
    poly([[(x, y + h - t/2 - .03) for x, y in rrect(w - .06, t, .13)]], .02, mat(barra, .4, coat=.4), .01, (0, -.09, 0), (90, 0, 0))
    for i, q in enumerate(('#e9532f', '#f2b632', '#f5efe2')): sph(-w/2 + .28 + i*.25, -.13, h - t/2 - .03, .08, mat(q, .3, coat=.6))
    for i in range(linhas):
        L = (w - .7)*(1, .82, .55, .9)[i % 4]; poly([[(x - (w - .7 - L)/2, y + h - .85 - i*.36) for x, y in rrect(L, .16, .07)]], .012, mat(foco if foco and i == 1 else '#cfc6b4', .7), .005, (0, -.085, 0), (90, 0, 0))
    return G(k, loc, rot)
def cursor(loc, rot=(90, 0, 0), s=1.0, c='#17161b'):
    P = [(0, 0), (0, -1.5), (.36, -1.18), (.6, -1.72), (.86, -1.6), (.62, -1.08), (1.1, -1.04)]; k = new(); poly([P], .13, mat(c, .2, coat=.8), .06); poly([[(x*1.0 + .0, y) for x, y in P]], .03, mat('#ffffff', .4), .1, (0, 0, 0)); return G(k, loc, rot, s)
AB_CAM = ((-4.2, -15, 4.6), (0, 0, 0)); CORES_AB = ['#2e55c9', '#e9532f', '#2f7d6b', '#f2b632', '#ef9db5']
def abas_1():
    random.seed(4)
    for i in range(9): janela((-1.5 + i*.34 + random.uniform(-.1, .1), 2.6 - i*.62, .02), (random.uniform(-7, 2), random.uniform(-3, 3), random.uniform(-9, 9)), barra=CORES_AB[i % 5], linhas=3)
    cursor((2.3, -3.1, 1.9)); return AB_CAM
def abas_2():
    janela((-1.0, .9, 0), (-2, 0, -4), barra=CORES_AB[2]); janela((.5, -.1, 0), (0, 0, 3), barra=CORES_AB[0])
    for i, (x, y, a) in enumerate(((-3.6, -.6, 24), (3.5, .4, -16))): janela((x, y, .1 + i*.02), (-90, 0, a), barra=CORES_AB[1 + 2*i])
    cursor((-.78, -.6, 2.02), s=.9); return AB_CAM
def abas_3(): janela((-1.9, .3, 0), (0, 0, 10), barra=CORES_AB[1], linhas=4); janela((1.9, 0, 0), (0, 0, -8), barra=CORES_AB[0], linhas=2); return AB_CAM
def abas_4(): janela((0, 0, 0), (0, 0, -4), barra=CORES_AB[1], w=3.9, h=2.9, linhas=4, foco='#f2b632'); cursor((1.0, -.55, 1.5)); return AB_CAM
def abas_5(): janela((-.3, .3, .1), (-90, 0, 14), barra=CORES_AB[2], w=3.4, h=2.5, linhas=2); cursor((.6, -.2, .36), (0, 0, -20), 1.1); return ((-1.5, -8, 8), (0, 0, 0))

# ------------------------------------------------------------------ Mão de Gente: a vitrine
def loja(porta=1.0, toldo=False, luz=0, placa=False, plantas=False):
    """`porta`: quanto da porta de aço está abaixada (1 = fechada)."""
    p = mat('#e9532f', .75, bump=.1); e = .3; W, H, P = 4.4, 3.9, 2.0; v, a = 3.3, 2.55
    box(-(W + v)/4, 0, H/2, (W - v)/2, P, H, p, .03); box((W + v)/4, 0, H/2, (W - v)/2, P, H, p, .03); box(0, 0, a + (H - a)/2, v + .02, P, H - a, p, .02); box(0, P/2 - .1, a/2, v, .2, a, mat('#f3dcae', .8, emit=luz), 0)
    box(0, -.02, H + .08, W + .3, P + .3, .18, mat('#f5efe2', .6), .03); box(0, -.3, .06, W + .5, P + 1.0, .12, mat('#cfc6b4', .8), .02)
    if porta < 1:
        box(-.75, .1, .6, 1.3, .7, .95, mat('#2f7d6b', .5), .03); sph(-.95, 0, 1.32, .25, mat('#f2b632', .25, coat=.7)); cyl(-.4, 0, 1.32, .16, .5, mat('#ef9db5', .3, coat=.6), .03); box(.85, .3, 1.45, 1.2, .5, .08, mat('#f5efe2', .5), .01)
        for i, q in enumerate(('#2e55c9', '#e9532f', '#f5efe2')): cyl(.5 + i*.36, .25, 1.74, .13, .5, mat(q, .3, coat=.6), .03)
        box(.85, .3, .75, 1.2, .5, .08, mat('#f5efe2', .5), .01); sph(.7, .2, 1.0, .22, mat('#e9532f', .3, coat=.6)); sph(1.15, .2, .98, .2, mat('#2f7d6b', .3, coat=.6))
    n = max(1, round(a*porta/.17)) if porta > 0 else 1; ac = mat('#b9bec6', .38, .55)
    for i in range(n): cyl(0, -.8, a - .09 - i*.17, .095, v - .02, ac, .005, (0, 90, 0))
    if porta < 1: box(0, -.8, a - n*.17 - .05, v, .16, .12, mat('#17161b', .4), .02)
    if toldo:
        k = new(); q = 11; l = (W + .1)/q
        for i in range(q): box(-W/2 - .05 + l*(i + .5), -.62, 0, l + .003, 1.35, .07, mat('#f5efe2' if i % 2 else '#2f7d6b', .7), .01); cyl(-W/2 - .05 + l*(i + .5), -1.29, -.02, l/2, .07, mat('#f5efe2' if i % 2 else '#2f7d6b', .7), .005)
        G(k, (0, -.95, 3.1), (24, 0, 0))
    if placa: poly([rrect(2.3, .74, .37)], .06, mat('#f5efe2', .4, coat=.4), .02, (0, -1.06, 3.46), (90, 0, 0)); inflada(cinco, CROMO(), .3, (0, -1.2, 3.46), (90, 0, 0), .3); [sph(x, -1.14, 3.46, .08, mat('#e9532f', .3, coat=.6)) for x in (-.8, -.52, .52, .8)]
    if plantas:
        for x in (-2.75, 2.75):
            lathe([(0, 0), (.3, 0), (.42, .62), (.36, .62), (.3, .55), (0, .55)], mat('#f5efe2', .5), (x, -1.0, .02)); random.seed(int(x*10))
            for i in range(26): t = random.uniform(0, 6.28); r = random.uniform(.05, .45); sph(x + r*math.cos(t), -1.0 + r*math.sin(t), .8 + random.uniform(0, .75)*(1 - r), .17, mat(random.choice(('#2f7d6b', '#3f9179', '#256656')), .6), (1, 1, .8))
VI_CAM = ((-5.4, -15, 4.2), (0, 0, 0))
def vitrine_1(): loja(1); return VI_CAM
def vitrine_2(): loja(.5, luz=.5); return VI_CAM
def vitrine_3(): loja(.06, luz=.6); return VI_CAM
def vitrine_4(): loja(.06, True, .7, True); return VI_CAM
def vitrine_5(): loja(.06, True, .8, True, True); return VI_CAM

# ------------------------------------------------------------------ peças avulsas cromadas
def estrela_cromada(): estrela(CROMO(), 0, 0, 1, 1, -10, .44); return CR_CAM
def brilho_cromado(): inflada(quatro, CROMO(), .26, (0, 0, 1.05), (84, 0, -10)); return CR_CAM
def no_cromado():
    P = [((2 + math.cos(3*t))*math.cos(2*t)*.62, (2 + math.cos(3*t))*math.sin(2*t)*.62, math.sin(3*t)*.62 + 1.0) for t in [i*2*math.pi/60 for i in range(60)]]; tube(P, .38, CROMO(), True); return ((-2, -10, 7), (0, 0, 0))
def onda_cromada(): tube([(-3 + i*.5, .0, 1.1 + .75*math.sin(i*1.05)) for i in range(13)], .3, CROMO()); return CR_CAM
def flor_cromada(): inflada(lambda a: .74 + .26*math.cos(5*(a - math.pi/2)), CROMO(), .4, (0, 0, 1), (82, 0, -10)); sph(0, -.42, 1.06, .24, mat('#f2b632', .25, coat=.7)); return CR_CAM
def cursor_preto(): cursor((0, 0, 1.75)); return AB_CAM
CROMADAS = ('cromo', 'estrela', 'brilho', 'no_', 'onda', 'flor')
AVULSAS = ['estrela_cromada', 'brilho_cromado', 'no_cromado', 'onda_cromada', 'flor_cromada', 'cursor_preto']


TODAS = [f'{n}_{i}' for n in ('marca', 'escada', 'torre', 'gaiola', 'novelo', 'relogio', 'papel', 'fosforo', 'boneca', 'trav', 'cabeca', 'porta', 'micanga', 'cromo', 'abas', 'vitrine') for i in range(1, 6)] + ['lupa', 'tijolos', 'chaves', 'cadeiras']
def go(name, out, side, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; f, _ = globals()[name]()
    s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.adaptive_threshold = .03; c.max_bounces = 6; s.render.film_transparent = True
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = -.1
    wd = D.worlds.new('w'); s.world = wd; wd.use_nodes = True; n = wd.node_tree.nodes; b = n.get('Background') or n.new('ShaderNodeBackground'); b.inputs[0].default_value = (.93, .96, 1, 1); b.inputs[1].default_value = .75; o = n.get('World Output') or n.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(b.outputs[0], o.inputs[0])
    if name.startswith(CROMADAS):  # faixas claras e escuras que só o metal enxerga: sem elas o cromado fica cinza
        N = wd.node_tree; l = N.links; co = n.new('ShaderNodeTexCoord'); w = n.new('ShaderNodeTexWave'); w.bands_direction = 'Z'; w.inputs['Scale'].default_value = .55; w.inputs['Distortion'].default_value = 5; w.inputs['Detail'].default_value = 1; l.new(co.outputs['Generated'], w.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .25; e[0].color = (.02, .025, .04, 1); e[1].position = .62; e[1].color = (1.3, 1.35, 1.5, 1); l.new(w.outputs['Fac'], r.inputs['Fac']); b2 = n.new('ShaderNodeBackground'); l.new(r.outputs[0], b2.inputs[0]); mx = n.new('ShaderNodeMixShader'); lp = n.new('ShaderNodeLightPath'); l.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); l.new(b.outputs[0], mx.inputs[1]); l.new(b2.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0])
    L = D.lights.new('s', 'SUN'); L.energy = 3.1; L.angle = .06; L.color = (1, .95, .88); link(D.objects.new('s', L)).rotation_euler = Vector((-1, -.25, 1.25)).to_track_quat('Z', 'Y').to_euler()
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for ob in D.objects:
        if ob.type in ('MESH', 'CURVE'):
            e = ob.evaluated_get(dg); me = e.to_mesh(); st = max(1, len(me.vertices)//400); pts += [e.matrix_world @ me.vertices[i].co for i in range(0, len(me.vertices), st)]; e.to_mesh_clear()
    pts += [p + Vector((1, .25, -1.25))*max(0, p.z)/1.25*1.45 for p in pts]  # a sombra também entra no quadro
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); ce = (lo+hi)/2
    bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.is_shadow_catcher = True
    cam = link(D.objects.new('c', D.cameras.new('c'))); cam.data.lens = 62; s.camera = cam; d = Vector(f).normalized(); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.render.resolution_x = s.render.resolution_y = side
    bpy.context.view_layer.update(); loc, _ = cam.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), [x for p in pts for x in p]); cam.location = loc + d*.6
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ['TH']); s.render.filepath = f'{out}/{name.replace("_", "-")}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    out, TEX = sys.argv[1:3]; side, spp = int(sys.argv[3]), int(sys.argv[4])
    for x in (TODAS if sys.argv[5] == 'todas' else sys.argv[5:]):
        t = time.time()
        try: go(x, out, side, spp); print('OK', x, round(time.time()-t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-500:], flush=True)
