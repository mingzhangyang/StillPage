import * as THREE from 'three';
import { file } from '../files';

/* Pictures the woods are made of: some hold several layers, one below the other. */

export interface Pictures { growth: THREE.Texture; ground: THREE.DataArrayTexture; groundRelief: THREE.DataArrayTexture; bark: THREE.DataArrayTexture; barkRelief: THREE.DataArrayTexture; rock: THREE.Texture; rockRelief: THREE.Texture; planks: THREE.Texture; streaks: THREE.Texture; leather: THREE.Texture; linen: THREE.Texture }

async function pixels(name: string): Promise<ImageData> {
  const image = new Image();
  image.src = file(name);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  return pen.getImageData(0, 0, canvas.width, canvas.height);
}
async function stack(name: string, layers: number, colour: boolean, sharp: number): Promise<THREE.DataArrayTexture> {
  const { data, width, height } = await pixels(name);
  const texture = new THREE.DataArrayTexture(new Uint8Array(data.buffer), width, height / layers, layers);
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: sharp });
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export async function pictures(sharp: number): Promise<Pictures> {
  const loader = new THREE.TextureLoader();
  const flat = async (name: string, colour: boolean) => {
    const t = await loader.loadAsync(file(`${name}.webp`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = sharp;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const [growth, ground, groundRelief, bark, barkRelief, rock, rockRelief, planks, streaks, leather, linen] = await Promise.all([
    flat('woods/growth', true), stack('woods/ground.webp', 4, true, sharp), stack('woods/ground-relief.webp', 4, false, sharp), stack('woods/bark.webp', 3, true, sharp), stack('woods/bark-relief.webp', 3, false, sharp),
    flat('woods/rock', true), flat('woods/rock-relief', false),
    flat('shore/teak', true), flat('room/wood', true), flat('room/leather-normal', false), flat('shore/linen-normal', false),
  ]);
  return { growth, ground, groundRelief, bark, barkRelief, rock, rockRelief, planks, streaks, leather, linen };
}
