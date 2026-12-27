import { Matrix4, type PerspectiveCamera, Vector4 } from 'three';

/** Both pages of an open book: how big, and how high above what it lies on. */
export interface Sheet { width: number; height: number; y: number; tilt: number }

const matrix = new Matrix4();
const model = new Matrix4();
const centre = new Vector4();

/**
 * Lay the HTML text on the rendered pages, through the same camera.
 * `size`: CSS pixels of the element; `width` and `height`: of the view; `rest`: where the book lies.
 */
export function placeText(el: HTMLElement, size: { width: number; height: number }, sheet: Sheet, camera: PerspectiveCamera, width: number, height: number, rest: Matrix4): void {
  // Element x runs right across the pages; element y runs towards the reader.
  // The two halves share one plane, even with most of the leaves on one side.
  const dx = Math.cos(sheet.tilt) * sheet.width, dy = Math.sin(sheet.tilt) * sheet.width;
  model.set(
    dx / size.width, 0, 0, -dx / 2,
    dy / size.width, 0, 1, sheet.y - dy / 2,
    0, sheet.height / size.height, 0, -sheet.height / 2,
    0, 0, 0, 1,
  );
  matrix
    .set(width / 2, 0, 0, width / 2, 0, -height / 2, 0, height / 2, 0, 0, 0, 0, 0, 0, 0, 1)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(rest)
    .multiply(model);
  const { w } = centre.set(size.width / 2, size.height / 2, 0, 1).applyMatrix4(matrix);
  if (w <= 0.05) return;
  const e = matrix.elements;
  // Depth is irrelevant for a flat overlay, but the matrix must stay invertible.
  e[2] = e[6] = e[14] = 0;
  e[10] = w;
  el.style.transform = `matrix3d(${e.map((v) => (v / w).toFixed(8)).join(',')})`;
}
