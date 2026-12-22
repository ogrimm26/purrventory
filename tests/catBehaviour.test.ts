import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCat, EVENT_S, HOLD_S, stepCat, type CatEventKind, type CatState, type Temper } from '../src/cats/behaviour.ts';
import type { RigData } from '../src/cats/rig.ts';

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

test('events move the head and lids smoothly and leave nothing behind', () => {
  for (const kind of ['pet', 'perk', 'blink', 'duck'] as CatEventKind[]) {
    const a = createCat(rig, 5);
    const b = createCat(rig, 5);
    run(a, 3);
    run(b, 3);
    let most = 0;
    let lid = 0;
    let before = a.pose.rot[HEAD];
    let step = 0;
    for (let t = 0; t < EVENT_S[kind] + 1; t += DT) {
      stepCat(a, DT, 'calm', { id: 1, kind });
      stepCat(b, DT, 'calm');
      most = Math.max(most, Math.abs(a.evHead) + a.evY / 100);
      lid = Math.max(lid, a.lid);
      step = Math.max(step, Math.abs(a.pose.rot[HEAD] - before));
      before = a.pose.rot[HEAD];
    }
    assert.ok(step < 0.02, `${kind}: the head turns at most a degree a frame (${step})`);
    if (kind !== 'blink') assert.ok(most > 0.02, `${kind} moves the head`);
    if (kind === 'blink' || kind === 'pet') assert.ok(lid > 0.98, `${kind} closes the eyes`);
    assert.ok(Math.abs(a.evHead) + Math.abs(a.evY) + a.evLid + Math.abs(a.evTail) + a.evBusy < 1e-3, `${kind} ends`);
    assert.equal(a.evStart, -1);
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
