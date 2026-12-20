import test from 'node:test';
import assert from 'node:assert/strict';
import { perft, createInitialState, loadPosition, notationToMove, applyMove } from './engine';
import { OPENINGS_BOOK } from './ai';
import { PUZZLES } from './trainingData';
import { runSelfTests } from './selfTests';

test('runSelfTests passes every single automated check with 0 failures', () => {
  const summary = runSelfTests();
  const failures = summary.results.filter((r) => !r.pass);
  assert.equal(
    failures.length,
    0,
    `Self-test failures:\n${failures.map((f) => `[${f.group}] ${f.name}: ${f.error}`).join('\n')}`
  );
  assert.ok(summary.total >= 90, `Expected >=90 self-tests, ran ${summary.total}`);
});

test('perft(5) matches exact standard American Checkers value 7361', () => {
  const s = createInitialState();
  assert.equal(perft(s, 5), 7361);
});

test('all opening book lines are strictly legal', () => {
  for (const line of OPENINGS_BOOK) {
    let cur = createInitialState();
    for (const nota of line.moves) {
      const mv = notationToMove(cur, nota);
      assert.ok(mv, `Illegal move ${nota} in opening "${line.name}"`);
      const res = applyMove(cur, mv);
      assert.ok(res.state, res.error);
      cur = res.state;
    }
  }
});

test('all 16 training puzzles validate and execute cleanly', () => {
  for (const p of PUZZLES) {
    const loaded = loadPosition(p.diagram, p.toMove);
    assert.ok(loaded.state, `Puzzle ${p.id} invalid: ${loaded.error}`);
    let cur = loaded.state;
    for (const nota of p.solution) {
      const mv = notationToMove(cur, nota);
      assert.ok(mv, `Puzzle ${p.id} solution move "${nota}" invalid`);
      const res = applyMove(cur, mv);
      assert.ok(res.state, res.error);
      cur = res.state;
    }
  }
});
