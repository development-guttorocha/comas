"""Gera a retícula (pontos de impressão) de cada objeto, só no canal alfa: a cor da tinta vem da paleta.

Rodar na raiz do repositório: python3 scripts/objetos-3d/reticula.py [ids...]
"""
import glob
import math
import os
import sys

from PIL import Image, ImageDraw

SRC = "public/studio-resources/objetos"
OUT = "public/studio-resources/reticula"
SIDE = 900
STEP = 13  # distância entre pontos, em px do arquivo final
SCALE = 3  # desenha maior e reduz, para o ponto sair redondo
ANGLE = math.radians(45)

os.makedirs(OUT, exist_ok=True)
for path in [f"{SRC}/{i}.webp" for i in sys.argv[1:]] or sorted(glob.glob(f"{SRC}/*.webp")):
    im = Image.open(path).convert("RGBA").resize((SIDE, SIDE), Image.LANCZOS)
    alpha = im.getchannel("A")
    gray = im.convert("L")
    # Contraste próprio de cada objeto: o mais claro vira papel e o mais escuro vira chapado.
    values = sorted(g for g, a in zip(gray.getdata(), alpha.getdata()) if a > 200)
    lo, hi = values[int(len(values) * 0.03)], values[int(len(values) * 0.95)]
    span = max(24, hi - lo)
    gp, ap = gray.load(), alpha.load()
    big = Image.new("L", (SIDE * SCALE, SIDE * SCALE), 0)
    draw = ImageDraw.Draw(big)
    n = int(SIDE / STEP)
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            x = SIDE / 2 + (i * math.cos(ANGLE) - j * math.sin(ANGLE)) * STEP
            y = SIDE / 2 + (i * math.sin(ANGLE) + j * math.cos(ANGLE)) * STEP
            if not (0 <= x < SIDE and 0 <= y < SIDE) or ap[int(x), int(y)] < 110:
                continue
            dark = 1 - min(1, max(0, (gp[int(x), int(y)] - lo) / span))
            r = STEP * 0.74 * math.sqrt(dark ** 1.15)
            if r > 1.1:
                draw.ellipse([(x - r) * SCALE, (y - r) * SCALE, (x + r) * SCALE, (y + r) * SCALE], fill=255)
    mask = big.resize((SIDE, SIDE), Image.LANCZOS)
    # O chapado escuro termina no contorno do objeto.
    mask = Image.composite(mask, Image.new("L", mask.size, 0), alpha.point(lambda v: 255 if v > 90 else 0))
    ink = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 0))
    ink.putalpha(mask)
    ink.save(os.path.join(OUT, os.path.basename(path)), quality=10, alpha_quality=70, method=6)
