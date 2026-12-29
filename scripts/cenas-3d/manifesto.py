"""Cenas de página inteira do nicho Manifesto e causas (cena-manifesto-1 a 5), feitas com os objetos de luta.py.

Uso: python manifesto.py <pasta de saída> <largura em px> <amostras> <ids...>   ids: punhos bandeiras predios trigal noite
"""
import math, os, random, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../objetos-3d'))
import luta
from luta import *

def master(name, build):
    """Guarda um objeto numa coleção fora da cena, para repetir sem pesar."""
    k = new(); build(); col = D.collections.new(name)
    for o in [o for o in D.objects if o not in k]:
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o)
    return col
def put(col, loc, rot=(0, 0, 0), s=1):
    e = D.objects.new('i', None); e.instance_type = 'COLLECTION'; e.instance_collection = col; bpy.context.collection.objects.link(e)
    e.location = loc; e.rotation_euler = [R(a) for a in rot]; e.scale = (s, s, s); return e
def sky(low, high, k=1.0, mid=.5):
    w = D.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; n.clear()
    co = n.new('ShaderNodeTexCoord'); se = n.new('ShaderNodeSeparateXYZ'); ra = n.new('ShaderNodeValToRGB'); bg = n.new('ShaderNodeBackground'); o = n.new('ShaderNodeOutputWorld')
    ra.color_ramp.elements[0].color = srgb(low); ra.color_ramp.elements[1].color = srgb(high); ra.color_ramp.elements[0].position = .02; ra.color_ramp.elements[1].position = mid
    l.new(co.outputs['Generated'], se.inputs[0]); l.new(se.outputs['Z'], ra.inputs[0]); l.new(ra.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = k; l.new(bg.outputs[0], o.inputs[0])
def sun(rot, e, col, ang=3):
    L = D.lights.new('s', 'SUN'); L.energy = e; L.color = col; L.angle = R(ang); o = D.objects.new('s', L); bpy.context.collection.objects.link(o); o.rotation_euler = [R(a) for a in rot]
def look(pos, at, lens, focus=None, f=2.8):
    c = D.objects.new('cam', D.cameras.new('cam')); bpy.context.collection.objects.link(c); bpy.context.scene.camera = c; c.location = pos
    c.rotation_euler = (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lens
    if focus: c.data.dof.use_dof = True; c.data.dof.focus_distance = focus; c.data.dof.aperture_fstop = f

def punhos():
    random.seed(11); tons = (('#5b3626', '#8a5a44', '#f1d48a'), ('#8d5a3d', '#b88468', RUBRO), ('#c08a68', '#d3a68c', '#2b2b30'), ('#3f271d', '#6e4736', '#e8e0cf'), ('#d9a684', '#e4bda3', RUBRO))
    M = [master(f'p{i}', lambda t=t: (luta.punho(*t), cyl(.03, .14, -5, .6, 4.1, mat(t[0], .5, sub=.1), .01))) for i, t in enumerate(tons)]
    for r in range(7):
        for i in range(-6 - r, 7 + r):
            put(M[(i * 3 + r * 2) % 5], (i * 1.95 + random.uniform(-.4, .4) + (r % 2) * .9, r * 2.7, random.uniform(-.8, .7) - .1 * r), (random.uniform(-6, 8), random.uniform(-13, 13), random.uniform(-30, 30)), random.uniform(.88, 1.08))
    sky('#ffb27a', '#7d2b1c', 1.0, .7); sun((62, 0, 30), 4.2, (1, .82, .62)); look((0, -13, -.9), (0, 4, 2.0), 50, 14, 1.6)
def bandeiras():
    random.seed(5); M = []
    for i, c in enumerate((RUBRO, '#d6402a', '#f0dfb4', '#7c1512')):
        luta.RUBRO = c; M.append(master(f'b{i}', lambda: (luta.bandeira(), cyl(-1.6, 0, -5, .07, 5, wood(), .01))))
    luta.RUBRO = RUBRO
    for r in range(6):
        for i in range(-3 - r, 4 + r): put(M[(i * 2 + r) % 4], (i * 2.7 + random.uniform(-.6, .6) + (r % 2) * 1.3, r * 3, random.uniform(-.9, 1.1) + .12 * r), (random.uniform(-8, 8), random.uniform(-10, 14), random.uniform(-24, 24)), random.uniform(.9, 1.15))
    sky('#ffd9a6', '#3f6f9c', 1.0, .7); sun((58, 0, 28), 4.4, (1, .88, .7)); look((0, -14, -1.6), (0, 3, 1.9), 48, 15, 1.8)
def _janelas(x, y, w, n, h, m, rng):
    luzes = [mat(c, .5, emit=e) for c, e in (('#ffc56b', 2.2), ('#ffdf9e', 1.6), ('#20242e', 0), ('#171a22', 0), ('#2a2f3a', 0), ('#f29a4a', 1.6))]
    box(x, y, h / 2, w, 3, h, m, .02); fl = int(h / 1.15)
    for j in range(fl):
        for i in range(n):
            px = x - w / 2 + (i + .5) * w / n; z = .7 + j * 1.15
            box(px, y - 1.5, z, w / n * .52, .06, .62, rng.choice(luzes), .0); box(px, y - 1.56, z - .37, w / n * .66, .16, .07, m, .01)
            if rng.random() < .3: box(px, y - 1.62, z - .2, w / n * .6, .22, .3, mat('#6d6a66', .6), .01)
def predios():
    rng = random.Random(3); M = []
    for i, c in enumerate(('#8a5140', '#a88468', '#5d5f66', '#9a9184')): M.append(master(f'e{i}', lambda i=i, c=c: _janelas(0, 0, (3.4, 4.2, 5, 4.2)[i], (3, 4, 5, 4)[i], 11, mat(c, .9, bump=.3, bscale=30), rng)))
    W = (3.4, 4.2, 5, 4.2)
    for r in range(3):
        x = -11 - r * 3; k = r
        while x < 11 + r * 3: put(M[k % 4], (x + W[k % 4] / 2, r * 6, -3 + r * 4 + rng.uniform(-1.6, 1.6))); x += W[k % 4] + .1; k += rng.choice((1, 2, 3))
    sky('#e08a5a', '#1b2440', .6, .5); sun((66, 0, -40), 1.2, (1, .7, .5)); look((0, -17, 3.5), (0, 0, 6.6), 36)
def trigal():
    random.seed(9); M = master('t', luta.trigo)
    for r in range(16):
        for i in range(-9 - r, 10 + r): put(M, (i * .85 + random.uniform(-.3, .3), r * 1.3, random.uniform(-.5, .3)), (random.uniform(-8, 8), random.uniform(-10, 10), random.uniform(0, 360)), random.uniform(.85, 1.15))
    box(0, 12, -2.6, 60, 40, .1, mat('#6b4a22', 1), 0)
    sky('#ffd08a', '#5b88ad', 1.1, .6); sun((74, 0, 158), 5, (1, .8, .5)); sun((50, 0, 20), 1.8, (1, .92, .8)); look((0, -8, 2.6), (0, 6, 1.75), 45, 10, 1.8)
def noite():
    rng = random.Random(8); M = master('o', luta.onibus); put(M, (0, 0, 1.03), (0, 0, 32), 1)
    box(0, 0, -.05, 60, 60, .1, mat('#15171c', .22, coat=.8, bump=.25, bscale=5), 0)
    P = [master(f'e{i}', lambda: _janelas(0, 0, 4.8, 5, 13, mat('#2a2b33', .9), rng)) for i in range(2)]
    for i, x in enumerate((-13, -8, -3, 2, 7, 12)): put(P[i % 2], (x + 2.4, 11, rng.uniform(-4, 1)))
    for x in (-5, 5): cyl(x, 5, 3, .07, 6, BLK(), .01); sph(x, 4.6, 6, .3, mat('#ffd9a0', .4, emit=14))
    L = D.lights.new('a', 'AREA'); L.energy = 900; L.size = 4; L.color = (1, .82, .6); o = D.objects.new('a', L); bpy.context.collection.objects.link(o); o.location = (-6, -6, 7); o.rotation_euler = (Vector((0, 0, 1)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    sky('#3a2a3e', '#0b1020', .5, .6); look((-4.2, -11.5, 1.5), (0, 1, 3.0), 40, 12, 2.8)

def shoot(name, out, w, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; globals()[name]()
    s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.adaptive_threshold = .05; c.max_bounces = 5
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .3
    s.render.resolution_x = w; s.render.resolution_y = w * 5 // 4; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('TH', 4)); s.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    for n in sys.argv[4:]:
        t = time.time()
        try: shoot(n, out, w, spp); print('OK', n, round(time.time() - t, 1), flush=True)
        except Exception:
            import traceback; print('ERR', n, traceback.format_exc()[-700:], flush=True)
