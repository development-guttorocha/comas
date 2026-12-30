"""Peças do pacote Exposição: a sala do museu, o pedestal, o cordão e o público, cada um em um arquivo.

Uso: python exposicao.py <pasta de saída> <largura em px> <amostras> <ids... | salas | pecas | publico | todas>
A sala sai vazia e quase branca; o que fica no pedestal é escolhido no editor. Cada pessoa é uma figura de maquete,
de costas ou de lado, para que o tamanho dela na página diga o tamanho da peça.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cenarios import *
import metaforas as M
GESSO = lambda r=.7: mat('#dddbd6', r, bump=.02, bscale=30)

# ------------------------------------------------------------------ salas (página inteira)
def _sala(luz=1.0):
    p = GESSO(); c = mat('#a9a69f', .12, coat=.5, bump=.012, bscale=3)
    box(0, 10, -.1, 30, 60, .2, c, 0)
    box(0, 22, 8, 40, .4, 24, p, 0)
    for s in (-1, 1):
        # paredes laterais com vão de porta: a sala continua para o lado
        for y, d in ((-9, 16), (9.5, 9), (19.5, 5)): box(s * 9.2, y, 3.85, .8, d, 7.7, p, 0)
        box(s * 9.2, 8, 11.6, .8, 60, 7.8, p, .02); box(s * 15, 8, 6, .4, 60, 14, GESSO(), 0); box(s * 12, 8, 8.2, 6, 60, .2, p, 0); box(s * 14.6, 8, 5, .1, 40, .3, mat('#ffffff', .5, emit=3), 0)
        for y, d in ((-9, 16), (9.5, 9), (19.5, 5)): box(s * 8.78, y, .22, .06, d, .44, mat('#dcdad5', .6), .01)
    box(0, 21.76, .22, 18, .06, .44, mat('#dcdad5', .6), .01)
    # claraboia: vigas brancas com luz entre elas
    e = mat('#ffffff', .5, emit=1.7 * luz)
    box(0, 6, 13.6, 18, 44, .1, e, 0)
    for y in range(-14, 23, 4): box(0, y, 12.9, 18.4, .5, 1.1, p, .02)
    for x in (-6, 0, 6): box(x, 6, 13.0, .4, 44, .8, p, .02)
def galeria():
    _sala(); world((1, 1, 1), .3); light((-6, -12, 11), 6, 1100, (1, .97, .92), (2, 10, 2)); camera_((0, -20, 3.4), (0, 0, 5.55), 34)
def parede_museu():
    """Uma parede só, de frente, com o facho dos refletores e o chão polido embaixo."""
    p = GESSO(.8); box(0, .5, 9, 30, 1, 30, p, 0); box(0, -6, -.1, 30, 13, .2, mat('#cfcdc8', .14, coat=.4, bump=.015, bscale=3), 0); box(0, -.05, .25, 30, .1, .5, mat('#dcdad5', .6), .01)
    for x in (-3.2, 0, 3.2):
        L = D.lights.new('s', 'SPOT'); L.energy = 5200; L.spot_size = R(50); L.spot_blend = .9; L.color = (1, .94, .86); L.shadow_soft_size = .5; o = link(D.objects.new('s', L)); o.location = (x, -8.5, 21); o.rotation_euler = (Vector((x, 0, 8.2)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    world((.95, .96, 1), .62); camera_((0, -26, 7.0), (0, 0, 7.0), 58)

# ------------------------------------------------------------------ peças
def pedestal():
    p = mat('#d9d6d0', .55, coat=.1); o = [(math.cos(R(22.5 + 45 * i)), math.sin(R(22.5 + 45 * i))) for i in range(8)]
    for r, h, z in ((3.7, .34, 0), (3.35, .75, .34), (3.5, .12, 1.09)): poly([[(x * r, y * r) for x, y in o]], h / 2 - .035, p, .035, (0, 0, z + h / 2))
    return (9, 0)
def cubo():
    p = mat('#d9d6d0', .55, coat=.1); box(0, 0, 2.0, 2.3, 2.3, 4.0, p, .03); box(0, 0, 4.06, 2.44, 2.44, .12, p, .02); box(0, 0, .08, 2.1, 2.1, .16, mat('#8b8a87', .7), 0); return (5, -20)
def _poste(x, y, m): lathe([(0, 0), (.36, 0), (.38, .05), (.34, .1), (.08, .16), (.055, .24), (.055, 1.9), (.09, 1.94), (.09, 2.06), (.055, 2.1), (.12, 2.2), (.13, 2.3), (.09, 2.4), (0, 2.44)], m, (x, y, 0))
def cordao():
    """Meia volta de cordão, a parte da frente: entra na página por cima do pedestal."""
    m = mat('#c9a35a', .2, 1); r = mat('#8e1f2b', .75, sheen=.8, bump=.25, bscale=60); P = [(5.0 * math.cos(R(a)), 2.0 * math.sin(R(a))) for a in (180, 216, 252, 288, 324, 360)]
    for x, y in P: _poste(x, y, m)
    for a, b in zip(P, P[1:]): tube([(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1.98 - .62 * (1 - (2 * t - 1) ** 2)) for t in [i / 10 for i in range(11)]], .075, r)
    return (7, 0)
def vidro(m):
    """Quase invisível no meio e mais claro na beira, como vidro de vitrine."""
    t = m.node_tree; w = t.nodes.new('ShaderNodeLayerWeight'); w.inputs['Blend'].default_value = .5; r = t.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = .45; r.inputs['To Min'].default_value = .05; r.inputs['To Max'].default_value = .8
    t.links.new(w.outputs['Facing'], r.inputs['Value']); t.links.new(r.outputs['Result'], t.nodes['Principled BSDF'].inputs['Alpha'])
def redoma():
    v = mat('#dfe9ec', .05, coat=.6); vidro(v); b = mat('#1b1b1d', .35, coat=.4)
    lathe([(0, 0), (2.25, 0), (2.3, .06), (2.3, .3), (2.22, .4), (0, .4)], b)
    pr = [(2.0, .4), (2.0, 3.6)] + [(2.0 * math.cos(R(a)), 3.6 + 2.0 * math.sin(R(a))) for a in range(6, 91, 6)]; o = lathe(pr + [(max(0, x - .05), z - (.05 if z > 3.6 else 0)) for x, z in pr[::-1]], v); o.visible_shadow = False
    sph(0, 0, 5.72, .16, v)
    return (8, 0)
def vaso_ouro():
    """Vaso colado com ouro: a emenda fica à mostra."""
    random.seed(12); PR = [(0, 0), (1.0, 0), (1.06, .1), (1.5, .9), (1.86, 1.9), (1.9, 2.7), (1.62, 3.5), (1.02, 4.1), (.8, 4.5), (.82, 4.95), (1.06, 5.25)]
    S = [(PR[i][0] + (PR[i + 1][0] - PR[i][0]) * t, PR[i][1] + (PR[i + 1][1] - PR[i][1]) * t) for i in range(1, len(PR) - 1) for t in (0, .25, .5, .75)] + [PR[-1]]
    import cenas; S = cenas.suave(PR[1:], 8)
    lathe([(0, 0)] + S + [(.95, 5.25), (.72, 4.9), (.7, 4.5), (.9, 4.1), (0, 3.4)], mat('#e7e3da', .22, coat=.7), sub=0); g = mat('#d9a441', .18, 1)
    def rad(z): return next((a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(S, S[1:]) if a[1] <= z <= b[1]), 1.0)
    def fenda(a, z, da, dz, n, r=.05, filhos=1):
        P = []
        for i in range(n):
            P.append(((rad(z) + .005) * math.cos(R(a)), (rad(z) + .005) * math.sin(R(a)), z))
            if filhos and i in (n // 3, 2 * n // 3): fenda(a, z, da * random.choice((-1.6, 1.8)), dz * random.uniform(-.2, .6), n // 2, r * .7, 0)
            a += da * random.uniform(.2, 1.8); z = min(5.2, max(.12, z + dz * random.uniform(.3, 1.6)))
        tube(P, r, g, taper=[1 - .5 * abs(2 * i / (n - 1) - 1) for i in range(n)])
    fenda(-120, 5.1, 6, -.36, 14); fenda(-58, 4.0, -5, -.3, 13); fenda(-95, 1.9, 8, .1, 9, .045); fenda(-150, 2.6, 7, -.2, 10, .045)
    return (10, 0)
def audioguia():
    c = mat('#34343a', .45, coat=.2, bump=.03, bscale=80); t = mat('#e9e7e1', .4)
    k = new(); poly([rrect(1.9, 5.6, .7)], .5, c, .12, (0, 0, 0), (90, 0, 0)); poly([rrect(1.35, 1.35, .16)], .04, mat('#c9dcc0', .3, emit=.25), .01, (0, -.63, 1.25), (90, 0, 0))
    for i in range(12): cyl(-.45 + (i % 3) * .45, -.66, .15 - (i // 3) * .45, .16, .1, t, .03, (90, 0, 0))
    for i in range(5): box(-.36 + i * .18, -.63, 2.35, .08, .06, .3, BLK(), .02)
    tube([(0, -.2, -2.75), (.1, -.3, -3.6), (1.2, -.6, -4.2), (2.5, -.5, -3.4), (2.7, -.3, -1.4), (2.1, -.2, .8), (2.6, 0, 2.2)], .06, c)
    G(k, (0, 0, 0), (0, -10, 0)); return (6, 0)
def banco():
    w = wood('#b98d5e', '#94683f'); box(0, 0, 1.5, 6.4, 1.9, .34, w, .05); s = mat('#2a2a2c', .4, .6)
    for x in (-2.5, 2.5): box(x, 0, .68, .16, 1.6, 1.34, s, .02)
    return (12, -16)

# ------------------------------------------------------------------ público: figuras de maquete, 1,7 de altura
PELE = ['#8d5a3b', '#c98f68', '#5b3825', '#e2b08c', '#a86f4a']
def pessoa(roupa, perna, pele, cabelo, estilo='curto', passo=.0, gesto='solto', casaco=False, saia=False, bolsa=None, s=1.0, giro=0, x=0):
    k = new(); r = mat(roupa, .85, sheen=.3, bump=.25, bscale=18); p = mat(perna, .85, sheen=.2, bump=.2, bscale=18); q = mat(pele, .55, sub=.1); h = mat(cabelo, .7, sheen=.3); t = mat('#26231f', .5)
    for l in (-1, 1):
        dy = passo * l
        tube([(l * .085, 0, .86), (l * .092, dy * .45 - .02, .47), (l * .09, dy, .09)], .082, q if saia else p, taper=[1, .74, .5 if saia else .66]); sph(l * .09, dy + .05, .045, .06, t, (.85, 1.9, .75))
    if saia: lathe([(0, .92), (.145, .92), (.19, .75), (.25, .44), (.24, .43), (0, .5)], p, n=48)
    pr = [(0, .8), (.17, .8), (.165, .92), (.142, 1.06), (.165, 1.22), (.176, 1.34), (.13, 1.42), (.055, 1.46), (0, 1.47)] if not casaco else [(0, .44), (.225, .44), (.215, .7), (.175, 1.0), (.18, 1.22), (.18, 1.34), (.125, 1.43), (.06, 1.48), (0, 1.49)]
    o = lathe(pr, r, n=48); o.scale = (1.12, .74, 1)
    cyl(0, 0, 1.48, .05, .14, q, .01); sph(0, .005, 1.62, .1, q, (.86, 1, 1.14))
    if estilo == 'curto': sph(0, -.014, 1.645, .108, h, (.9, 1, 1.05))
    elif estilo == 'longo': sph(0, -.016, 1.64, .114, h, (.95, 1, 1.05)); tube([(0, -.06, 1.64), (0, -.085, 1.5), (0, -.1, 1.33)], .095, h, taper=[1, 1, .6])
    elif estilo == 'coque': sph(0, -.012, 1.64, .11, h, (.9, 1, 1.05)); sph(0, -.06, 1.765, .055, h)
    elif estilo == 'crespo':
        random.seed(3); sph(0, -.02, 1.67, .155, mat(cabelo, .95, bump=1.0, bscale=26), (1, .95, .95))
    elif estilo == 'bone': sph(0, -.005, 1.655, .108, r, (.92, 1.02, .9)); box(0, .13, 1.65, .15, .13, .018, r, .01)
    B = {'solto': [((.2, 0, 1.36), (.245, .0, 1.1), (.235, .06, .86))] * 2, 'aponta': [((.2, 0, 1.36), (.3, .16, 1.32), (.36, .42, 1.46)), ((.2, 0, 1.36), (.245, 0, 1.1), (.235, .05, .86))],
         'tras': [((.2, 0, 1.36), (.27, -.06, 1.1), (.05, -.17, .96))] * 2, 'foto': [((.2, 0, 1.36), (.27, .1, 1.2), (.08, .27, 1.5))] * 2, 'cruzado': [((.2, 0, 1.36), (.27, .07, 1.14), (.02, .19, 1.16))] * 2}[gesto]
    for l, b in zip((1, -1), B): tube([(l * a, c, d) for a, c, d in b], .056, r, taper=[1.05, .86, .66]); sph(l * b[0][0], b[0][1], b[0][2] - .005, .06, r); a, c, d = b[-1]; sph(l * a, c, d - (.03 if gesto == 'solto' else 0), .042, q)
    if gesto == 'foto': box(0, .31, 1.53, .16, .012, .085, t, .005)
    if bolsa: m = mat(bolsa, .6); box(.25, -.02, .84, .09, .3, .26, m, .03); tube([(.25, -.1, .96), (.1, -.13, 1.4), (-.02, -.1, 1.46), (.2, .08, 1.3), (.26, .08, .96)], .012, m)
    return G(k, (x, 0, 0), (0, 0, giro), s)
C_P = (4, 0)
def pessoa_1(): pessoa('#1f2a44', '#23262d', PELE[0], '#17120f', 'curto', .05, 'tras'); return C_P
def pessoa_2(): pessoa('#c9a06a', '#2b2a2d', PELE[1], '#4a2c1b', 'longo', .04, 'solto', casaco=True, bolsa='#5a2f1f'); return C_P
def pessoa_3(): pessoa('#b63a2b', '#2f3b52', PELE[2], '#120e0c', 'crespo', .03, 'aponta', giro=-18); return C_P
def pessoa_4(): pessoa('#e6e1d5', '#6b5a48', PELE[3], '#8d8a86', 'curto', .03, 'cruzado', giro=30); return C_P
def pessoa_5(): pessoa('#2f2f33', '#7a2434', PELE[4], '#1b1512', 'coque', .02, 'foto', saia=True); return C_P
def pessoa_6(): pessoa('#4d6b57', '#34363c', PELE[1], '#2b1a12', 'bone', .1, 'solto', giro=-62); return C_P
def pessoa_7():
    pessoa('#24364f', '#2a2a2e', PELE[2], '#15100d', 'curto', .04, 'solto', casaco=True, x=-.02); pessoa('#e0b33c', '#3a4a66', PELE[2], '#15100d', 'crespo', .03, 'solto', s=.64, x=.42, giro=8); return C_P
def pessoa_8(): pessoa('#8aa0b8', '#ddd6c8', PELE[0], '#1a1411', 'longo', .04, 'cruzado', giro=-26, x=-.3); pessoa('#3a3a3e', '#50432f', PELE[3], '#3a2417', 'curto', .03, 'tras', giro=12, x=.3, s=1.05); return C_P
def pessoa_9(): pessoa('#6d3b52', '#1f1f23', PELE[4], '#efece6', 'coque', .0, 'tras', casaco=True, giro=10); return C_P
def pessoa_10(): pessoa('#d6d3cc', '#c26a3a', PELE[2], '#120e0c', 'crespo', .08, 'solto', saia=True, giro=58, bolsa='#1f1f23'); return C_P

SALAS = ['galeria', 'parede_museu']
PECAS = ['pedestal', 'cubo', 'cordao', 'redoma', 'vaso_ouro', 'audioguia', 'banco']
PUBLICO = [f'pessoa_{i}' for i in range(1, 11)]
M.SOLTAS = set(getattr(M, 'SOLTAS', ())) | {'audioguia'}
def sala(nome, out, w, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = base(w, round(w * 16 / 9), spp, False); globals()[nome]()
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.render.filepath = f'{out}/{"museu" if nome == "galeria" else "museu-parede"}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    out, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(out, exist_ok=True); L = {'salas': SALAS, 'pecas': PECAS, 'publico': PUBLICO, 'todas': SALAS + PECAS + PUBLICO}
    for x in [y for a in sys.argv[4:] for y in L.get(a, [a])]:
        t = time.time()
        try:
            if x in SALAS: sala(x, out, w, spp)
            else: setattr(M, x, globals()[x]); M.foto(x, out, w, spp)
            print('OK', x, round(time.time() - t), flush=True)
        except Exception:
            import traceback; print('ERR', x, traceback.format_exc()[-700:], flush=True)
