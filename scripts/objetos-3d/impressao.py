"""Texturas de impressão gasta do pacote Palavra de Ordem, só no canal alfa: a cor vem da paleta.

Rodar na raiz do repositório (numpy, scipy e pillow): python3 scripts/objetos-3d/impressao.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = "public/studio-resources/impressao"
W, H = 1080, 1350
os.makedirs(OUT, exist_ok=True)
rand = np.random.default_rng(11)


def cloud(cells, octaves=5):
    out, amp = np.zeros((H, W)), 1.0
    for _ in range(octaves):
        g = rand.random((cells + 1, cells + 1))
        out += amp * nd.zoom(g, (H / (cells + 1) + 0.02, W / (cells + 1) + 0.02), order=3)[:H, :W]
        amp, cells = amp * 0.5, cells * 2
    out -= out.min()
    return out / out.max()


def save(name, alpha, q=55):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype("uint8")))
    im.save(f"{OUT}/{name}.webp", quality=10, alpha_quality=q, method=6)
    print(name, os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB")


yy, xx = np.mgrid[0:H, 0:W].astype(float)
u, v = xx / W * 2 - 1, yy / H * 2 - 1
edge = np.maximum(np.abs(u), np.abs(v) * 1.02)
dots = nd.gaussian_filter(rand.random((H, W)), 0.7)
dots = (dots - dots.min()) / (dots.max() - dots.min())
grain = np.argsort(np.argsort(dots.ravel()[::1])).reshape(H, W) / (H * W)  # ruído com distribuição uniforme

# Nuvem de estêncil: spray mais denso nas bordas, com pontos que rareiam.
n = cloud(3)
dens = np.clip((n - 0.5) * 3.2 + (edge - 0.72) * 2.0, 0, 1) ** 1.3
save("nuvem", np.where(grain < dens * 0.94, 0.95, 0))
# Fumaça: a mesma nuvem subindo do pé da página.
n = cloud(3)
dens = np.clip((n - 0.42) * 2.6 + v * 0.95 - 0.12, 0, 1) ** 1.25
save("fumaca", np.where(grain < dens * 0.96, 0.95, 0))
# Fotocópia: chuvisco e manchas de toner.
n, m = cloud(4), cloud(50, 2)
save("fotocopia", np.where((grain < 0.05 + np.clip(n - 0.55, 0, 1) * 0.5) | (m > 0.9), 0.85, 0))

# Riscos: pelos finos em todas as direções e alguns arranhões longos.
K = 2
im = Image.new("L", (W * K, H * K), 0)
d = ImageDraw.Draw(im)
for i in range(190):
    x, y, a = rand.random() * W * K, rand.random() * H * K, rand.normal(1.35, 0.5)
    pts = [(x, y)]
    for _ in range(int(rand.integers(4, 60 if i % 9 == 0 else 14))):
        a += rand.normal(0, 0.05)
        x, y = x + np.cos(a) * 26, y + np.sin(a) * 26
        pts.append((x, y))
    d.line(pts, fill=int(rand.integers(110, 255)), width=int(rand.choice([1, 2, 2, 3, 5])))
lines = np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float) / 255
save("riscos", lines * (cloud(24, 3) > 0.42))

# Respingo: gotas grandes perto de dois cantos e muitas miúdas.
im = Image.new("L", (W * K, H * K), 0)
d = ImageDraw.Draw(im)
for cx, cy in ((0.1, 0.12), (0.9, 0.86)):
    for _ in range(420):
        r, a = abs(rand.normal(0, 0.3)), rand.random() * 6.283
        x, y = (cx + r * np.cos(a)) * W * K, (cy + r * np.sin(a) * 0.8) * H * K
        s = K * min(30, 1.2 + rand.pareto(1.5) * 2.4)
        d.ellipse([x - s, y - s, x + s, y + s], fill=255)
save("respingo", np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float) / 255)

# Papel gasto: borda roída, cantos comidos e as dobras de quem carregou no bolso.
wear = 1 - np.minimum(np.minimum(xx, W - xx), np.minimum(yy, H - yy)) / 46
corner = np.clip(1 - np.minimum.reduce([np.hypot(xx - a, yy - b) for a in (0, W) for b in (0, H)]) / 105, 0, 1)
bite = cloud(30, 4)
worn = (wear + corner * 0.9 + (bite - 0.5) * 2.3) > 0.72
for fold, axis in ((W * 0.5, xx), (H * 0.335, yy), (H * 0.67, yy)):
    dist = np.abs(axis - fold - (cloud(8, 2) - 0.5) * 9)
    worn |= (dist < 2.6) & (bite > 0.46)
    worn |= (dist < 15) & (bite > 0.74)
save("papel-gasto", nd.gaussian_filter(worn.astype(float), 0.6))
