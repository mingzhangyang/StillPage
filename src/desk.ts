/*
 * Everything on the desk shares one 3D plane. Solid objects are stacks of thin
 * slices raised along z, so a single camera gives all of them the right
 * perspective. Every slice stays parallel to the desk: browsers split planes
 * that cross, and may then draw the pieces in the wrong order. Lengths are in em; 1em is 1% of the book's height.
 */

const slice = (radius: number, z: number, background: string, x = 0) =>
  `<i class="disc" style="--r:${radius.toFixed(2)}em;transform:translate3d(${x.toFixed(2)}em,0,${z.toFixed(2)}em);background:${background}"></i>`;

/** Slices from z0 to z1, with the radius given by `profile` over 0..1. */
function solid(z0: number, z1: number, step: number, profile: (t: number) => number, background: string): string {
  const count = Math.ceil((z1 - z0) / step);
  let html = '';
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    html += slice(profile(t), z0 + t * (z1 - z0), background);
  }
  return html;
}

const brass = 'linear-gradient(100deg,#8a6a31,#ecd08d 35%,#a98340 60%,#4f3a17)';
const porcelain = 'linear-gradient(100deg,#fbf4e6,#e6d9c2 45%,#8d7a62)';
const glass = 'linear-gradient(100deg,#2c6647,#4f9468 35%,#1f5038 65%,#0f3021)';

export function drawProps(): string {
  const lamp =
    solid(0, 1.4, 0.3, (t) => 6.5 - 1.2 * t * t, brass) +
    solid(1.4, 23.6, 0.35, () => 0.6, brass) +
    slice(11.4, 23.8, brass) +
    solid(24, 31, 0.3, (t) => 2.6 + 8.6 * Math.sqrt(1 - t * t), glass) +
    slice(1.5, 31.6, brass);

  // From the foot of the cup, out and around, back to just under the rim.
  let handle = '';
  for (let a = -90; a <= 90; a += 6) {
    const angle = (a * Math.PI) / 180;
    handle += slice(0.42, 4.2 + 1.9 * Math.sin(angle), porcelain, 4.6 + 2.2 * Math.cos(angle));
  }

  const cup =
    '<i class="shadow"></i>' +
    solid(0.2, 0.8, 0.3, (t) => 7 + t * 0.9, porcelain) +
    slice(6.9, 0.9, 'radial-gradient(#cdbda2 45%,#efe4cf 75%)') +
    handle +
    solid(1, 7, 0.3, (t) => 2.8 + 2.3 * Math.sqrt(t), porcelain) +
    slice(4.75, 7.1, 'radial-gradient(circle at 40% 62%,#a9652b,#6d3512 62%,#4a220b 88%)') +
    '<i class="steam"></i>';

  return `<div class="prop lamp">${lamp}</div>
    <div class="prop cup">${cup}</div>
    <div class="prop notebook"><i class="pen"></i></div>`;
}

const LEAVES = 9;

/** The page block, with the gentle swell of leaves rising out of the spine. */
export function drawPages(): string {
  // Height of the swell across one page: 0 at the spine, peaking, then easing to the edge.
  const swell = (t: number) => Math.sin(Math.PI * Math.pow(t, 0.6)) * 1.3 + t * 0.5;
  const steps = 24;
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 100;
    const y = swell(i / steps);
    top.push(`${x.toFixed(1)}% ${(2 - y).toFixed(2)}%`);
    bottom.unshift(`${x.toFixed(1)}% ${(100 - y).toFixed(2)}%`);
  }
  const right = `polygon(${[...top, ...bottom].join(',')})`;
  const left = right.replace(/([\d.]+)% ([\d.]+%)/g, (_, x, y) => `${(100 - Number(x)).toFixed(1)}% ${y}`);

  let html = '';
  for (let i = 0; i <= LEAVES; i++) {
    const kind = i === LEAVES ? 'paper' : i % 2 ? 'leaf' : 'leaf dark';
    const spread = ((LEAVES - i) * 0.09).toFixed(2);
    const z = (0.5 + i * 0.28).toFixed(2);
    html += `<i class="${kind} left" style="clip-path:${left};transform:translate3d(-${spread}em,0,${z}em)"></i>`;
    html += `<i class="${kind} right" style="clip-path:${right};transform:translate3d(${spread}em,0,${z}em)"></i>`;
  }
  return html;
}
