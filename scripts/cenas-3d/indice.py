"""Mede as cenas de public/studio-resources/ideias e grava content/social/cenas-3d.json (usado na busca do editor)."""
import json, glob, os
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
out = {}
for f in sorted(glob.glob(f'{RAIZ}/public/studio-resources/ideias/*.webp')):
    out[os.path.basename(f)[:-5]] = list(Image.open(f).size)
with open(f'{RAIZ}/content/social/cenas-3d.json', 'w') as g:
    g.write('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in out.items()) + '\n}\n')
print(len(out), 'cenas')
