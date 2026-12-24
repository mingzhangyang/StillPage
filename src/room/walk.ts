import * as THREE from 'three';
import { PAGE, PAPER_Y } from './furniture';
import { HALL } from './light';

const { FLOOR, WALL, FRONT, NAVE, CELL, FIRST, STACKS, BACK } = HALL;
const rad = THREE.MathUtils.degToRad;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** Where the neck is while sitting at the desk, and how high while standing. */
const SEAT = new THREE.Vector3(0, 0.5, 0.6);
const STANDING = FLOOR + 1.52;
/** From neck to eyes. Every glance also shifts the viewpoint a little, which makes near things slide across far ones. */
const EYES = new THREE.Vector3(0, 0.1, -0.11);

export const READING = rad(-61);
export const AHEAD = -0.32;
/** Looking up from the page while a book is being put down. */
export const DESK_VIEW = -0.62;
/** Turning this far right while bent over a single page moves on to the other one. */
const PAGE_YAW = rad(24);
/** From the eyes to the page. */
const DISTANCE = 0.61;
const PACE = 1.7;

type Box = [x0: number, x1: number, z0: number, z1: number];
const FURNITURE: Box[] = [
  [-0.95, 0.95, -0.62, 0.36], // desk
  ...Array.from({ length: STACKS }, (_, i) => [-1, 1].map((s): Box => {
    const z = FIRST - i * CELL;
    return [s > 0 ? NAVE : -WALL, s > 0 ? WALL : -NAVE, z - 0.33, z + 0.33];
  })).flat(),
  [2.9, 3.8, FIRST - 1.5 * CELL - 0.4, FIRST - 1.5 * CELL + 0.45], // armchairs
  [-1, -0.1, BACK, BACK + 1.35],
];

/** Move a point out of the furniture and walls: back to the side it came `from`, or else to the nearest free spot. */
export function keepClear(p: THREE.Vector2, from: THREE.Vector2 | null, r = 0.28): THREE.Vector2 {
  p.x = clamp(p.x, -WALL + 0.35, WALL - 0.35);
  p.y = clamp(p.y, BACK + 0.75, FRONT - 0.3);
  for (const [x0, x1, z0, z1] of FURNITURE) {
    if (p.x <= x0 - r || p.x >= x1 + r || p.y <= z0 - r || p.y >= z1 + r) continue;
    if (!from) {
      const out = [p.x - (x0 - r), x1 + r - p.x, p.y - (z0 - r), z1 + r - p.y];
      const side = out.indexOf(Math.min(...out));
      if (side === 0) p.x = x0 - r;
      else if (side === 1) p.x = x1 + r;
      else if (side === 2) p.y = z0 - r;
      else p.y = z1 + r;
    } else if (from.y >= z1 + r - 0.001) p.y = z1 + r;
    else if (from.y <= z0 - r + 0.001) p.y = z0 - r;
    else if (from.x >= x1 + r - 0.001) p.x = x1 + r;
    else if (from.x <= x0 - r + 0.001) p.x = x0 - r;
    else p.copy(from);
  }
  return p;
}

/* ---------- The way round the furniture: over a grid of 12 cm squares, then pulled straight ---------- */

const GRID = 0.12;
const COLS = Math.floor((WALL * 2) / GRID);
const ROWS = Math.floor((FRONT - BACK) / GRID);
const square = (i: number) => new THREE.Vector2(-WALL + ((i % COLS) + 0.5) * GRID, BACK + (Math.floor(i / COLS) + 0.5) * GRID);
let floor: boolean[] | null = null;

function findWay(start: THREE.Vector2, goal: THREE.Vector2): THREE.Vector2[] {
  const open = (floor ??= Array.from({ length: COLS * ROWS }, (_, i) => {
    const p = square(i);
    return keepClear(p.clone(), null).distanceTo(p) < 0.001;
  }));
  const nearest = (p: THREE.Vector2) => {
    let best = 0;
    let least = Infinity;
    open.forEach((free, i) => {
      if (!free) return;
      const d = square(i).distanceToSquared(p);
      if (d < least) { least = d; best = i; }
    });
    return best;
  };
  const from = nearest(start);
  const to = nearest(goal);
  const came = new Int32Array(open.length).fill(-1);
  const cost = new Float32Array(open.length).fill(Infinity);
  const queue = new Set([from]);
  cost[from] = 0;
  while (queue.size) {
    let at = -1;
    let least = Infinity;
    for (const i of queue) {
      const f = cost[i] + square(i).distanceTo(goal) / GRID;
      if (f < least) { least = f; at = i; }
    }
    if (at === to) break;
    queue.delete(at);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = (at % COLS) + dx;
      const r = Math.floor(at / COLS) + dz;
      const next = r * COLS + c;
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || !open[next]) continue;
      const g = cost[at] + Math.hypot(dx, dz);
      if (g < cost[next] - 1e-4) { cost[next] = g; came[next] = at; queue.add(next); }
    }
  }
  const path = [goal];
  for (let i = to; i !== -1; i = came[i]) path.unshift(square(i));
  path[0] = start;
  const clear = (a: THREE.Vector2, b: THREE.Vector2) => {
    const n = Math.ceil(a.distanceTo(b) / 0.05);
    for (let i = 1; i < n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (keepClear(p.clone(), null, 0.27).distanceTo(p) > 0.001) return false;
    }
    return true;
  };
  const way: THREE.Vector2[] = [];
  for (let i = 0; i < path.length - 1; ) {
    let j = path.length - 1;
    while (j > i + 1 && !clear(path[i], path[j])) j--;
    way.push(path[j]);
    i = j;
  }
  return way;
}

/** The reader: sitting at the desk, bent over the open book, or walking about. */
export class Walker {
  readonly neck = SEAT.clone();
  readonly look = { yaw: 0, pitch: READING };
  /** Where the head is turning to. */
  readonly aim = { yaw: 0, pitch: READING };
  /** Keys held down: w a s d and the arrows. */
  readonly keys = new Set<string>();
  seated = true;
  private sit = 1; // eases between standing and sitting
  private rising = false; // on the way out from behind the desk
  private route: THREE.Vector2[] = [];
  private readonly speed = new THREE.Vector2();
  /** Too narrow to show both pages at a readable size. */
  private single = false;
  private readingFov = 40;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.single = width < height;
    const tall = (PAGE.height * 1.3) / 2 / DISTANCE;
    const wide = (PAGE.width * (this.single ? 1.16 : 2.6)) / 2 / DISTANCE / this.camera.aspect;
    this.readingFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(tall, wide)));
  }

  /** Metres on the page that fill the height of the view while reading. */
  get readingHeight(): number {
    return 2 * DISTANCE * Math.tan(rad(this.readingFov / 2));
  }

  /** 1 bent over the open book, 0 sitting up or standing. */
  private bent(pitch: number): number {
    return this.sit * (1 - smoothstep(pitch, rad(-50), rad(-18)));
  }

  /** Whether the reader is bent over the book, or about to be. */
  get reading(): boolean {
    return this.seated && this.bent(this.aim.pitch) > 0.5;
  }

  /** Whether the open book fills the view. */
  get overBook(): boolean {
    return this.bent(this.look.pitch) > 0.98;
  }

  /** On the way somewhere, or not yet at rest. */
  get walking(): boolean {
    return this.route.length > 0 || this.speed.length() >= 0.12;
  }

  turn(yaw: number, pitch: number): void {
    this.aim.yaw += yaw;
    this.aim.pitch = clamp(this.aim.pitch + pitch, -1.25, 0.9);
  }

  lookAt(yaw: number, pitch: number): void {
    this.aim.yaw = yaw;
    this.aim.pitch = pitch;
  }

  /** Turn towards a point, the short way round. */
  face(at: THREE.Vector3): void {
    const dx = at.x - this.neck.x;
    const dz = at.z - this.neck.z;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(at.y - (this.seated ? SEAT.y : STANDING) - EYES.y, Math.hypot(dx, dz)) * 0.8;
    // Any lower, and someone sitting would bend over the open book.
    this.lookAt(yaw + Math.PI * 2 * Math.round((this.look.yaw - yaw) / (Math.PI * 2)), this.seated ? Math.max(pitch, -0.45) : pitch);
  }

  /** Over a single page, come to rest on one page or the other, not between. */
  settle(): void {
    const right = -this.aim.yaw;
    if (this.single && this.reading && right > 0 && right < PAGE_YAW) this.aim.yaw = right > PAGE_YAW / 3 ? -PAGE_YAW : 0;
  }

  walkTo(x: number, z: number): void {
    // The chair is behind the desk: step out of it first.
    const start = keepClear(new THREE.Vector2(this.neck.x, this.neck.z), null);
    this.route = findWay(start, keepClear(new THREE.Vector2(x, z), null));
    if (this.seated) {
      this.rising = true;
      if (this.aim.pitch < -0.25) this.aim.pitch = -0.06;
    }
    this.seated = false;
  }

  halt(): void {
    this.route = [];
  }

  /** Be at the end of the way at once; the view is covered meanwhile. */
  arrive(): void {
    const end = this.route.at(-1);
    this.halt();
    this.rising = false;
    this.speed.set(0, 0);
    this.sit = 0;
    if (end) this.neck.set(end.x, STANDING, end.y);
    this.pose();
  }

  /** Be in the chair at once; the view is covered meanwhile. */
  sitDown(pitch: number): void {
    this.halt();
    this.keys.clear();
    this.speed.set(0, 0);
    this.seated = true;
    this.sit = 1;
    this.rising = false;
    this.neck.copy(SEAT);
    this.look.yaw = this.aim.yaw = 0;
    this.look.pitch = this.aim.pitch = pitch;
    this.pose();
  }

  /** Advance by `dt` seconds. Returns false once everything has come to rest. */
  step(dt: number, calm = false): boolean {
    const { keys, neck, look, aim, speed } = this;
    const forward = +(keys.has('w') || keys.has('arrowup')) - +(keys.has('s') || keys.has('arrowdown'));
    const across = +keys.has('d') - +keys.has('a');
    aim.yaw += (+keys.has('arrowleft') - +keys.has('arrowright')) * dt * 1.4;
    const want = new THREE.Vector2();
    if (this.seated && (forward || across)) this.walkTo(0, -1.45);
    if (this.rising && (neck.z < -0.95 || !this.route.length)) this.rising = false;
    if ((forward || across) && !this.rising) {
      this.route = [];
      want.set(across, -forward).normalize();
      const s = Math.sin(look.yaw);
      const c = Math.cos(look.yaw);
      want.set(want.x * c + want.y * s, -want.x * s + want.y * c).multiplyScalar(PACE);
    } else if (this.route.length) {
      const more = this.route.length > 1;
      const to = this.route[0].clone().sub(new THREE.Vector2(neck.x, neck.z));
      const left = to.length();
      if (left < (more ? 0.12 : 0.02)) this.route.shift();
      else want.copy(to).multiplyScalar((more ? PACE : Math.min(PACE, left * 2.2)) / left);
    }
    speed.lerp(want, 1 - Math.exp(-dt * 5));
    if (!this.seated) {
      const from = new THREE.Vector2(neck.x, neck.z);
      const next = from.clone().addScaledVector(speed, dt);
      if (!this.route.length && !this.rising) keepClear(next, from);
      neck.x = next.x;
      neck.z = next.y;
    }
    const height = this.seated ? SEAT.y : STANDING;
    const down = +this.seated;
    neck.y += (height - neck.y) * (1 - Math.exp(-dt * 2.6));
    if (Math.abs(height - neck.y) < 0.001) neck.y = height;
    this.sit += (down - this.sit) * (1 - Math.exp(-dt * 4));
    if (Math.abs(down - this.sit) < 0.002) this.sit = down;
    const k = calm ? 1 : 1 - Math.exp(-dt * 7);
    let turning = false;
    for (const way of ['yaw', 'pitch'] as const) {
      const gap = aim[way] - look[way];
      if (Math.abs(gap) > 0.0003) { look[way] += gap * k; turning = true; } else look[way] = aim[way];
    }
    this.pose();
    return turning || keys.size > 0 || this.route.length > 0 || speed.length() > 0.004 || neck.y !== height || this.sit !== down;
  }

  /** Bending over the book brings the eyes nearer and narrows the view to the spread, or to one page of it. */
  private pose(): void {
    const { camera, look, neck } = this;
    const down = this.bent(look.pitch);
    let { yaw } = look;
    let x = 0;
    if (this.single) {
      const across = clamp(-yaw, 0, PAGE_YAW);
      x = lerp(-PAGE.width / 2, PAGE.width / 2, across / PAGE_YAW) * down * 0.94;
      yaw += across * down;
    }
    camera.rotation.set(look.pitch, yaw, 0, 'YXZ');
    camera.position.copy(EYES).applyEuler(camera.rotation).add(neck)
      .lerp(new THREE.Vector3(x, PAPER_Y + DISTANCE * Math.sin(-READING), DISTANCE * Math.cos(READING)), down);
    camera.fov = lerp(this.single ? 72 : 58, this.readingFov, down);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
