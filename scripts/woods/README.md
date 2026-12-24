# The woods

`textures.py` makes the pictures in `public/woods/`, and `sound.py` the sounds of the place in `public/sound/`. Nothing here runs when StillPage is built.

## Pictures

```sh
python3 scripts/woods/textures.py <folder>
```

The folder holds these maps from [Poly Haven](https://polyhaven.com) (CC0), each under the name `<asset>__<map>_<size>.<ext>`:

| Made into | Asset | Maps |
| --- | --- | --- |
| `growth.webp`: needles, leaves, ferns, grass, moss, flowers | `fir_tree_01`, `pine_tree_01` | `twig_diff_2k`, `twig_alpha_2k` |
| | `shrub_03`, `shrub_sorrel_01`, `fern_02`, `moss_01`, `grass_medium_01`, `celandine_01` | `Diffuse_2k`, `Alpha_2k` |
| `ground.webp`, `ground-relief.webp`: moss, needles, path, bed of the brook | `forrest_ground_01`, `forest_leaves_04`, `stony_dirt_path`, `rocky_trail` | `Diffuse_1k`, `nor_gl_1k`, `Displacement_1k` |
| `bark.webp`, `bark-relief.webp` | `pine_bark`, `fir_bark` | `Diffuse_1k`, `nor_gl_1k`, `Displacement_1k` where there is one |
| `rock.webp`, `rock-relief.webp` | `mossy_rock` | `Diffuse_1k`, `nor_gl_1k` |

The birch leaves come from the shrub; the windflowers and the white bark of the birches are drawn by the script. Trees, cabin, bridge, stones, table and tea things are built in code, in `src/woods/`.

## Sounds

```sh
python3 scripts/woods/sound.py <folder>
```

The folder holds the recordings that `public/sound/README.txt` names. The script prints how long each loop is and where each call begins; `src/sound.ts` has to know both.
