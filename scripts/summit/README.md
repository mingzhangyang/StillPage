# The summit

`range.py` works out the mountains in `public/summit/range*.webp`, `textures.py` makes the pictures of rock and turf there, and `sound.py` the sounds of the place in `public/sound/`. Nothing here runs when StillPage is built.

## Mountains

```sh
python3 scripts/summit/range.py <folder>
```

The folder holds four tiles of heights, `N29E101`, `N29E102`, `N30E101` and `N30E102` (`.hgt.gz`), measured by the Space Shuttle in February 2000 (SRTM, NASA and USGS, public domain). They come from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS; the head of `range.py` has an address. It needs g++, and Python with numpy and Pillow, and takes about two minutes.

The eye stands at 29.674° N, 102.149° E, 3440 m above the sea, and looks west (265°) to Gongga Shan. Heights are drawn 1.2 times what they are. The pictures hold two strips: 64° to either side of straight ahead in the upper two thirds, all the rest below.

| Picture | Red | Green | Blue | Alpha |
| --- | --- | --- | --- | --- |
| `range.webp` | which way a slope faces, across | the same, up and down | snow | |
| `range-hours.webp` | when the sun gets there | how much open sky it sees | when the sun leaves | |
| `range-far.webp` | how far off it is | | | whether there is land at all |
| `range-sea.webp` | when the sun gets to the clouds, all round and outwards | how high the land is there | when it leaves | |

Hours are counted from sunrise (0) to sunset (1). The way of the sun is written down twice, in `range.cpp` and in `src/summit/hours.ts`: change both, and run this again.

## Rock and turf

```sh
python3 scripts/summit/textures.py <folder>
```

The folder holds these maps from [Poly Haven](https://polyhaven.com) (CC0), each under the name `<asset>__<map>.jpg`:

| Made into | Asset | Maps |
| --- | --- | --- |
| `granite.webp`, `granite-relief.webp` | `rock_boulder_dry` | `Diffuse`, `nor_gl`, `Displacement` |
| `turf.webp`, `turf-relief.webp` | `aerial_grass_rock` | `Diffuse`, `nor_gl`, `Displacement` |

Needles and grass are taken from `public/woods/growth.webp`, the bark of the pine from `public/woods/bark*.webp`, and the grain of the timber from `public/shore/teak.webp`. Everything else is built in code, in `src/summit/`.

## Sounds

```sh
python3 scripts/summit/sound.py
```

Wind, chimes and the bell with its echoes are made without a recording. The script prints how long each loop is; `src/sound.ts` has to know. The pine sighs in `leaves.mp3`, the wind of the woods.
