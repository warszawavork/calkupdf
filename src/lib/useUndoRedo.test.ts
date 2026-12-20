import test from "node:test";
import assert from "node:assert/strict";
import {
  createUndoHistory,
  pushHistorySnapshot,
  undoHistoryStep,
  redoHistoryStep,
} from "./useUndoRedo";

test("undo/redo history pushes, undoes, redoes, and clears future on branch", () => {
  let h = createUndoHistory({ total: 100 });
  h = pushHistorySnapshot(h, { total: 200 });
  h = pushHistorySnapshot(h, { total: 300 });
  assert.equal(h.past.length, 2);
  assert.equal(h.present.total, 300);

  h = undoHistoryStep(h);
  assert.equal(h.present.total, 200);
  assert.equal(h.future.length, 1);

  h = redoHistoryStep(h);
  assert.equal(h.present.total, 300);
  assert.equal(h.future.length, 0);

  h = undoHistoryStep(h);
  h = pushHistorySnapshot(h, { total: 250 });
  assert.equal(h.present.total, 250);
  assert.equal(h.future.length, 0);
});

test("undo/redo respects maxPast limit safely", () => {
  let h = createUndoHistory(0);
  for (let i = 1; i <= 10; i++) {
    h = pushHistorySnapshot(h, i, 3);
  }
  assert.equal(h.past.length, 3);
  assert.deepEqual(h.past, [7, 8, 9]);
  assert.equal(h.present, 10);
});
