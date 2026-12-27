import * as THREE from 'three';
import { PAPER_Y } from '../room/furniture';
import type { Grounds } from '../room/walk';
import { ways } from '../room/ways';
import { footing, MIDDLE, ROAM, standable } from './land';
import { TOP } from './table';

/* Where one can walk on the summit: about the terrace, over to the books and the bell, and down the steps to the cairn. */

const READING = THREE.MathUtils.degToRad(-61), DISTANCE = 0.61;
/** Beside the seat, on the side of the books. */
const OUT = new THREE.Vector2(0.98, 0.95);

export const paths: Grounds = {
  seat: new THREE.Vector3(0, TOP + 0.5, 0.6),
  standing: (x, z) => footing(x, z) + 1.52,
  reading: READING, ahead: -0.13, putting: -0.62,
  bend: [THREE.MathUtils.degToRad(-50), THREE.MathUtils.degToRad(-20)], lowest: -0.34, nod: 0,
  eyes: new THREE.Vector3(0, TOP + PAPER_Y + DISTANCE * Math.sin(-READING), DISTANCE * Math.cos(READING)),
  distance: DISTANCE, margin: 1.3,
  out: OUT, beside: true, risen: (x, z) => Math.hypot(x, z - 0.8) > 0.86,
  ...ways({ middle: MIDDLE, roam: ROAM, standable, out: OUT }),
};
