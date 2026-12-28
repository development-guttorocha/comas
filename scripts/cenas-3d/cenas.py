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

TODAS = [f'{n}_{i}' for n in ('marca', 'escada', 'torre', 'gaiola', 'novelo', 'relogio', 'papel', 'fosforo') for i in range(1, 6)] + ['lupa', 'tijolos', 'chaves', 'cadeiras']
def go(name, out, side, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; f, _ = globals()[name]()
    s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.adaptive_threshold = .03; c.max_bounces = 6; s.render.film_transparent = True
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = -.1
    wd = D.worlds.new('w'); s.world = wd; wd.use_nodes = True; n = wd.node_tree.nodes; b = n.get('Background') or n.new('ShaderNodeBackground'); b.inputs[0].default_value = (.93, .96, 1, 1); b.inputs[1].default_value = .75; o = n.get('World Output') or n.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(b.outputs[0], o.inputs[0])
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
