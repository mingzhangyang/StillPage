import { Matrix4, type PerspectiveCamera, Vector4 } from 'three';
import { PAGE } from './head';

/** CSS size of the open spread; matches `.print` in style.css. */
export const PRINT = { width: 1120, height: 800 };

/** Height of the flat part of the page above the desk. */
export const PAPER_Y = 0.0245;

const model = new Matrix4()
  .makeTranslation(-PAGE.width, PAPER_Y + 0.0004, -PAGE.height / 2)
  .multiply(
    // Element x runs right across the desk; element y runs towards the reader.
    new Matrix4().set(
      (PAGE.width * 2) / PRINT.width, 0, 0, 0,
      0, 0, 1, 0,
      0, PAGE.height / PRINT.height, 0, 0,
      0, 0, 0, 1,
    ),
  );

const matrix = new Matrix4();
const centre = new Vector4();

function project(camera: PerspectiveCamera, width: number, height: number): number {
  matrix
    .set(width / 2, 0, 0, width / 2, 0, -height / 2, 0, height / 2, 0, 0, 0, 0, 0, 0, 0, 1)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(model);
  return centre.set(PRINT.width / 2, PRINT.height / 2, 0, 1).applyMatrix4(matrix).w;
}

/** Lay the HTML text on the rendered page, through the same camera. */
export function placePrint(el: HTMLElement, camera: PerspectiveCamera, width: number, height: number): void {
  const w = project(camera, width, height);
  if (w <= 0.05) {
    el.style.visibility = 'hidden';
    return;
  }
  const e = matrix.elements;
  // Depth is irrelevant for a flat overlay, but the matrix must stay invertible.
  e[2] = e[6] = e[14] = 0;
  e[10] = w;
  el.style.visibility = '';
  el.style.transform = `matrix3d(${e.map((v) => (v / w).toFixed(8)).join(',')})`;
}

/** Screen pixels per CSS pixel of the print, at the middle of the spread. */
export function printScale(camera: PerspectiveCamera, width: number, height: number): number {
  const w = project(camera, width, height);
  return matrix.elements[0] / w;
}
