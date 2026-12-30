"""Contornos das fontes de cartaz, para a letra deformada do editor (`lib/social/warp.ts`).

As fontes são do Google Fonts, com licença OFL. Precisa de `pip install fonttools`.
Rodar na raiz do repositório: python3 scripts/fontes-cartaz/contornos.py [nomes de fonte]
"""
import io
import json
import re
import sys
import urllib.request

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

FONTS = ["Londrina Solid:wght@900", "Protest Strike", "Protest Guerrilla", "Anton", "Dela Gothic One", "Pirata One", "New Rocker", "Modak", "Chango", "Bagel Fat One", "Caprasimo", "Ranchers", "Rammetto One"]
ONLY = sys.argv[1:]  # nomes de fonte para gerar só elas
CHARS = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    "ÁÀÂÃÄÇÉÈÊËÍÎÏÓÒÔÕÖÚÛÜÑáàâãäçéèêëíîïóòôõöúûüñ"
    " .,:;!?-–—'\"“”‘’()/&%+#*@$ºª•"
)
OUT = "content/social/contornos"


class Pen(BasePen):
    def __init__(self, glyphs, k):
        super().__init__(glyphs)
        self.k, self.d = k, []

    def put(self, op, *pts):
        self.d.append(op + " ".join(f"{round(x * self.k)} {round(y * self.k)}" for x, y in pts))

    def _moveTo(self, p): self.put("M", p)
    def _lineTo(self, p): self.put("L", p)
    def _curveToOne(self, a, b, c): self.put("C", a, b, c)
    def _qCurveToOne(self, a, b): self.put("Q", a, b)
    def _closePath(self): self.d.append("Z")
    def _endPath(self): self.d.append("Z")


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8"})).read()


for spec in FONTS:
    name = spec.split(":")[0]
    if ONLY and name not in ONLY:
        continue
    css = get("https://fonts.googleapis.com/css2?family=" + spec.replace(" ", "+")).decode()
    font = TTFont(io.BytesIO(get(re.search(r"url\((https[^)]+)\)", css)[1])))
    cmap, glyphs, k = font.getBestCmap(), font.getGlyphSet(), 1000 / font["head"].unitsPerEm
    table = {}
    for ch in CHARS:
        if ord(ch) not in cmap:
            continue
        glyph = glyphs[cmap[ord(ch)]]
        pen = Pen(glyphs, k)
        glyph.draw(pen)
        table[ch] = [round(glyph.width * k), "".join(pen.d)]
    cap = max(int(n) for n in re.findall(r"[MLQC ]-?\d+ (-?\d+)", table["H"][1]))
    slug = name.lower().replace(" ", "-")
    with open(f"{OUT}/{slug}.json", "w", encoding="utf8") as f:
        json.dump({"family": name, "cap": cap, "glyphs": table}, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(slug, cap, "faltam:", "".join(c for c in CHARS if c not in table) or "nada")
