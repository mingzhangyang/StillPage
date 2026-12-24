"""Makes public/room/desk-normal.webp, the relief of the grain on the desk.

    python3 scripts/grain.py wood_table_001_nor_gl_1k.png

The source is the 1K OpenGL normal map of https://polyhaven.com/a/wood_table_001 (CC0).
It leans two degrees at most places, nearly all of it across the grain, which is held by the
red channel alone. Lossy WebP keeps colour at half size and rounds such faint differences off
to squares that show in the light of the lamp. So the lean across the grain is made STEEPER
and stored as brightness; the material in src/room/hall.ts divides by the same number.
Needs numpy and Pillow.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

STEEPER = 6
OUT = Path(__file__).parent.parent / 'public/room/desk-normal.webp'

normal = np.asarray(Image.open(sys.argv[1]).convert('RGB')) / 127.5 - 1
lean = normal[..., 0] / normal[..., 2]
grey = (np.clip(lean * STEEPER, -1, 1) + 1) * 127.5
pixels = np.dstack([grey, grey, np.full_like(grey, 255)]).round().astype('uint8')
Image.fromarray(pixels).save(OUT, quality=40, method=6)
