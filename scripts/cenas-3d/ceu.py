"""Nuvens brancas de fundo transparente (ruído em camadas): a cor do céu é a da página.

Uso: python ceu.py <pasta public/studio-resources>
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

W, H = 1080, 1920
rng = np.random.default_rng(11)


def noise(sx, sy, octaves):
    out, amp, total = np.zeros((H, W)), 1, 0
    for k in range(octaves):
        grid = rng.random((max(2, int(sy * 2**k)) + 2, max(2, int(sx * 2**k)) + 2))
        out += amp * np.asarray(Image.fromarray((grid * 255).astype('uint8')).resize((W, H), Image.BICUBIC)) / 255
        total += amp
        amp *= .52
    return out / total


y = np.linspace(0, 1, H)[:, None]
c = noise(2.2, 7, 6)
c = (c - c.min()) / (c.max() - c.min())
cover = np.clip((c - (.60 - .16 * y)) / .26, 0, 1)
cover = cover * cover * (3 - 2 * cover)
shade = .86 + .14 * noise(6, 12, 4)
shade = np.clip(shade / shade.max(), 0, 1)
rgb = np.stack([shade * 255] * 3, -1)
alpha = cover * (.72 + .28 * noise(9, 20, 4)) * 255
img = Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255)]).astype('uint8'), 'RGBA')
img.filter(ImageFilter.GaussianBlur(.8)).save(f'{sys.argv[1]}/cenarios/nuvens.webp', quality=84, method=6)
