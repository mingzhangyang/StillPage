import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

const rad = MathUtils.degToRad;
const { clamp, lerp, smoothstep } = MathUtils;

export const READING_PITCH = rad(-61);
export const SHELF_PITCH = rad(3);
const MIN_PITCH = rad(-68);
const MAX_PITCH = rad(38);
const MAX_YAW = rad(80);
/** Turning this far right while leaning over a single page moves on to the other one. */
const PAGE_YAW = rad(24);

export const PAGE = { width: 0.21, height: 0.3 };

/**
 * The reader's head. It turns about the neck rather than about the eyes, so
 * every glance also shifts the viewpoint a little; that shift is what makes
 * near things slide across far ones.
 */
export class Head {
  /** Radians; positive is to the left. */
  yaw = 0;
  pitch = READING_PITCH;
  leanX = 0;
  leanY = 0;
  private target = { yaw: 0, pitch: READING_PITCH, leanX: 0, leanY: 0 };
  /** Too narrow to show both pages at a readable size. */
  private singlePage = false;
  private readingFov = 40;

  constructor(private camera: PerspectiveCamera) {}

  turn(yaw: number, pitch: number): void {
    this.target.yaw = clamp(this.target.yaw + yaw, -MAX_YAW, MAX_YAW);
    this.target.pitch = clamp(this.target.pitch + pitch, MIN_PITCH, MAX_PITCH);
  }

  lookAt(yaw: number, pitch: number): void {
    this.target.yaw = yaw;
    this.target.pitch = pitch;
  }

  /** Metres the head drifts sideways and up. */
  lean(x: number, y: number): void {
    this.target.leanX = x;
    this.target.leanY = y;
  }

  /** Over a single page, come to rest on one page or the other, not between. */
  settle(): void {
    const right = -this.target.yaw;
    if (this.singlePage && this.isReading && right > 0 && right < PAGE_YAW) {
      this.target.yaw = right > PAGE_YAW / 3 ? -PAGE_YAW : 0;
    }
  }

  get isReading(): boolean {
    return this.target.pitch < rad(-40);
  }

  resize(width: number, height: number): void {
    const aspect = width / height;
    this.singlePage = aspect < 1;
    const distance = 0.61;
    const fitHeight = (PAGE.height * 1.3) / 2 / distance;
    const across = this.singlePage ? PAGE.width * 1.2 : PAGE.width * 2.6;
    const fitWidth = across / 2 / distance / aspect;
    this.readingFov = MathUtils.radToDeg(2 * Math.atan(Math.max(fitHeight, fitWidth)));
    this.camera.aspect = aspect;
  }

  /** Advance by `dt` seconds. Returns false once the head has come to rest. */
  update(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 6);
    let moving = false;
    for (const key of ['yaw', 'pitch', 'leanX', 'leanY'] as const) {
      const gap = this.target[key] - this[key];
      if (Math.abs(gap) > 0.0002) {
        this[key] += gap * k;
        moving = true;
      } else {
        this[key] = this.target[key];
      }
    }
    this.pose();
    return moving;
  }

  private pose(): void {
    // 1 when bent over the book, 0 when sitting up.
    const down = 1 - smoothstep(this.pitch, rad(-50), rad(-18));

    let yaw = this.yaw;
    let x = 0;
    if (this.singlePage) {
      const across = clamp(-yaw, 0, PAGE_YAW);
      x = lerp(-PAGE.width / 2, PAGE.width / 2, across / PAGE_YAW) * down;
      yaw += across * down;
    }

    const { camera } = this;
    camera.rotation.set(this.pitch, yaw, 0, 'YXZ');
    // From neck to eyes: 10 cm up and 11 cm forward.
    const eyes = new Vector3(0, 0.1, -0.11).applyEuler(camera.rotation);
    const neck = new Vector3(x, lerp(0.5, 0.58, down), lerp(0.6, 0.45, down));
    const drift = new Vector3(this.leanX, this.leanY, 0).applyEuler(camera.rotation);
    camera.position.copy(neck).add(eyes).add(drift);
    camera.fov = lerp(this.singlePage ? 66 : 56, this.readingFov, down);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
