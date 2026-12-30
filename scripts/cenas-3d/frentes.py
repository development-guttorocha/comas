"""Recorte alinhado de uma foto de cena: fica por cima dela, no mesmo quadro, e a palavra passa por trás da pessoa.

Uso: python -I frentes.py <pasta com os PNG já recortados, um por cena, no tamanho da foto> <ids...>
Grava public/studio-resources/frente/<id>.webp e content/social/frentes.json com [largura, altura, topo, esquerda, direita] em fração.
"""
import json, os, sys
import numpy as np
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); src = sys.argv[1]; path = f'{root}/content/social/frentes.json'
data = json.load(open(path)) if os.path.exists(path) else {}
for n in sys.argv[2:]:
    m = Image.open(f'{src}/{n}.png').convert('RGBA'); a = np.array(m); s = a[..., 3] > 120; w, h = m.size
    a[a[..., 3] < 6] = 0; Image.fromarray(a).save(f'{root}/public/studio-resources/frente/{n}.webp', quality=80, method=6)
    rows = np.where(s.sum(1) > w * .02)[0]; top = rows[0]; head = s[top:top + int(h * .16)]; xs = np.where(head.any(0))[0]
    data[n] = [w, h, round(top / h, 3), round(xs[0] / w, 3), round(xs[-1] / w, 3)]
rows = ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(data.items()))
open(path, 'w').write('{\n' + rows + '\n}\n')
