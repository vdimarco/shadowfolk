/** Checks the puppet hands: every shape wakes its creature or is the right tool, wherever it is moved or turned. */
import { LEVELS } from '../src/game/levels.js';
import { poseToJoints } from '../src/game/hand-model.js';
import { PadReader, Puppet, PUPPET_SHAPES } from '../src/game/puppet.js';
import { GRID_H, GRID_W, Matcher, projectHand, rasterize, SegmentBuffer, SEGS_PER_HAND } from '../src/game/silhouette.js';
import { classify, handFeatures } from '../src/game/tools.js';

let fails = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!ok) fails++;
};
const still = { x: 0, y: 0, turn: 0 };
const settle = (p: Puppet, move = still, s = 1) => {
  for (let i = 0; i < s * 60; i++) p.update(1 / 60, move);
  for (let i = 0; i < 60; i++) p.update(1 / 60, still);
};
const shadow = (p: Puppet) => {
  const segs = new SegmentBuffer();
  segs.clear();
  if (p.present.right) projectHand(p.joints.right, segs, 0, { forearm: true, shoulderX: 0.18 });
  if (p.present.left) projectHand(p.joints.left, segs, SEGS_PER_HAND, { forearm: true, shoulderX: -0.18 });
  const mask = new Uint8Array(GRID_W * GRID_H);
  return { mask, area: rasterize(segs, mask) };
};
const matcherFor = (id: string) => {
  const segs = new SegmentBuffer();
  segs.clear();
  LEVELS.find((l) => l.id === id)!.hands.forEach((h, k) => projectHand(poseToJoints(h), segs, k * SEGS_PER_HAND));
  const mask = new Uint8Array(GRID_W * GRID_H);
  rasterize(segs, mask);
  const m = new Matcher();
  m.setTarget(mask);
  return m;
};

const matchers = LEVELS.map((l) => ({ l, m: matcherFor(l.id) }));
for (const { l, m } of matchers) {
  const i = PUPPET_SHAPES.findIndex((s) => s.id === l.id);
  for (const [name, move] of [['at rest', still], ['moved left and up', { x: -0.4, y: 0.3, turn: 0 }], ['turned a little', { x: 0, y: 0, turn: 0.15 }]] as const) {
    const p = new Puppet();
    p.select(i);
    settle(p, move);
    const score = m.score(shadow(p).mask, true);
    check(score >= l.threshold, `${l.id} ${name}: ${score.toFixed(2)} (needs ${l.threshold})`);
  }
  const scores = PUPPET_SHAPES.map((s, k) => {
    const p = new Puppet();
    p.select(k);
    settle(p);
    return { id: s.id, v: m.score(shadow(p).mask, true) };
  }).sort((a, b) => b.v - a.v);
  check(scores[0].id === l.id, `${l.id}: its own shape fits best (then ${scores[1].id}, ${scores[1].v.toFixed(2)})`);
}

for (const [id, tool] of [['moth', 'sieve'], ['fist', 'stone'], ['flat', 'slide'], ['cup', 'bowl']] as const) {
  const p = new Puppet();
  p.select(PUPPET_SHAPES.findIndex((s) => s.id === id));
  settle(p);
  const f = handFeatures(p.joints.right, 'right', { ext: 0, spread: 0, palmUp: 0 });
  check(classify(f, null) === tool, `${id} is the ${tool} (ext ${f.ext.toFixed(2)}, spread ${f.spread.toFixed(2)}, palm up ${f.palmUp.toFixed(2)})`);
}
{
  const p = new Puppet();
  p.select(PUPPET_SHAPES.findIndex((s) => s.id === 'cup'));
  settle(p);
  const up = handFeatures(p.joints.right, 'right', { ext: 0, spread: 0, palmUp: 0 }).palmUp;
  settle(p, { x: 0, y: 0, turn: 1 }, 2);
  const down = handFeatures(p.joints.right, 'right', { ext: 0, spread: 0, palmUp: 0 }).palmUp;
  check(up > 0.5 && down < 0, `the cup holds rain, and turning it pours (${up.toFixed(2)} -> ${down.toFixed(2)})`);
}
{
  const p = new Puppet();
  p.select(4);
  p.update(1 / 60, still);
  check(p.present.left && p.present.right, 'the bird uses both hands');
  p.select(1);
  p.update(1 / 60, still);
  check(!p.present.left && p.present.right, 'the hare uses one hand');
  p.step(-1);
  p.step(-1);
  check(p.shape.id === 'cup', 'stepping back from the first shape goes to the last');
  p.stop();
  check(!p.active && !p.present.right, 'stopping hides the puppet hands');
}
{
  const r = new PadReader();
  const got: string[] = [];
  const pad = { buttons: [{ pressed: true }, { pressed: false }, { pressed: false }, { pressed: false }, { pressed: false }, { pressed: false }], axes: [0, 0, 0.05, -1] };
  r.read(pad, (a) => got.push(a));
  r.read(pad, (a) => got.push(a));
  check(got.join() === 'next-shape', 'a held trigger counts once');
  const [sx, sy] = PadReader.stick(pad);
  check(sx === 0 && sy === 1, 'the stick has a dead zone, and up is up');
}
console.log(fails ? `\n${fails} puppet checks failed` : '\nall puppet checks pass');
process.exit(fails ? 1 : 0);
