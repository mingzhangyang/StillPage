"""
Makes the pictures of rock and turf in public/summit/ from textures of Poly Haven (CC0).

    python3 scripts/summit/textures.py <folder>

The folder holds the maps under the names <asset>__<map>.jpg, as listed in README.md beside
this file. Needs numpy and Pillow.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'public' / 'summit'
SIZE = 1024


def find(name: str) -> np.ndarray:
    im = Image.open(next(SRC.glob(name + '.*')))
    if im.mode.startswith('I'):
        im = Image.fromarray((np.asarray(im).astype(np.float64) / 257).astype(np.uint8))
    return np.asarray(im.convert('RGB').resize((SIZE, SIZE), Image.Resampling.LANCZOS)).astype(np.float64) / 255


def even(a: np.ndarray, keep: float) -> np.ndarray:
    """Take out what is darker or lighter over a wide stretch: it would show when the picture comes round again."""
    low = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((8, 8), Image.Resampling.BOX).resize((SIZE, SIZE), Image.Resampling.BICUBIC)).astype(np.float64) / 255
    mean = a.mean((0, 1), keepdims=True)
    return np.clip(a - (low - mean) * (1 - keep), 0, 1)


def save(name: str, a: np.ndarray, **options) -> None:
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name, method=6, **options)
    print(name, (OUT / name).stat().st_size)


for made, asset, grey in [('granite', 'rock_boulder_dry', 0.35), ('turf', 'aerial_grass_rock', 0.1)]:
    colour = even(find(f'{asset}__Diffuse'), 0.3)
    colour = colour * (1 - grey) + colour.mean(2, keepdims=True) * grey
    normal, high = find(f'{asset}__nor_gl'), find(f'{asset}__Displacement')[..., :1]
    lo, hi = np.percentile(high, [1, 99])
    save(f'{made}.webp', colour, quality=80)
    # Red and green: which way it leans; blue: how high it is.
    save(f'{made}-relief.webp', np.dstack([normal[..., :2], (high - lo) / (hi - lo)]), quality=80)
