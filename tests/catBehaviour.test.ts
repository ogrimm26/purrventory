import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCat, EVENT_S, HOLD_S, stepCat, TURN_X, TURN_Y, type Act, type CatEventKind, type CatState, type Temper } from '../src/cats/behaviour.ts';
import { faceMesh, type RigData } from '../src/cats/rig.ts';
import { eyeEdges, type Edge } from '../src/cats/face.ts';

const NAMES = ['body', 'chest', 'neck', 'head', 'ear', 'flower', 'scarf', 'tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const rig = { bones: NAMES.map((name, i) => ({ name, parent: i - 1, x: 0, y: 0 })) } as unknown as RigData;
const HEAD = 3;
const DT = 1 / 60;
const run = (s: CatState, seconds: number, temper: Temper = 'calm', each?: () => void) => {
  for (let t = 0; t < seconds; t += DT) {
    stepCat(s, DT, temper);
    each?.();
  }
};

const KINDS = Object.keys(EVENT_S) as CatEventKind[];
const ASKS = (s: CatState) => Object.values(s.act).reduce((t, v) => t + Math.abs(v), 0);

test('events move the head and lids smoothly and leave nothing behind', () => {
  // the most one event may turn the head in a frame (radians): only shaking something off is quicker than the rest
  const quickest = (kind: CatEventKind) => (kind === 'yuck' ? 0.045 : 0.028);
  for (const kind of KINDS) {
    const a = createCat(rig, 5);
    run(a, 3);
    const most: Partial<Act> = {};
    let shut = 0;
    let before = a.pose.rot[HEAD];
    let step = 0;
    for (let t = 0; t < EVENT_S[kind] + 1; t += DT) {
      stepCat(a, DT, 'calm', { id: 1, kind });
      for (const k of Object.keys(a.act) as (keyof Act)[]) most[k] = Math.max(most[k] ?? 0, Math.abs(a.act[k]));
      shut = Math.max(shut, a.lid, a.joy);
      step = Math.max(step, Math.abs(a.pose.rot[HEAD] - before));
      before = a.pose.rot[HEAD];
    }
    assert.ok(step < quickest(kind), `${kind}: the head turns smoothly (${step})`);
    if (kind !== 'blink') assert.ok(most.head! + most.y! / 100 > 0.02 && most.y! > 1, `${kind} moves the head`);
    if (['blink', 'pet', 'perk', 'lick', 'yuck', 'yawn', 'nod'].includes(kind)) assert.ok(shut > 0.9, `${kind} shuts the eyes (${shut})`);
    assert.equal(most.mouth! > 0.3, ['yawn', 'chirp'].includes(kind), `${kind}: mouth`);
    assert.equal(most.tongue! > 0.8, ['lick', 'yuck'].includes(kind), `${kind}: tongue`);
    assert.ok(ASKS(a) < 2e-3, `${kind} ends (${ASKS(a)})`);
    assert.equal(a.evStart, -1);
  }
});

test('a touch shows within a tenth of a second: the eyes begin to smile and the head comes up', () => {
  for (const stroke of [false, true]) {
    const s = createCat(rig, 21);
    run(s, 2);
    for (let t = 0; t < 0.1; t += DT) stepCat(s, DT, 'calm', stroke ? null : { id: 1, kind: 'pet' }, false, stroke ? { x: 0, y: -0.4, on: true, stroke } : null);
    assert.ok(s.joy > 0.3 && s.act.y < -1, `${stroke ? 'stroked' : 'tapped'}: ${s.joy} ${s.act.y}`);
  }
});

test('stroked, it purrs on for as long as the hand stays, and is itself again soon after', () => {
  const s = createCat(rig, 8);
  run(s, 2);
  const hand = { x: 0.3, y: -0.4, on: true, stroke: true };
  let least = 1;
  for (let t = 0; t < 5; t += DT) {
    stepCat(s, DT, 'content', null, false, hand);
    if (t > 0.5) least = Math.min(least, s.joy);
  }
  assert.ok(least > 0.9, `the eyes stay shut with pleasure (${least})`);
  run(s, 1.6);
  assert.ok(s.joy < 0.02 && ASKS(s) < 0.1, `${s.joy} ${ASKS(s)}`);
});

test('it turns its face to what it is shown, quickly and without a jump, never too far, and not in its sleep', () => {
  const s = createCat(rig, 12);
  run(s, 2);
  const shown = { x: 1, y: 1, on: true, stroke: false };
  let before = s.faceX;
  let step = 0;
  for (let t = 0; t < 0.3; t += DT) {
    stepCat(s, DT, 'calm', null, false, shown);
    step = Math.max(step, Math.abs(s.faceX - before));
    before = s.faceX;
  }
  assert.ok(s.faceX > 0.8 * TURN_X && s.faceY > 0.8 * TURN_Y, `${s.faceX} ${s.faceY}`);
  assert.ok(step < 0.2 * TURN_X, `${step}`);
  for (let t = 0; t < 30; t += DT) {
    stepCat(s, DT, 'alert', t > 3 && t < 3.1 ? { id: 7, kind: 'yuck' } : null, false, { ...shown, on: t % 2 < 1 });
    assert.ok(Math.abs(s.faceX) <= 1.15 * TURN_X && Math.abs(s.faceY) <= 1.15 * TURN_Y);
  }
  const asleep = createCat(rig, 12);
  for (let t = 0; t < 2; t += DT) stepCat(asleep, DT, 'sleepy', null, false, shown);
  assert.ok(Math.abs(asleep.faceX) < 0.05 * TURN_X);
});

test('left alone it glances about, but not on a beat', () => {
  const s = createCat(rig, 40);
  const at: number[] = [];
  let away = false;
  run(s, 90, 'calm', () => {
    const now = Math.hypot(s.gazeX, s.gazeY) > 0;
    if (now && !away) at.push(s.t);
    away = now;
  });
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  assert.ok(at.length >= 6 && at.length <= 30, `${at.length} glances in 90 s`);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > 2, 'no rhythm');
});

test('awake it never looks at you through half-shut eyes: that reads as cross', () => {
  for (const temper of ['calm', 'content', 'alert'] as Temper[]) {
    const s = createCat(rig, 6);
    let half = 0;
    let n = 0;
    run(s, 120, temper, () => {
      n++;
      if (s.lid > 0.2 && s.lid < 0.8) half++;
    });
    assert.ok(half / n < 0.05, `${temper}: ${((100 * half) / n).toFixed(1)} % of the time`);
  }
});

const real: RigData = JSON.parse(/RIGS: Record<RigName, RigData> = (\{.*\});?$/m.exec(readFileSync(new URL('../src/cats/rigs.ts', import.meta.url), 'utf8'))![1]).sit;

test('the face moves as one piece: both eyes whole, the outline and the flower not at all', () => {
  const face = faceMesh(real);
  const slides = new Map(face.at.map((v, i) => [v, face.w[i]]));
  const inside = (v: number, by: number) => real.eyes.some((e) => real.pos[v * 2] > e.x - by && real.pos[v * 2] < e.x + e.w + by && real.pos[v * 2 + 1] > e.y + 15 && real.pos[v * 2 + 1] < e.y + e.h + by);
  const bone = (v: number) => real.bones[real.bi[v * 3 + [0, 1, 2].reduce((m, j) => (real.bw[v * 3 + j] > real.bw[v * 3 + m] ? j : m), 0)]].name;
  for (let v = 0; v < real.pos.length / 2; v++) {
    const w = slides.get(v) ?? 0;
    if (inside(v, 0) && bone(v) === 'head') assert.ok(w > 0.9, `eye point ${v}: ${w}`);
    if (!['head', 'neck'].includes(bone(v))) assert.ok(w < 0.6, `${bone(v)} point ${v}: ${w}`);
  }
});

test('lids: open shows the whole eye, a blink and a smile shut it all, and the two edges never cross', () => {
  const mid = (e: Edge) => (e.y0 + 2 * e.cy + e.y1) / 4;
  for (const e of real.eyes) {
    assert.ok(mid(eyeEdges(e, 0, 0).upper) <= e.y);
    const shut = eyeEdges(e, 1, 0);
    assert.ok(Math.min(mid(shut.upper), shut.upper.y0) > e.y + e.h * 0.9 && shut.lower === null);
    const smile = eyeEdges(e, 0, 1);
    assert.ok(mid(smile.lower!) - mid(smile.upper) < 1 && smile.lash.y0 > mid(smile.lash), 'an arch');
    for (let j = 0.05; j <= 1; j += 0.05)
      for (let l = 0; l <= 1; l += 0.05) {
        const { upper, lower } = eyeEdges(e, l * (1 - j), j, 1);
        assert.ok(mid(lower!) >= mid(upper) - 1e-6 && lower!.y0 >= upper.y0 - 1e-6 && lower!.y1 >= upper.y1 - 1e-6, `lid ${l} joy ${j}`);
      }
  }
});

test('an event plays once for its id, and a new one can take over without a jump', () => {
  const s = createCat(rig, 9);
  run(s, 2);
  const pet = { id: 1, kind: 'pet' as const };
  for (let t = 0; t < 0.6; t += DT) stepCat(s, DT, 'calm', pet);
  const before = [s.pose.rot[HEAD], s.lid, s.pose.rot[12]];
  stepCat(s, DT, 'calm', { id: 2, kind: 'perk' });
  [s.pose.rot[HEAD], s.lid, s.pose.rot[12]].forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 0.45 * [0.12, 1, 0.3][i], `value ${i}`));
  for (let t = 0; t < 4; t += DT) stepCat(s, DT, 'calm', { id: 2, kind: 'perk' });
  assert.equal(s.evStart, -1);
});

test('a drawn move ends the running event for good', () => {
  const s = createCat(rig, 4);
  run(s, 1);
  const pet = { id: 1, kind: 'pet' as const };
  for (let t = 0; t < 0.4; t += DT) stepCat(s, DT, 'calm', pet);
  for (let t = 0; t < 0.2; t += DT) stepCat(s, DT, 'calm', pet, true);
  assert.equal(s.evStart, -1);
  stepCat(s, DT, 'calm', pet);
  assert.equal(s.evStart, -1);
});

test('hold brings the cat to the exact drawing in time for a drawn move, and it comes back to life gently', () => {
  for (const temper of ['calm', 'content', 'alert', 'sleepy'] as Temper[]) {
    const s = createCat(rig, 3);
    run(s, 9, temper);
    for (let t = 0; t <= HOLD_S + DT; t += DT) stepCat(s, DT, temper, null, true);
    assert.equal(s.live, 0);
    assert.ok(s.pose.rot.every((r) => Math.abs(r) < 1e-9) && s.pose.sy.every((v) => v === 1) && s.lid === 0, temper);
    const tail = s.pose.rot[12];
    stepCat(s, DT, temper);
    assert.ok(Math.abs(s.pose.rot[12] - tail) < 0.005);
  }
});
