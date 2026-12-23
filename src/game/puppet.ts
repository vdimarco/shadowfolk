/**
 * Puppet hands: play without hand tracking. A controller or a keyboard picks
 * one of nine hand shapes, moves it and turns it, and the shape casts the same
 * shadow a real hand would. The PICO Emulator has no hands unless a webcam is
 * set up, so without this the game could not be played there at all.
 *
 * Pure math, no Three.js and no DOM, so Node tests can use it.
 */
import { type Handedness, type HandPose, JOINT_COUNT, poseToJoints } from './hand-model.js';
import { LEVELS } from './levels.js';

export interface PuppetShape {
  id: string;
  name: string;
  hands: HandPose[];
  /** Turn (degrees) that shows the shape at its usual angle. */
  tilt: number;
}

const POS: [number, number, number] = [0.06, -0.24, -0.42];

const story = (id: string, name: string): PuppetShape => {
  const l = LEVELS.find((x) => x.id === id)!;
  // a little under the shown angle, so there is room to turn it both ways
  return { id, name, hands: l.hands, tilt: (l.show ?? 0) * 0.75 };
};

/** Key 1 is the first shape, key 9 the last. */
export const PUPPET_SHAPES: PuppetShape[] = [
  {
    id: 'moth',
    name: 'Open hand',
    tilt: 0,
    // fingers spread wide enough to be the sieve in the puzzles as well as the starfish
    hands: [{ hand: 'right', pos: POS, thumb: { out: 0.9, opp: 0 }, index: { splay: 14 }, middle: { splay: 1 }, ring: { splay: -10 }, pinky: { splay: -22 } }],
  },
  story('hare', 'Hare'),
  story('crocodile', 'Crocodile'),
  story('dog', 'Dog'),
  story('bird', 'Bird'),
  story('deer', 'Deer'),
  {
    id: 'fist',
    name: 'Fist',
    tilt: 0,
    hands: [{ hand: 'right', pos: POS, thumb: { curl: 0.6, opp: 0.6 }, index: { curl: 0.95 }, middle: { curl: 0.95 }, ring: { curl: 0.95 }, pinky: { curl: 0.95 } }],
  },
  {
    id: 'flat',
    name: 'Flat hand',
    tilt: 54,
    hands: [{ hand: 'right', pos: POS, thumb: { out: 0.05, opp: 0 }, index: { splay: 2 }, middle: { splay: 0 }, ring: { splay: -2 }, pinky: { splay: -4 } }],
  },
  {
    id: 'cup',
    name: 'Cupped hand',
    tilt: 0,
    hands: [{ hand: 'right', pos: POS, rot: [70, 0, 90], thumb: { out: 0.2 }, index: { curl: 0.5, splay: 2 }, middle: { curl: 0.5 }, ring: { curl: 0.5, splay: -2 }, pinky: { curl: 0.5, splay: -4 } }],
  },
];

export interface PuppetMove {
  /** Slide speed, -1 to 1: right and up are positive. */
  x: number;
  y: number;
  /** Turn speed, -1 to 1: counterclockwise is positive. */
  turn: number;
}

const SLIDE = 0.35; // meters per second at full push
const TURN = 110; // degrees per second at full push
const MAX_X = 0.24;
const MIN_Y = -0.14;
const MAX_Y = 0.2;
const MAX_TURN = 120;
/** How fast the fingers settle into a new shape (per second). */
const SETTLE = 14;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Puppet {
  /** On while the puppet hands stand in for tracked hands. */
  active = false;
  index = 0;
  x = 0;
  y = 0;
  turn = 0;
  readonly joints = { left: new Float32Array(JOINT_COUNT * 3), right: new Float32Array(JOINT_COUNT * 3) };
  readonly present = { left: false, right: false };
  private goal = { left: new Float32Array(JOINT_COUNT * 3), right: new Float32Array(JOINT_COUNT * 3) };

  get shape(): PuppetShape {
    return PUPPET_SHAPES[this.index];
  }

  select(i: number) {
    const n = PUPPET_SHAPES.length;
    this.index = ((i % n) + n) % n;
    this.turn = 0;
    this.active = true;
  }

  /** The next shape (1) or the one before (-1). The first call only brings the hands in. */
  step(by: 1 | -1) {
    this.select(this.active ? this.index + by : this.index);
  }

  stop() {
    this.active = false;
    this.present.left = this.present.right = false;
    this.x = this.y = this.turn = 0;
  }

  update(dt: number, move: PuppetMove) {
    if (!this.active) return;
    this.x = clamp(this.x + move.x * SLIDE * dt, -MAX_X, MAX_X);
    this.y = clamp(this.y + move.y * SLIDE * dt, MIN_Y, MAX_Y);
    this.turn = clamp(this.turn + move.turn * TURN * dt, -MAX_TURN, MAX_TURN);

    const { hands, tilt } = this.shape;
    for (const h of hands) poseToJoints(h, this.goal[h.hand]);
    // turn about the middle of the palms, so the shape stays where it is
    let cx = 0, cy = 0;
    for (const h of hands) {
      const g = this.goal[h.hand];
      cx += (g[0] + g[33]) / 2 / hands.length;
      cy += (g[1] + g[34]) / 2 / hands.length;
    }
    const a = ((tilt + this.turn) * Math.PI) / 180;
    const c = Math.cos(a), s = Math.sin(a);
    const k = Math.min(1, dt * SETTLE);
    for (const side of ['left', 'right'] as Handedness[]) {
      const used = hands.some((h) => h.hand === side);
      const g = this.goal[side], out = this.joints[side];
      if (used) {
        for (let j = 0; j < JOINT_COUNT; j++) {
          const dx = g[j * 3] - cx, dy = g[j * 3 + 1] - cy;
          g[j * 3] = cx + dx * c - dy * s + this.x;
          g[j * 3 + 1] = cy + dx * s + dy * c + this.y;
        }
        if (this.present[side]) for (let i = 0; i < out.length; i++) out[i] += (g[i] - out[i]) * k;
        else out.set(g);
      }
      this.present[side] = used;
    }
  }
}

/** One controller's buttons and stick this frame, in the WebXR "xr-standard" order. */
export interface PadLike {
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

export type PadAction = 'next-shape' | 'prev-shape' | 'next' | 'book' | 'gentle';

const PAD_ACTIONS: [number, PadAction][] = [
  [0, 'next-shape'], // trigger
  [1, 'prev-shape'], // grip
  [3, 'gentle'], // stick click
  [4, 'next'], // A or X
  [5, 'book'], // B or Y
];

/** Turns held controller buttons into single presses. */
export class PadReader {
  private down = new Map<number, boolean>();

  read(pad: PadLike, emit: (a: PadAction) => void) {
    for (const [i, action] of PAD_ACTIONS) {
      const now = !!pad.buttons[i]?.pressed;
      if (now && !this.down.get(i)) emit(action);
      this.down.set(i, now);
    }
  }

  /** The stick, with a dead zone; up is positive. */
  static stick(pad: PadLike): [number, number] {
    const dead = (v: number | undefined) => (v !== undefined && Math.abs(v) > 0.15 ? v : 0);
    return [dead(pad.axes[2]), -dead(pad.axes[3])];
  }
}
