"""Versão em xilogravura de cada objeto: a goiva abre linhas que seguem a luz da forma.

Sai um WebP só com o canal alfa (a tinta escura); a cor chapada por baixo é a silhueta do próprio objeto,
então as duas tintas vêm da paleta. Precisa de numpy, scipy e pillow. Rodar na raiz do repositório:
python3 scripts/objetos-3d/xilogravura.py [ids...]
"""
import glob
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT, SIDE = "public/studio-resources/objetos", "public/studio-resources/xilogravura", 900
K = 2  # desenha maior e reduz, para a linha sair limpa
os.makedirs(OUT, exist_ok=True)
rand = np.random.default_rng(7)
N = SIDE * K


def field(cells):
    return nd.zoom(rand.random((cells, cells)), N / cells, order=3)[:N, :N]


wobble, grit = field(14) - 0.5, field(150) - 0.5
yy, xx = np.mgrid[0:N, 0:N].astype(float)
ids = sys.argv[1:] or [os.path.basename(p)[:-5] for p in sorted(glob.glob(f"{SRC}/*.webp"))]
for name in ids:
    im = Image.open(f"{SRC}/{name}.webp").convert("RGBA").resize((N, N), Image.LANCZOS)
    px = np.asarray(im).astype(float) / 255
    body = px[..., 3] > 0.5
    lum = px[..., :3] @ [0.3, 0.59, 0.11]
    inside = lum[nd.binary_erosion(body, iterations=6)]
    lo, hi = np.quantile(inside, [0.05, 0.93])
    lum = np.where(body, np.clip((lum - lo) / max(0.12, hi - lo), 0, 1), 1)
    near, soft = nd.gaussian_filter(lum, 5), nd.gaussian_filter(lum, 26)
    # A luz empurra a linha: ela entorta junto com o volume, como no corte à mão.
    phase = (xx * 0.42 + yy * 0.9) / (12.5 * K) + soft * 3.4 + wobble * 1.5
    line = 0.5 + 0.5 * np.sin(phase * 2 * np.pi)
    ink = line + grit * 0.35 > 0.1 + near * 1.12
    ink |= near < 0.13
    ink &= near < 0.86
    # Contorno e quinas internas em traço cheio, com espessura irregular.
    gx, gy = nd.sobel(nd.gaussian_filter(lum, 3.2), 1), nd.sobel(nd.gaussian_filter(lum, 3.2), 0)
    ink |= np.hypot(gx, gy) > 0.3 + grit * 0.12
    depth = nd.distance_transform_edt(body)
    ink = (ink & body) | (body & (depth < (4.4 + wobble * 4 + grit * 3) * K))
    # A tinta passa um pouco da silhueta, para a cor não vazar por fora.
    ink |= nd.binary_dilation(body, iterations=K) & ~body
    mask = nd.gaussian_filter(nd.binary_opening(ink, iterations=1).astype(float), 1.1)
    mask = np.clip((mask - 0.5) * 4 + 0.5, 0, 1)
    out = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    out.putalpha(Image.fromarray((mask * 255).astype("uint8")))
    out.resize((SIDE, SIDE), Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=10, alpha_quality=60, method=6)
