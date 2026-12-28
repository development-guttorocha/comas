"""Recorta os PNGs de obj.py e grava os WebP usados pelo Estúdio.

Rodar na raiz do repositório: python3 scripts/objetos-3d/webp.py <pasta com os PNGs>
"""
import glob
import os
import sys

from PIL import Image

OUT = "public/studio-resources/objetos"
for path in glob.glob(os.path.join(sys.argv[1], "*.png")):
    name = os.path.splitext(os.path.basename(path))[0]
    im = Image.open(path).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox())
    side = max(im.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    if side > 720:
        square = square.resize((720, 720), Image.LANCZOS)
    square.save(os.path.join(OUT, f"{name}.webp"), quality=84, alpha_quality=90, method=6)
