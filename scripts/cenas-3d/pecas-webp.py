"""PNG de cenarios.py -> webp. Uso: python pecas-webp.py <origem> [ids]. Peça com transparência é aparada e vai
para public/studio-resources/cenarios (ou outra pasta, com PASTA=metaforas); fundo opaco vai para photos/cenario-<id>. Imprime tamanho e abertura (moldura)."""
import sys, glob, os
import numpy as np
from PIL import Image
src = sys.argv[1]; only = sys.argv[2:]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/studio-resources')
PASTA = os.environ.get('PASTA', 'cenarios'); os.makedirs(f'{root}/{PASTA}', exist_ok=True)
SIDE = {'campo': 1920, 'relva': 1080, 'fita-longa': 4320, 'caderno': 1200, 'moldura-ouro': 1200, 'mesa-veludo': 1920, 'moldura-oval': 1300, 'cordao': 1400, **{f'pessoa-{i}': 460 for i in range(1, 11)}}
for f in sorted(glob.glob(src + '/*.png')):
    n = os.path.basename(f)[:-4]
    if only and n not in only: continue
    m = Image.open(f).convert('RGBA'); a = np.array(m).astype(float); A = a[..., 3]
    if (A < 16).mean() < .02:
        m = m.convert('RGB'); m.thumbnail((1080, 1920), Image.LANCZOS); m.save(f'{root}/photos/cenario-{n}.webp', quality=82, method=6); print(n, m.size, 'fundo'); continue
    if n not in ('campo', 'relva'):
        # Véu do chão: some; sombra perto da borda do quadro: desmancha.
        A = np.clip((A - 30) / (255 - 30), 0, 1) * 255
        h, w = A.shape; y, x = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / (.08 * min(w, h))
        A = np.where(A >= 235, A, A * np.clip(d, 0, 1)); a[..., 3] = A; m = Image.fromarray(a.round().astype('uint8'))
        m = m.crop(m.getchannel('A').point(lambda v: 255 if v > 14 else 0).getbbox())
    elif n == 'relva': m = m.crop(m.getbbox())
    s = SIDE.get(n, 1000); m.thumbnail((s, s), Image.LANCZOS)
    m.save(f'{root}/{PASTA}/{n}.webp', quality=84, method=6)
    B = np.array(m)[..., 3] >= 235; h, w = B.shape; ys, xs = np.where(B); info = [round(v, 3) for v in (xs.min() / w, ys.min() / h, xs.max() / w, ys.max() / h)]
    hole = ''
    if n.startswith('moldura'):
        r = ~B[h // 2]; c = ~B[:, w // 2]
        run = lambda v, k: (k - np.argmax(~v[k::-1]) + 1, k + np.argmax(~v[k:]))
        l, rr = run(r, w // 2); t, bb = run(c, h // 2); hole = [round(v, 3) for v in (l / w, t / h, rr / w, bb / h)]
    print(n, m.size, 'solido', info, 'abertura', hole, os.path.getsize(f'{root}/{PASTA}/{n}.webp') // 1024, 'KB')
