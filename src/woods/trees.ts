import * as THREE from 'three';
import { GLSL3 } from 'three';
import { AIR, type Air, plain } from './air';
import { clamp, dice, type Dice, type Kind, type Tree } from './land';
import { Mould, stem, V, type V3 } from './shapes';

/*
 * Trees, grown limb by limb. Every species has a few limbs, each with its own twigs, that are
 * set round a trunk in ever new ways. Close by a tree is all there, twig for twig. Farther off
 * each limb is a picture of itself, taken when the woods are entered, and the farthest trees
 * are pictures of whole trees. The three fade into one another, so that nobody sees the change.
 */

/** Where things are on public/woods/growth.webp, in pixels: x, y, width, height. */
export const SHEET = 2048;
export type Cell = readonly [number, number, number, number];
const row = (n: number, x: number, y: number, w: number, h: number, step = w): Cell[] => Array.from({ length: n }, (_, i) => [x + i * step, y, w, h]);
export const CELLS = {
  fir: row(4, 0, 0, 512, 512), pine: row(2, 0, 512, 256, 512), birch: row(3, 512, 512, 512, 512), fern: row(5, 0, 1024, 192, 1024),
  grass: [...row(2, 960, 1024, 384, 256), ...row(2, 960, 1280, 384, 256)], sorrel: [[1728, 1024, 256, 256], [1728, 1280, 256, 256], [1728, 1536, 256, 256]] as Cell[],
  buttercup: [[960, 1536, 256, 256]] as Cell[], moss: row(3, 1216, 1536, 170, 256), leaf: row(3, 960, 1792, 256, 256), windflower: [[1728, 1792, 256, 256]] as Cell[],
};
const uvOf = ([x, y, w, h]: Cell, u: number, v: number): [number, number] => [(x + 1.5 + u * (w - 3)) / SHEET, 1 - (y + h - 1.5 - v * (h - 3)) / SHEET];

/** `leaf`: how much light gets in, how far it moves in the wind, and in which rhythm. */
const LEAF = { leaf: 3 };
export function card(m: Mould, foot: V3, along: V3, across: V3, long: number, wide: number, cell: Cell, leaf: [number, number, number], bow = 0, steps = 1): void {
  const n = across.clone().cross(along).normalize();
  const first = m.count;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = foot.clone().addScaledVector(along, long * t).addScaledVector(n, -bow * long * t * t);
    for (const s of [0, 1]) m.point(p.clone().addScaledVector(across, (s - 0.5) * wide), n, ...uvOf(cell, s, t), { leaf: [leaf[0], leaf[1] * (0.4 + 0.6 * t), leaf[2]] });
    if (i) m.quad(first + i * 2 - 2, first + i * 2 - 1, first + i * 2 + 1, first + i * 2);
  }
}

interface Limb { wood: Mould; leaves: Mould }
const wooden = () => new Mould(LEAF);
const thin = (m: Mould, path: V3[], from: number, to: number, sides = 3) => stem(m, path, (i) => from + (to - from) * (i / (path.length - 1)), sides, 1, 2, (i) => ({ leaf: [0.6, i / path.length, 0] }));

/** A limb of spruce, 1 long, along +x: twigs in a flat spray that hangs from a stem bent like a bow. */
function firLimb(roll: Dice, pairs: number): Limb {
  const wood = wooden(), leaves = new Mould(LEAF);
  const sway = roll.between(-0.05, 0.05);
  const spine = (t: number) => V(t, 0.05 * t - 0.2 * t * t + 0.13 * t ** 4, sway * Math.sin(t * 3));
  thin(wood, [0, 0.25, 0.5, 0.75, 1].map((t) => spine(t * 0.97)), 0.013, 0.003);
  const twig = (t: number, side: number, open: number, sag: number, long: number, roll2: number) => {
    const ahead = spine(t + 0.02).sub(spine(t)).normalize();
    const along = ahead.multiplyScalar(Math.cos(open)).add(V(0, -sag, Math.sin(open) * side)).normalize();
    const across = V(-along.z, roll2, along.x).normalize();
    across.addScaledVector(along, -across.dot(along)).normalize();
    card(leaves, spine(t), along, across, long, long * 0.94, roll.pick(CELLS.fir), [clamp(0.45 + 0.6 * t), 0.3 + t * 0.7, roll()], 0.1);
  };
  for (let i = 0; i < pairs; i++) {
    const t = 0.13 + (0.8 * (i + roll() * 0.4)) / pairs;
    const long = 0.4 * Math.sin(Math.PI * (0.2 + 0.72 * t)) * roll.between(0.8, 1.1);
    for (const side of [-1, 1]) twig(t + roll() * 0.03, side, roll.between(0.75, 1.05) - 0.35 * t, roll.between(0.05, 0.34), long, side * roll.between(0, 0.45));
  }
  // Some hang below, some stand above.
  for (let i = 0; i < pairs * 0.8; i++) twig(roll.between(0.2, 0.85), roll() < 0.5 ? -1 : 1, roll.between(0.1, 0.8), i % 3 ? roll.between(0.5, 1) : -0.35, roll.between(0.17, 0.27), roll.between(-0.8, 0.8));
  twig(0.86, 1, 0, 0.02, 0.24, 0);
  twig(0.84, -1, 0.3, 0.1, 0.2, 0.3);
  return { wood, leaves };
}

/** A limb of pine: a crooked bough with tufts of long needles at its ends. */
function pineLimb(roll: Dice): Limb {
  const wood = wooden(), leaves = new Mould(LEAF);
  const crook = roll.between(-0.12, 0.12);
  const spine = (t: number) => V(t * 0.86, 0.02 + 0.2 * t * t - 0.05 * Math.sin(t * 5), crook * Math.sin(t * 4));
  thin(wood, [0, 0.2, 0.4, 0.6, 0.8, 1].map(spine), 0.026, 0.008, 4);
  const tuft = (p: V3, way: V3, big: number, light: number) => {
    const n = 6;
    const a0 = roll() * 7;
    const side = V(-way.z, 0, way.x).normalize(), up = side.clone().cross(way);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      const spread = i ? roll.between(0.5, 1.15) : 0;
      const along = way.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.cos(a) * Math.sin(spread)).addScaledVector(up, Math.sin(a) * Math.sin(spread) + 0.2).normalize();
      const across = V(roll() - 0.5, roll() - 0.5, roll() - 0.5).cross(along).normalize();
      const long = big * roll.between(0.8, 1.15);
      card(leaves, p.clone().addScaledVector(along, -0.02), along, across, long, long * 0.62, roll.pick(CELLS.pine), [light * roll.between(0.75, 1), 0.7, roll()], 0.05);
    }
  };
  const twigs = 9;
  for (let i = 0; i < twigs; i++) {
    const t = 0.3 + (0.7 * i) / (twigs - 1);
    const from = spine(t);
    const side = i % 2 ? 1 : -1;
    const long = roll.between(0.16, 0.3) * (1.25 - t * 0.6);
    const way = V(0.55 + t * 0.4, roll.between(0.1, 0.5), i === twigs - 1 ? 0 : side * roll.between(0.5, 1)).normalize();
    const tip = from.clone().addScaledVector(way, long);
    thin(wood, [from, from.clone().lerp(tip, 0.5).add(V(0, -0.015, 0)), tip], 0.008, 0.004);
    tuft(tip, way.clone().add(V(0, 0.3, 0)).normalize(), roll.between(0.17, 0.23), 0.95);
    tuft(from.clone().lerp(tip, 0.55), way, 0.15, 0.7);
  }
  return { wood, leaves };
}

/** A limb of birch: it climbs, bends over, and lets its twigs hang. */
function birchLimb(roll: Dice): Limb {
  const wood = wooden(), leaves = new Mould(LEAF);
  const crook = roll.between(-0.1, 0.1);
  const spine = (t: number) => V(t * 0.94, 0.34 * t - 0.36 * t * t, crook * Math.sin(t * 3.4));
  thin(wood, [0, 0.25, 0.5, 0.75, 1].map(spine), 0.013, 0.003);
  for (let i = 0; i < 15; i++) {
    const t = 0.16 + (0.84 * i) / 14;
    const side = i % 2 ? 1 : -1;
    const from = spine(t);
    const long = roll.between(0.1, 0.28) * (1.2 - 0.6 * t);
    const tip = from.clone().add(V(long * 0.6, roll.between(-0.05, 0.05), side * long));
    thin(wood, [from, from.clone().lerp(tip, 0.5).add(V(0, 0.02, 0)), tip], 0.005, 0.002);
    for (let k = 0; k < 2; k++) {
      const p = from.clone().lerp(tip, k ? 1 : 0.45);
      const along = V(roll.between(0, 0.6), -roll.between(0.45, 1), side * roll.between(0, 0.5)).normalize();
      const across = V(roll() - 0.5, 0.1, roll() - 0.5).cross(along).normalize();
      const big = roll.between(0.2, 0.3);
      card(leaves, p, along, across, big, big * 0.9, roll.pick(CELLS.birch), [clamp(0.55 + 0.5 * t), 1, roll()], 0.12);
    }
  }
  return { wood, leaves };
}

/* ---------- Whole trees ---------- */

const LIMBS = 4;
/** The form of a spruce that has only just begun. */
export const YOUNG = 3;
export const KINDS: Kind[] = ['fir', 'pine', 'birch'];
interface Placed { limb: number; at: THREE.Matrix4 }
interface Plan { kind: Kind; tall: number; wide: number; trunk: V3[]; girth: (i: number, a: number) => number; limbs: Placed[]; sticks: [V3, V3][] }

function limbAt(foot: V3, turn: number, rise: number, long: number, twist: number): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rise)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), twist));
  return new THREE.Matrix4().compose(foot, q, V(long, long, long));
}
function plan(kind: Kind, form: number): Plan {
  const roll = dice(100 + KINDS.indexOf(kind) * 20 + form);
  const young = kind === 'fir' && form === YOUNG;
  const tall = young ? 3.1 : { fir: 17, pine: 18.5, birch: 14.5 }[kind];
  const r0 = young ? 0.032 : { fir: 0.2, pine: 0.2, birch: 0.115 }[kind];
  const bends = young ? 0.02 : kind === 'fir' ? 0.05 : kind === 'pine' ? 0.32 : 0.42;
  const [p1, p2] = [roll() * 7, roll() * 7];
  const middle = (h: number) => V(bends * Math.sin(h * 0.32 + p1) * Math.min(1, h / 5), h, bends * Math.sin(h * 0.27 + p2) * Math.min(1, h / 5));
  const hs = [-0.35, 0, 0.12, 0.3, 0.6, 1.2, 2.4, 4, 6, 8.5, 11, 13.5, 15.5, 17, 18.5].filter((h) => h < tall - 0.4).concat(tall);
  const lobes = roll() * 7, folds = 4 + form;
  const girth = (i: number, a: number) => {
    const h = Math.max(0, hs[i]);
    const r = r0 * (0.06 + 0.98 * (1 - h / tall) ** 0.85);
    const flare = Math.exp(-h / 0.28);
    return r * (1 + flare * (0.55 + 0.42 * Math.cos(a * folds + lobes)) + 0.05 * Math.cos(a * 3 + h));
  };
  const limbs: Placed[] = [], sticks: [V3, V3][] = [];
  let wide = 0;
  const put = (h: number, turn: number, rise: number, long: number, limb: number, twist = 0) => {
    const inside = r0 * (1 - h / tall) * 0.6;
    limbs.push({ limb, at: limbAt(middle(h).add(V(Math.cos(turn) * inside, 0, -Math.sin(turn) * inside)), turn, rise, long, twist) });
    wide = Math.max(wide, long * Math.cos(rise));
  };
  if (kind === 'fir') {
    const from = [1.9, 3.6, 6.2, 0.12][form];
    let h = from, turn = roll() * 7;
    while (h < tall - 0.35) {
      const t = (h - from) / (tall - from);
      const reach = (young ? 0.95 : 2.75) * (1 - t) ** 0.78 * (0.72 + 0.28 * Math.min(1, t * 7));
      const n = t < 0.75 ? 5 : 4;
      for (let k = 0; k < n; k++) {
        turn += (Math.PI * 2) / n + roll.between(-0.22, 0.22);
        const long = Math.max(young ? 0.16 : 0.3, reach * roll.between(0.74, 1.14));
        put(h + roll.between(-0.14, 0.14), turn, (young ? 0.12 : -0.3) + 0.85 * t * t + roll.between(-0.1, 0.1), long, long > 1.5 ? (roll() < 0.5 ? 0 : 1) : long > 0.8 ? 2 : 3, roll.between(-0.25, 0.25));
      }
      turn += 0.7;
      h += (young ? 0.2 : 0.43 - 0.13 * t) * roll.between(0.85, 1.15);
    }
    put(tall - (young ? 0.2 : 0.55), 0, Math.PI / 2, young ? 0.3 : 0.75, 3);
    // Dead twigs below the crown.
    for (let s = 0.9; s < from; s += roll.between(0.12, 0.3)) {
      const a = roll() * 7, long = roll.between(0.25, 1.1);
      const foot = middle(s);
      sticks.push([foot, foot.clone().add(V(Math.cos(a) * long, -0.12 * long, Math.sin(a) * long))]);
    }
  } else if (kind === 'pine') {
    const from = tall * [0.5, 0.42, 0.56][form % 3];
    let turn = roll() * 7;
    for (let i = 0; i < 36; i++) {
      const t = i / 35;
      turn += 2.4 + roll.between(-0.4, 0.4);
      const round = Math.sqrt(1 - (Math.max(0, t - 0.35) / 0.68) ** 2);
      put(from + (tall - 0.5 - from) * t ** 0.92, turn, 0.05 + 0.75 * t + roll.between(-0.18, 0.18), (1.25 + 1.75 * round * (0.55 + 0.45 * Math.min(1, t * 4))) * roll.between(0.8, 1.15), i % LIMBS, roll.between(-0.4, 0.4));
    }
    for (let i = 0; i < 9; i++) {
      const a = roll() * 7, long = roll.between(0.3, 1.2), foot = middle(roll.between(3, from));
      sticks.push([foot, foot.clone().add(V(Math.cos(a) * long, 0.1 * long, Math.sin(a) * long))]);
    }
  } else {
    const from = tall * [0.24, 0.32, 0.28][form % 3];
    let turn = roll() * 7;
    for (let i = 0; i < 52; i++) {
      const t = i / 51;
      turn += 2.4 + roll.between(-0.5, 0.5);
      put(from + (tall - 0.6 - from) * t, turn, 0.5 + 0.45 * t + roll.between(-0.15, 0.15), 2.75 * (0.35 + 0.65 * Math.sin(Math.PI * (0.18 + 0.68 * t))) * (1 - 0.35 * t) * roll.between(0.75, 1.15), i % LIMBS, roll.between(-0.5, 0.5));
    }
  }
  return { kind, tall, wide: wide * 1.08, trunk: hs.map(middle), girth, limbs, sticks };
}

/** Which way a leaf faces is of little account: light comes to the crown as a whole. */
function crownwards({ tall, wide }: Plan) {
  return (more: Record<string, number[]>, p: V3, n: V3) => {
    const far = Math.hypot(p.x, p.z);
    const [open, flex, beat] = more.leaf;
    more.leaf = [open * (0.38 + 0.62 * clamp(far / (wide * 0.75 * (1.15 - (0.85 * p.y) / tall)))), flex, beat];
    n.multiplyScalar(0.35 * Math.sign(n.y || 1)).add(V(p.x / wide, 0.42, p.z / wide)).normalize();
  };
}
/** The trunk; `more.leaf` tells the height, for the colour of its bark. */
function trunkOf(plan: Plan, sides: number, sparse: boolean): Mould {
  const m = wooden();
  const keep = plan.trunk.map((_, i) => i).filter((i) => !sparse || i % 2 === 1 || i === plan.trunk.length - 1 || i === 0);
  stem(m, keep.map((i) => plan.trunk[i]), (i, a) => plan.girth(keep[i], a), sides, 2, 0.75, (i) => ({ leaf: [1, 0, plan.trunk[keep[i]].y / 20] }));
  return m;
}

/* ---------- Pictures of limbs and of trees ---------- */

const LIMB_BOX = { x0: -0.06, x1: 1.14, half: 0.56 };
const LIMB_ATLAS = { cols: 4, rows: 6, w: 512, h: 256 };
const TREE_ATLAS = { cols: 8, rows: 2, w: 256, h: 512 };
/** Seen from above, or from the side, bent as the limb is. */
function limbCard(m: Mould, kindN: number, limb: number, top: boolean, at: THREE.Matrix4, bow: (t: number) => number, sag: number, change: ReturnType<typeof crownwards>): void {
  const { cols, rows } = LIMB_ATLAS;
  const u0 = limb / cols, v0 = (kindN * 2 + (top ? 0 : 1)) / rows;
  const part = new Mould(LEAF);
  const n = top ? V(0, 1, 0) : V(0, 0, 1);
  const steps = 3, across = top ? [-1, 0, 1] : [-1, 1];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = LIMB_BOX.x0 + (LIMB_BOX.x1 - LIMB_BOX.x0) * t;
    for (const s of across) {
      const p = top ? V(x, bow(x) - Math.abs(s) * sag, -s * LIMB_BOX.half) : V(x, s * LIMB_BOX.half, 0);
      part.point(p, n, u0 + (t * (1 - 0.02) + 0.01) / cols, v0 + ((s * 0.5 + 0.5) * 0.98 + 0.01) / rows, { leaf: [clamp(0.62 + 0.45 * x), 0.4 + 0.5 * clamp(x), 0] });
    }
    if (i) for (let k = 1; k < across.length; k++) {
      const c = i * across.length + k, b = c - across.length;
      part.quad(b - 1, b, c, c - 1);
    }
  }
  m.add(part, at, change);
}

const WIND = /* glsl */`
vec3 blow(vec3 p, vec3 foot, float flex, float beat) {
  float h = max(p.y - foot.y, 0.0);
  float gust = 0.55 + 0.45 * sin(clock * 0.31 + foot.x * 0.09 + foot.z * 0.07);
  float t = clock * 1.05 + foot.x * 0.13 + foot.z * 0.17;
  vec2 sway = vec2(sin(t) + 0.4 * sin(t * 2.3 + 1.0), 0.6 * sin(t * 0.83 + 2.0)) * h * h * 0.00055;
  vec3 flutter = vec3(sin(clock * 2.1 + beat * 6.3 + p.y * 1.3), sin(clock * 2.7 + beat * 9.0 + p.x), sin(clock * 1.9 + beat * 5.0 + p.z)) * flex * 0.022;
  return p + (vec3(sway.x, 0.0, sway.y) + flutter) * wind * gust;
}
`;
export const LEAFLIGHT = /* glsl */`
/** Leaves let light through: they are brightest between the eye and the sun. */
vec3 leafLight(vec3 albedo, vec3 p, vec3 crown, vec3 face, float open, float through) {
  vec3 v = normalize(cameraPosition - p);
  vec3 n = normalize(mix(dot(face, v) < 0.0 ? -face : face, crown, 0.6));
  float s = sunAt(p, crown) * SUNNY;
  float toSun = dot(n, sunWay);
  float ahead = max(dot(-v, sunWay), 0.0);
  vec3 c = albedo * (sunLight * s * max(0.0, (toSun + 0.25) / 1.25) * (0.35 + 0.65 * open) + skyOn(p, crown) * open + lampsOn(p, crown));
  c += albedo * vec3(1.3, 1.25, 0.42) * sunLight * s * through * (0.3 * max(0.0, 0.4 - toSun) + 0.95 * pow(ahead, 4.0)) * (0.4 + 0.6 * open);
  return c;
}
/** Cut out at the size of a dot on the screen, however small the picture has become. */
float cutOut(float a, vec2 uv, float size) {
  vec2 d = max(abs(dFdx(uv)), abs(dFdy(uv))) * size;
  float level = max(0.0, 0.5 * log2(max(dot(d, d), 1e-8)));
  a *= 1.0 + level * 0.22;
  return clamp((a - 0.42) / max(fwidth(a), 0.02) + 0.5, 0.0, 1.0);
}
`;

const sRGB = (hex: string) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
/** Each species between two colours, tree by tree. */
const TINTS: Record<Kind, [THREE.Vector3, THREE.Vector3]> = {
  fir: [sRGB('#b9c9ae').multiplyScalar(1.05), sRGB('#e6e0b4').multiplyScalar(1.1)], pine: [sRGB('#a9d29a').multiplyScalar(1.15), sRGB('#c9d996').multiplyScalar(1.2)], birch: [sRGB('#b4d28c').multiplyScalar(0.85), sRGB('#fbd96c').multiplyScalar(0.95)],
};

/** How far off a tree is still there twig by twig, and limb by limb; and over which stretch it changes. */
export const LEVELS = { twigs: 13, limbs: 40, blend: 1.4, far: 6 };

export function forest(air: Air, growth: THREE.Texture, bark: THREE.DataArrayTexture, relief: THREE.DataArrayTexture, all: Tree[]) {
  const { now } = air;
  const roll = dice(77);
  const limbs: Record<Kind, Limb[]> = {
    fir: [firLimb(roll, 11), firLimb(roll, 12), firLimb(roll, 7), firLimb(roll, 5)],
    pine: Array.from({ length: LIMBS }, () => pineLimb(roll)), birch: Array.from({ length: LIMBS }, () => birchLimb(roll)),
  };
  const forms = KINDS.flatMap((kind) => Array.from({ length: kind === 'fir' ? 4 : 2 }, (_, form) => ({ form, ...plan(kind, form) })));
  const formOf = (t: Pick<Tree, 'kind' | 'form'>) => forms.findIndex((f) => f.kind === t.kind && f.form === (t.form === YOUNG ? YOUNG : t.form % (t.kind === 'fir' ? 3 : 2)));

  /* Materials: leaves and bark, near and far. */
  const shared = { growth: { value: growth }, limbSheet: { value: null as THREE.Texture | null }, bark: { value: bark }, relief: { value: relief } };
  const VERTEX = /* glsl */`
    in vec3 leaf; in vec4 look;
    out vec3 vWorld, vCrown, vLeaf; out vec2 vUv; out vec4 vLook; out float vTall;
    uniform float clock, wind;
    ${WIND}
    void main() {
      vUv = uv; vLeaf = leaf; vLook = look;
      #ifdef USE_INSTANCING
        mat4 m = modelMatrix * instanceMatrix;
      #else
        mat4 m = modelMatrix;
      #endif
      vec4 w = m * vec4(position, 1.0);
      vCrown = normalize(mat3(m) * normal);
      vec3 foot = m[3].xyz;
      vTall = w.y - foot.y;
      w.xyz = blow(w.xyz, foot, FLEX, leaf.z + look.z);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  // Near by, one takes the dots the other leaves; far off, limbs grow thin before the picture behind them.
  const FADE = /* glsl */`if (vLook.y < 0.0 && dither(gl_FragCoord.xy + 0.5) < -vLook.y) discard;
      float there = NEARBY > 0.5 ? (dither(gl_FragCoord.xy + 0.5) < vLook.y ? 1.0 : 0.0) : vLook.y < 0.0 ? 1.0 : clamp(vLook.y * 1.25 - 0.25 * dither(gl_FragCoord.xy), 0.0, 1.0);
      if (there < 0.02) discard;`;
  const LEAVES = (limb: boolean) => /* glsl */`
    in vec3 vWorld, vCrown, vLeaf; in vec2 vUv; in vec4 vLook; in float vTall;
    layout(location = 0) out vec4 colour;
    uniform sampler2D ${limb ? 'limbSheet' : 'growth'};
    uniform vec3 tintA, tintB;
    ${AIR}${LEAFLIGHT}
    void main() {
      ${FADE}
      ${limb ? 'vec4 t = texture(limbSheet, vUv); float a = cutOut(t.a, vUv, 2048.0 / 1.2); t.rgb /= max(t.a, 0.04);' : 'vec4 t = texture(growth, vUv); float a = cutOut(t.a, vUv, 2048.0);'}
      if (a < 0.03) discard;
      vec3 face = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
      vec3 albedo = t.rgb * mix(tintA, tintB, vLook.x) * (0.88 + 0.24 * fract(vLeaf.z * 7.3 + vLook.z));
      colour = vec4(leafLight(albedo, vWorld, normalize(vCrown), face, vLeaf.x, THROUGH), a * there);
    }`;
  const tints = (kind: Kind) => ({ tintA: { value: TINTS[kind][0] }, tintB: { value: TINTS[kind][1] } });
  const leaves = (kind: Kind, limb: boolean) => plain(now, {
    uniforms: { ...shared, ...tints(kind) }, defines: { FLEX: 'leaf.y', THROUGH: kind === 'birch' ? '0.9' : '0.5', SUNNY: limb ? '0.62' : '0.8', NEARBY: limb ? '0.0' : '1.0' },
    vertexShader: VERTEX, fragmentShader: LEAVES(limb), side: THREE.DoubleSide, alphaToCoverage: true,
  });
  const BARK = /* glsl */`
    uniform mediump sampler2DArray bark, relief;
    /** Tilt a surface by the slope of its relief. */
    vec3 tilted(vec3 n, vec3 p, vec2 uv, vec2 slope) {
      vec3 dx = dFdx(p), dy = dFdy(p); vec2 du = dFdx(uv), dv = dFdy(uv);
      vec3 a = cross(dy, n), b = cross(n, dx);
      vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
      float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12));
      return normalize(n + (t * slope.x + s * slope.y) * k);
    }`;
  const wood = (kind: Kind, nearby: boolean) => plain(now, {
    alphaToCoverage: !nearby,
    uniforms: shared, defines: { FLEX: 'leaf.y * 0.5', LAYER: `${KINDS.indexOf(kind)}.0`, NEARBY: nearby ? '1.0' : '0.0' },
    vertexShader: VERTEX, side: THREE.DoubleSide,
    fragmentShader: /* glsl */`
      in vec3 vWorld, vCrown, vLeaf; in vec2 vUv; in vec4 vLook; in float vTall;
      layout(location = 0) out vec4 colour;
      ${AIR}${BARK}
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dither(i), dither(i + vec2(1, 0)), f.x), mix(dither(i + vec2(0, 1)), dither(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        ${FADE}
        vec3 c = texture(bark, vec3(vUv, LAYER)).rgb, r = texture(relief, vec3(vUv, LAYER)).rgb;
        float rough = 1.0;
        #if KIND == 1
          // Higher up the bark of a pine is thin and the colour of foxes.
          c = mix(c, vec3(0.42, 0.17, 0.065) * (0.65 + 0.7 * r.b), smoothstep(5.0, 10.0, vTall + r.b * 3.0) * 0.85);
        #elif KIND == 2
          // The foot of an old birch is black and torn.
          vec3 old = texture(bark, vec3(vUv * vec2(1.0, 0.8), 0.0)).rgb; vec3 torn = texture(relief, vec3(vUv * vec2(1.0, 0.8), 0.0)).rgb;
          float k = smoothstep(1.7, 0.1, vTall + 1.3 * torn.b - 0.4);
          c = mix(c * 0.86, old * 0.55, k); r = mix(r, torn, k);
          c = mix(c, vec3(0.05, 0.035, 0.028), smoothstep(0.55, 0.7, vLeaf.y + 0.001) * step(vLeaf.x, 0.9));
        #endif
        if (vLeaf.x < 0.9) c *= 0.7; // twigs and boughs
        vec3 n = tilted(normalize(vCrown), vWorld, vUv, (r.rg - 0.5) * -2.2);
        // Moss climbs the damp side.
        float damp = soft(vWorld.xz * 2.0 + vWorld.y * 3.0) * 0.6 + soft(vUv * vec2(9.0, 24.0)) * 0.4;
        float moss = smoothstep(0.25, 0.7, damp + 0.55 * exp(-vTall * 0.9) + 0.18 * n.x - 0.25 * smoothstep(0.5, 6.0, vTall) - 0.12 + 0.3 * (r.b - 0.5)) * step(0.9, vLeaf.x) * MOSS;
        c = mix(c, vec3(0.085, 0.11, 0.026) * (0.55 + 0.9 * damp), moss);
        float dark = mix(0.55, 1.0, smoothstep(0.1, 0.65, r.b)) * mix(0.5, 1.0, smoothstep(-0.1, 0.9, vTall));
        vec3 v = normalize(cameraPosition - vWorld);
        if (dot(n, v) < -0.2) n = -n;
        float toSun = max(dot(n, sunWay), 0.0);
        float s = toSun > 0.0 ? sunAt(vWorld, n) : 0.0;
        vec3 l = c * (sunLight * s * toSun + skyOn(vWorld, n) * dark + lampsOn(vWorld, n));
        l += sunLight * s * 0.05 * pow(1.0 - max(dot(n, v), 0.0), 4.0) * toSun;
        colour = vec4(l, there);
      }`,
  });
  const barksOf = (nearby: boolean) => Object.fromEntries(KINDS.map((kind, i) => {
    const m = wood(kind, nearby);
    m.defines = { ...m.defines, KIND: i, MOSS: ['0.85', '0.35', '0.7'][i] };
    return [kind, m];
  })) as Record<Kind, THREE.ShaderMaterial>;
  const barks = barksOf(true), farBarks = barksOf(false);

  /* The parts of every form. */
  const near = forms.map((f) => {
    const change = crownwards(f);
    const w = trunkOf(f, 14, false), l = new Mould(LEAF);
    for (const { limb, at } of f.limbs) {
      w.add(limbs[f.kind][limb].wood, at);
      l.add(limbs[f.kind][limb].leaves, at, change);
    }
    for (const [a, b] of f.sticks) thin(w, [a, a.clone().lerp(b, 0.5).add(V(0, 0.04, 0)), b], 0.012, 0.003);
    return { wood: w.geometry(true), leaves: l.geometry() };
  });
  const middle = forms.map((f) => {
    const change = crownwards(f);
    const k = KINDS.indexOf(f.kind);
    const l = new Mould(LEAF);
    const bow = f.kind === 'fir' ? (x: number) => 0.05 * x - 0.2 * x * x + 0.13 * x ** 4 : f.kind === 'pine' ? (x: number) => 0.16 * x * x + 0.05 : (x: number) => 0.3 * x - 0.4 * x * x - 0.06;
    for (const { limb, at } of f.limbs) {
      limbCard(l, k, limb, true, at, bow, f.kind === 'fir' ? 0.13 : 0.1, change);
      if (f.kind !== 'fir') limbCard(l, k, limb, false, at, bow, 0, change);
    }
    return { wood: trunkOf(f, 7, true).geometry(true), leaves: l.geometry() };
  });

  /* Take the pictures. */
  const flat = (m: THREE.ShaderMaterial, body: string) => new THREE.ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...shared, ...m.uniforms }, side: THREE.DoubleSide, alphaToCoverage: true, defines: m.defines,
    vertexShader: 'in vec3 leaf; out vec3 vLeaf, vCrown; out vec2 vUv; out float vTall; void main() { vUv = uv; vLeaf = leaf; vCrown = normal; vTall = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `in vec3 vLeaf, vCrown; in vec2 vUv; in float vTall; layout(location = 0) out vec4 colour; layout(location = 1) out vec4 facing;
      uniform sampler2D growth; uniform mediump sampler2DArray bark; ${LEAFLIGHT.slice(LEAFLIGHT.indexOf('/** Cut'))}
      void main() { ${body} facing = vec4((normalize(vCrown) * 0.5 + 0.5) * colour.a, colour.a); }`,
  });
  const flatLeaves = flat(barks.fir, 'vec4 t = texture(growth, vUv); float a = cutOut(t.a, vUv, 2048.0); if (a < 0.03) discard; colour = vec4(t.rgb * (0.88 + 0.24 * fract(vLeaf.z * 7.3)) * mix(SHADE, 1.0, vLeaf.x) * a, a);');
  const flatWood = Object.fromEntries(KINDS.map((k, i) => [k, flat(barks[k], `vec3 c = texture(bark, vec3(vUv, LAYER)).rgb; ${i === 1 ? 'c = mix(c, vec3(0.36, 0.15, 0.06), smoothstep(5.0, 10.0, vTall) * 0.85);' : ''}${i === 2 ? 'c = vLeaf.x < 0.9 ? vec3(0.06, 0.04, 0.03) : c * 0.85 * smoothstep(-0.4, 1.2, vTall);' : 'if (vLeaf.x < 0.9) c *= 0.6;'} colour = vec4(c, 1.0);`)])) as Record<Kind, THREE.ShaderMaterial>;
  flatLeaves.defines = { SHADE: '1.0' };
  const target = (w: number, h: number, count: number) => {
    const t = new THREE.WebGLRenderTarget(w, h, { count, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.UnsignedByteType });
    t.textures[0].colorSpace = THREE.NoColorSpace;
    for (const x of t.textures) x.anisotropy = 4;
    return t;
  };
  const limbSheet = new THREE.WebGLRenderTarget(LIMB_ATLAS.cols * LIMB_ATLAS.w, LIMB_ATLAS.rows * LIMB_ATLAS.h, { count: 2, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType });
  limbSheet.textures[1].generateMipmaps = false;
  limbSheet.textures[0].anisotropy = 4;
  const treeSheet = target(TREE_ATLAS.cols * TREE_ATLAS.w, TREE_ATLAS.rows * TREE_ATLAS.h, 2);
  treeSheet.textures[0].type = THREE.HalfFloatType;
  treeSheet.textures[1].type = THREE.HalfFloatType;
  const VIEWS = 2;
  const portraits = (renderer: THREE.WebGLRenderer) => {
    const studio = new THREE.Scene();
    const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 60);
    const old = { target: renderer.getRenderTarget(), auto: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shadows: renderer.shadowMap.enabled };
    renderer.autoClear = false;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0, 0);
    const shot = (t: THREE.WebGLRenderTarget, x: number, y: number, w: number, h: number, parts: THREE.Mesh[]) => {
      t.viewport.set(x, y, w, h);
      t.scissor.set(x, y, w, h);
      t.scissorTest = true;
      studio.add(...parts);
      renderer.setRenderTarget(t);
      renderer.render(studio, eye);
      studio.remove(...parts);
    };
    renderer.setRenderTarget(limbSheet);
    renderer.clear();
    const { x0, x1, half } = LIMB_BOX;
    KINDS.forEach((kind, k) => limbs[kind].forEach((limb, i) => {
      const parts = [new THREE.Mesh(limb.wood.geometry(true), flatWood[kind]), new THREE.Mesh(limb.leaves.geometry(), flatLeaves)];
      for (const top of [true, false]) {
        Object.assign(eye, { left: x0, right: x1, top: half, bottom: -half });
        eye.position.set(0, top ? 5 : 0, top ? 0 : 5);
        eye.up.set(0, top ? 0 : 1, top ? -1 : 0);
        eye.lookAt(0, 0, 0);
        eye.updateProjectionMatrix();
        shot(limbSheet, i * LIMB_ATLAS.w, (k * 2 + (top ? 0 : 1)) * LIMB_ATLAS.h, LIMB_ATLAS.w, LIMB_ATLAS.h, parts);
      }
      for (const p of parts) p.geometry.dispose();
    }));
    renderer.setRenderTarget(treeSheet);
    renderer.clear();
    flatLeaves.defines.SHADE = '0.45';
    flatLeaves.needsUpdate = true;
    forms.forEach((f, i) => {
      const parts = [new THREE.Mesh(near[i].wood, flatWood[f.kind]), new THREE.Mesh(near[i].leaves, flatLeaves)];
      for (let v = 0; v < VIEWS; v++) {
        const n = i * VIEWS + v;
        Object.assign(eye, { left: -f.wide, right: f.wide, top: f.tall + 1, bottom: -0.2 });
        const a = (v * Math.PI) / VIEWS;
        eye.up.set(0, 1, 0);
        eye.position.set(Math.sin(a) * 20, 0, Math.cos(a) * 20);
        eye.lookAt(0, 0, 0);
        eye.updateProjectionMatrix();
        shot(treeSheet, (n % TREE_ATLAS.cols) * TREE_ATLAS.w, Math.floor(n / TREE_ATLAS.cols) * TREE_ATLAS.h, TREE_ATLAS.w, TREE_ATLAS.h, parts);
      }
    });
    renderer.setRenderTarget(old.target);
    renderer.autoClear = old.auto;
    renderer.shadowMap.enabled = old.shadows;
    renderer.setClearColor(old.colour, old.alpha);
    shared.limbSheet.value = limbSheet.texture;
  };

  /* What is drawn of all this, and where. */
  const group = new THREE.Group();
  const batch = (geometry: THREE.BufferGeometry, material: THREE.Material, room: number) => {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
    g.setIndex(geometry.index);
    const look = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    look.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('look', look);
    const mesh = new THREE.InstancedMesh(g, material, room);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  const leafy = Object.fromEntries(KINDS.map((k) => [k, { near: leaves(k, false), far: leaves(k, true) }])) as unknown as Record<Kind, { near: THREE.Material; far: THREE.Material }>;
  const nearBatches = forms.map((f, i) => [batch(near[i].wood, barks[f.kind], 14), batch(near[i].leaves, leafy[f.kind].near, 14)]);
  const limbBatches = forms.map((f, i) => [batch(middle[i].wood, farBarks[f.kind], 110), batch(middle[i].leaves, leafy[f.kind].far, 110)]);

  /** Fine shadows are thrown by the trees as they are at the middle distance. */
  const shadeLeaves = plain(now, {
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `in vec3 leaf; out vec2 vUv; uniform float clock, wind; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'in vec2 vUv; out vec4 colour; uniform sampler2D limbSheet; void main() { if (texture(limbSheet, vUv).a < 0.35) discard; colour = vec4(1.0); }',
  });
  const hidden = new THREE.MeshBasicMaterial();
  const shadeBatches = forms.map((_, i) => [batch(middle[i].wood, hidden, 90), batch(middle[i].leaves, hidden, 90)].map((mesh, k) => {
    mesh.layers.set(1);
    mesh.castShadow = true;
    if (k) mesh.customDepthMaterial = shadeLeaves;
    return mesh;
  }));

  /* The farthest: one card for each, turned to whoever looks. */
  const CARD_VERTEX = (toSun: boolean) => /* glsl */`
    in vec4 look; in vec4 part;
    out vec2 vUv; out vec3 vWorld; flat out vec4 vLook; flat out vec3 vSide, vTo; flat out float vKind;
    uniform vec3 sunWay;
    void main() {
      vec3 foot = instanceMatrix[3].xyz;
      vec3 to = ${toSun ? 'sunWay' : 'cameraPosition - foot'}; to.y = 0.0; to = normalize(to);
      vec3 side = vec3(to.z, 0.0, -to.x);
      vec2 size = vec2(part.x, part.y) * length(instanceMatrix[1].xyz);
      vWorld = foot + side * position.x * size.x + vec3(0.0, position.y * size.y - 0.2, 0.0);
      vec2 cell = vec2(mod(part.z, ${TREE_ATLAS.cols}.0), floor(part.z / ${TREE_ATLAS.cols}.0));
      vUv = (cell + vec2(position.x * 0.5 + 0.5, position.y)) / vec2(${TREE_ATLAS.cols}.0, ${TREE_ATLAS.rows}.0);
      vLook = look; vSide = side; vTo = to; vKind = part.w;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  const far = plain(now, {
    uniforms: { sheet: { value: treeSheet.textures[0] }, facing: { value: treeSheet.textures[1] }, tintsA: { value: KINDS.map((k) => TINTS[k][0]) }, tintsB: { value: KINDS.map((k) => TINTS[k][1]) } },
    defines: { SUNNY: '0.55' }, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: CARD_VERTEX(false),
    fragmentShader: /* glsl */`
      in vec2 vUv; in vec3 vWorld; flat in vec4 vLook; flat in vec3 vSide, vTo; flat in float vKind;
      layout(location = 0) out vec4 colour;
      uniform sampler2D sheet, facing; uniform vec3 tintsA[3], tintsB[3];
      ${AIR}${LEAFLIGHT}
      void main() {
        if (dither(gl_FragCoord.xy + 0.5) >= vLook.y) discard;
        vec4 t = texture(sheet, vUv), f = texture(facing, vUv);
        float a = cutOut(t.a, vUv, 1024.0);
        if (a < 0.03) discard;
        vec3 n = f.xyz / max(f.a, 0.04) * 2.0 - 1.0;
        // In the picture the tree is seen from +z.
        n = normalize(vSide * n.x + vec3(0.0, n.y, 0.0) + vTo * (abs(n.z) + 0.15));
        int k = int(vKind + 0.5);
        vec3 albedo = t.rgb / max(t.a, 0.04) * mix(tintsA[k], tintsB[k], vLook.x);
        colour = vec4(leafLight(albedo, vWorld + vTo * 0.9, n, n, 0.85, k == 2 ? 0.8 : 0.45), a);
      }`,
  });
  const square = new THREE.BufferGeometry();
  square.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  square.setIndex([0, 1, 2, 0, 2, 3]);
  const cards = (material: THREE.Material) => {
    const mesh = batch(square, material, all.length);
    const part = new THREE.InstancedBufferAttribute(new Float32Array(all.length * 4), 4);
    mesh.geometry.setAttribute('part', part);
    return { mesh, part };
  };
  const farCards = cards(far);
  farCards.part.setUsage(THREE.DynamicDrawUsage);
  const wideCards = cards(hidden);
  wideCards.mesh.layers.set(2);
  wideCards.mesh.castShadow = true;
  wideCards.mesh.customDepthMaterial = plain(now, {
    uniforms: { sheet: { value: treeSheet.textures[0] } }, side: THREE.DoubleSide, vertexShader: CARD_VERTEX(true),
    fragmentShader: 'in vec2 vUv; out vec4 colour; uniform sampler2D sheet; void main() { if (texture(sheet, vUv).a < 0.4) discard; colour = vec4(1.0); }',
  });

  const places = all.map((t) => {
    const n = formOf(t);
    const f = forms[n];
    const lean = new THREE.Quaternion().setFromAxisAngle(V(Math.cos(t.turn * 3), 0, Math.sin(t.turn * 3)), t.lean);
    const matrix = new THREE.Matrix4().compose(V(t.x, t.y - 0.04, t.z), lean.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), t.turn)), V(t.size, t.size, t.size));
    return { t, n, f, matrix, part: [f.wide, f.tall + 1.2, n * VIEWS + (Math.floor(t.turn * 10) % VIEWS), KINDS.indexOf(t.kind)] as const, phase: t.turn };
  });
  places.forEach(({ t, matrix, part }, i) => {
    wideCards.mesh.setMatrixAt(i, matrix);
    wideCards.mesh.geometry.attributes.look.setXYZW(i, t.tint, 1, 0, 0);
    wideCards.part.setXYZW(i, ...part);
  });
  wideCards.mesh.count = all.length;

  const frustum = new THREE.Frustum(), ball = new THREE.Sphere(), view = new THREE.Matrix4(), at = V(0, 0, 0);
  const put = (mesh: THREE.InstancedMesh, p: (typeof places)[number], fade: number) => {
    const i = mesh.count;
    if (i >= mesh.instanceMatrix.count) return;
    mesh.count++;
    mesh.setMatrixAt(i, p.matrix);
    mesh.geometry.attributes.look.setXYZW(i, p.t.tint, fade, p.phase, 0);
  };
  const flush = (meshes: THREE.InstancedMesh[]) => {
    for (const m of meshes) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.geometry.attributes.look.needsUpdate = true;
    }
  };
  const farMesh = farCards.mesh;
  return {
    group, portraits, limbSheet, treeSheet,
    /** Choose how each tree is drawn for this look into the woods. */
    /** `detail`: 1, or less for small machines: then the simpler trees begin nearer by. */
    arrange(camera: THREE.PerspectiveCamera, detail = 1): void {
      const eye = camera.position;
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const seen = [...nearBatches.flat(), ...limbBatches.flat(), farMesh];
      for (const m of seen) m.count = 0;
      const { twigs, limbs: far1, blend, far: gone } = LEVELS;
      for (const p of places) {
        const { t, f } = p;
        const d = Math.hypot(t.x - eye.x, t.z - eye.z);
        ball.center.set(t.x, t.y + (f.tall * t.size) / 2, t.z);
        ball.radius = f.tall * t.size * 0.56;
        if (!frustum.intersectsSphere(ball)) continue;
        // 1 all there, 0 gone; the next level takes over the dots that this one leaves, hence the sign.
        const small = Math.min(1, 0.3 + (f.tall * t.size) / 14) * detail;
        const a = clamp((twigs * small + blend - d) / blend), b = clamp((far1 * small + gone - d) / gone);
        if (a > 0) for (const m of nearBatches[p.n]) put(m, p, a);
        if (a < 1 && b > 0) for (const m of limbBatches[p.n]) put(m, p, a > 0 ? -a : b);
        if (b < 1) {
          const i = farMesh.count;
          farMesh.count++;
          farMesh.setMatrixAt(i, p.matrix);
          farMesh.geometry.attributes.look.setXYZW(i, t.tint, 1, p.phase, 0);
          farCards.part.setXYZW(i, ...p.part);
        }
      }
      farCards.part.needsUpdate = true;
      flush(seen);
    },
    /** Choose which trees throw their shadows on the ground round the reader. */
    shade(light: THREE.DirectionalLight, half: number): void {
      const meshes = shadeBatches.flat();
      for (const m of meshes) m.count = 0;
      light.shadow.updateMatrices(light);
      const toLight = light.shadow.camera.matrixWorldInverse;
      for (const p of places) {
        const reach = half + p.f.wide * p.t.size;
        const { x: x0, y: y0 } = at.set(p.t.x, p.t.y, p.t.z).applyMatrix4(toLight);
        const { x: x1, y: y1 } = at.set(p.t.x, p.t.y + p.f.tall * p.t.size, p.t.z).applyMatrix4(toLight);
        if (Math.min(x0, x1) > reach || Math.max(x0, x1) < -reach || Math.min(y0, y1) > reach || Math.max(y0, y1) < -reach) continue;
        for (const m of shadeBatches[p.n]) put(m, p, 1);
      }
      flush(meshes);
    },
  };
}
