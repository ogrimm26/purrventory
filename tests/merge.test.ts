/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compact, mergeRow, sameMembers, samePlaces, type Clock, type RowState } from '../src/domain/merge.ts';

let seed = 7;
const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const FIELDS = ['a', 'b', 'c', 'd'];
/** As phones make them: a (time, phone) pair is one change, so it always carries the same value. */
const state = (): RowState => {
  const c: Record<string, Clock> = { '*': [rnd(4), `p${rnd(3)}`] };
  for (const f of FIELDS) if (rnd(2)) c[f] = [rnd(6), `p${rnd(3)}`];
  const v = Object.fromEntries(FIELDS.map((f) => [f, `${f}@${(c[f] ?? c['*']).join('/')}`]));
  return { t: 'stock', id: 'x', v, c };
};
const full = (s: RowState) => Object.fromEntries(FIELDS.map((f) => [f, [s.v[f], s.c[f] ?? s.c['*']]]));
const merge = (a: RowState, b: RowState) => mergeRow(a, b).row;

test('merging is commutative, associative and idempotent', () => {
  for (let k = 0; k < 3000; k++) {
    const [a, b, c] = [state(), state(), state()];
    assert.deepEqual(full(merge(a, b)), full(merge(b, a)));
    assert.deepEqual(full(merge(merge(a, b), c)), full(merge(a, merge(b, c))));
    assert.deepEqual(full(merge(a, a)), full(a));
    assert.equal(mergeRow(merge(a, b), b).changed, false);
  }
});

test('each field keeps its later change', () => {
  const a: RowState = { t: 'stock', id: 'x', v: { place: 'Freezer', pct: 60 }, c: { '*': [1, 'a'], place: [5, 'a'] } };
  const b: RowState = { t: 'stock', id: 'x', v: { place: 'Door', pct: 25 }, c: { '*': [1, 'a'], pct: [6, 'b'] } };
  assert.deepEqual(merge(a, b).v, { place: 'Freezer', pct: 25 });
});

test('a field the other phone’s older app doesn’t know survives', () => {
  const mine: RowState = { t: 'stock', id: 'x', v: { a: 1, fresh: 'new' }, c: { '*': [1, 'a'] } };
  const old: RowState = { t: 'stock', id: 'x', v: { a: 2 }, c: { '*': [9, 'b'] } };
  assert.deepEqual(merge(mine, old).v, { a: 2, fresh: 'new' });
  assert.deepEqual(merge(old, mine).v, { a: 2, fresh: 'new' });
});

test('compact keeps every clock', () => {
  const c: Record<string, Clock> = { a: [1, 'p'], b: [2, 'q'], c: [1, 'p'] };
  assert.deepEqual(compact(c), { '*': [1, 'p'], b: [2, 'q'] });
});

test('two kitchens set up apart: the same shelves and cats are found by name', () => {
  const mine = [
    { id: 'f1', name: 'Fridge', parent_id: null, storage: 'fridge' },
    { id: 'd1', name: 'Door', parent_id: 'f1', storage: 'fridge' },
    { id: 'x1', name: 'Loft', parent_id: null, storage: 'shelf' },
  ];
  const theirs = [
    { id: 'f2', name: 'fridge ', parent_id: null, storage: 'fridge' },
    { id: 'd2', name: 'Door', parent_id: 'f2', storage: 'fridge' },
    { id: 'c2', name: 'Door', parent_id: null, storage: 'fridge' },
  ];
  assert.deepEqual(samePlaces(mine, theirs), { f1: 'f2', d1: 'd2' });
  assert.deepEqual(samePlaces(theirs, theirs), {});
  assert.deepEqual(sameMembers([{ id: 'a', name: 'Priya' }], [{ id: 'b', name: 'priya' }]), { a: 'b' });
});
