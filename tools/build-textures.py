"""Prepara textures/*.jpg dai materiali CC0 di Poly Haven (https://polyhaven.com/license).

Uso: python3 tools/build-textures.py CARTELLA   (serve Pillow e numpy)
Scarica le immagini 1k nella cartella e ne ricava variazioni di tono: il grigio medio
lascia invariato il colore del gioco, più chiaro o più scuro lo modula. Le macchie
larghe vengono attenuate perché la ripetizione non si noti. La mappa delle normali
aggiunge un'ombreggiatura leggera, così basta un'immagine per materiale.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

# nome: (materiale, saturazione conservata, macchie larghe conservate, contrasto, rilievo)
SET = {
    'asphalt': ('asphalt_04', 0, .35, 1.25, .5),
    'soil': ('sparse_grass', .8, .3, .8, .4),
    'paving': ('concrete_pavement', .3, .3, 1, .5),
    'plaster': ('plastered_wall_03', .15, .55, .8, .5),
    'brick': ('brick_wall_006', .7, .3, .9, .6),
    'roof': ('clay_roof_tiles_02', .6, .4, .8, .5),
}
AGENT = ['-A', 'cassina-gta-texture-tool/1.0']
cache = sys.argv[1]
os.makedirs(cache, exist_ok=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'textures')

def fetch(asset):
    paths = [os.path.join(cache, f'{asset}_{k}.jpg') for k in ('diff', 'nor')]
    if not all(map(os.path.exists, paths)):
        files = json.loads(subprocess.check_output(['curl', '-fsS', *AGENT, f'https://api.polyhaven.com/files/{asset}']))
        for key, path in zip(('Diffuse', 'nor_gl'), paths):
            subprocess.check_call(['curl', '-fsS', *AGENT, files[key]['1k']['jpg']['url'], '-o', path])
    return [Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS) for p in paths]

def blur(a, r):  # sfocatura periodica, per conservare i bordi ripetibili
    t = np.tile(a, (3, 3, 1)).clip(0, 1)
    im = Image.fromarray((t * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, np.float32)[512:1024, 512:1024] / 255

for name, (asset, sat, wide, contrast, relief) in SET.items():
    diff, nor = fetch(asset)
    a = (np.asarray(diff, np.float32) / 255) ** 2.2
    grey = a.mean(2, keepdims=True)
    a = grey + (a / a.mean((0, 1)) * grey.mean() - grey) * sat
    a /= a.mean((0, 1))
    low = blur(a / 4, 40) * 4
    a = a / low.clip(.05) * (1 + (low - 1) * wide)
    n = np.asarray(nor, np.float32) / 127.5 - 1
    a *= 1 + relief * (n[..., 1:2] * .7 - n[..., :1] * .4)
    a = (1 + (a / a.mean((0, 1)) - 1) * contrast).clip(.02, 2)
    a /= a.mean((0, 1))
    im = Image.fromarray(((a * .5).clip(0, 1) ** (1 / 2.2) * 255).round().astype(np.uint8))
    path = os.path.join(out, name + '.jpg')
    im.save(path, quality=78, optimize=True)
    print(name, asset, os.path.getsize(path) // 1024, 'KB')
