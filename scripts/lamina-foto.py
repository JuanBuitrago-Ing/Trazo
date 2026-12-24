"""Vuelve lámina para colorear una imagen de líneas: python3 scripts/lamina-foto.py entrada.jpg id [x0,y0,x1,y1]

El recorte es opcional y sirve para quitar un marco. Limpia el fondo, quita motas, cierra huecos mínimos y la guarda como dibujo vectorial en src/ui/laminas/.
Necesita Pillow, numpy, scipy y el programa potrace.
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

src, name = sys.argv[1:3]
WIDE = 2400  # ancho de trabajo
im = Image.open(src).convert('L')
if len(sys.argv) > 3:
    im = im.crop(tuple(map(int, sys.argv[3].split(','))))
im = im.resize((WIDE, round(im.height * WIDE / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6))
line = np.array(im) < 150
# Huecos de un par de píxeles por donde se saldría la pintura.
line = nd.binary_closing(line, iterations=2)
# Motas sueltas.
lab, n = nd.label(line, np.ones((3, 3)))
size = np.bincount(lab.ravel())
line &= size[lab] > 160

with tempfile.TemporaryDirectory() as d:
    Image.fromarray(np.where(line, 0, 255).astype(np.uint8)).convert('1').save(f'{d}/a.pbm')
    subprocess.run(['potrace', '-s', '-t', '40', '-a', '1.1', '-O', '0.8', '-u', '2', '-o', f'{d}/a.svg', f'{d}/a.pbm'], check=True)
    svg = Path(f'{d}/a.svg').read_text()

move = re.search(r'<g transform="([^"]+)"', svg)[1]
paths = ''.join(re.sub(r'\s+', ' ', p) for p in re.findall(r'<path d="([^"]+)"', svg))
h, w = line.shape
out = Path(__file__).parent.parent / 'src/ui/laminas' / f'{name}.svg'
out.write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="600" height="{round(600 * h / w)}">'
    f'<rect width="{w}" height="{h}" fill="#fff"/><g transform="{move}" fill="#1a2238"><path d="{paths}"/></g></svg>\n')
print(name, w, h, f'{out.stat().st_size / 1024:.0f} KB')
