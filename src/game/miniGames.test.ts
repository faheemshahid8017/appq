import assert from 'node:assert/strict';
import test from 'node:test';
import {
  C4_COLS,
  C4_ROWS,
  checkC4Winner,
  checkTttWinner,
  createEmptyC4Board,
  createEmptyTttBoard,
  createMemoryDeck,
  dropC4Disc,
  generateMathQuestion,
  pickC4BotCol,
  pickTttBotMove,
} from './miniGames';

test('Tic-Tac-Toe detects wins, draws, and blocks threats', () => {
  const b = createEmptyTttBoard();
  assert.equal(checkTttWinner(b).winner, 0);

  // Diagonal win
  b[0] = 1;
  b[4] = 1;
  b[8] = 1;
  const win = checkTttWinner(b);
  assert.equal(win.winner, 1);
  assert.deepEqual(win.line, [0, 4, 8]);

  // Bot must block immediate threat
  const threat = createEmptyTttBoard();
  threat[0] = 1;
  threat[1] = 1;
  assert.equal(pickTttBotMove(threat, 2, true), 2);

  // Draw detection
  const drawBoard = [1, 2, 1, 1, 2, 2, 2, 1, 1] as const;
  const dRes = checkTttWinner(drawBoard);
  assert.equal(dRes.winner, 0);
  assert.equal(dRes.isDraw, true);
});

test('Connect Four drops with gravity and detects 4-in-a-row', () => {
  let board = createEmptyC4Board();
  assert.equal(board.length, C4_ROWS * C4_COLS);

  // Stack 4 vertical red discs in col 3
  for (let i = 0; i < 4; i++) {
    const drop = dropC4Disc(board, 3, 1);
    assert.ok(drop);
    assert.equal(drop.row, C4_ROWS - 1 - i);
    board = drop.board;
  }
  const vWin = checkC4Winner(board);
  assert.equal(vWin.winner, 1);
  assert.equal(vWin.cells.length, 4);

  // Diagonal win
  let dBoard = createEmptyC4Board();
  // Create ascending diagonal from (5,0) -> (2,3)
  const placements: Array<[number, 1 | 2]> = [
    [0, 1],
    [1, 2],
    [1, 1],
    [2, 2],
    [2, 2],
    [2, 1],
    [3, 2],
    [3, 2],
    [3, 2],
    [3, 1],
  ];
  for (const [col, player] of placements) {
    const res = dropC4Disc(dBoard, col, player);
    assert.ok(res);
    dBoard = res.board;
  }
  assert.equal(checkC4Winner(dBoard).winner, 1);

  // Bot must block horizontal 3-in-a-row
  let threat = createEmptyC4Board();
  for (const c of [0, 1, 2]) {
    const res = dropC4Disc(threat, c, 1);
    assert.ok(res);
    threat = res.board;
  }
  assert.equal(pickC4BotCol(threat, 2, true), 3);
});

test('Memory Match builds exact shuffled pairs', () => {
  for (const pairCount of [6, 8] as const) {
    const deck = createMemoryDeck(pairCount);
    assert.equal(deck.length, pairCount * 2);
    const counts = new Map<string, number>();
    for (const card of deck) {
      counts.set(card.iconId, (counts.get(card.iconId) ?? 0) + 1);
    }
    assert.equal(counts.size, pairCount);
    for (const v of counts.values()) {
      assert.equal(v, 2);
    }
  }
});

test('Math Pop generates valid positive integer questions with 4 unique choices', () => {
  for (const level of ['easy', 'super'] as const) {
    for (let i = 0; i < 40; i++) {
      const q = generateMathQuestion(level);
      assert.ok(q.answer >= 0);
      assert.equal(q.choices.length, 4);
      assert.equal(new Set(q.choices).size, 4);
      assert.ok(q.choices.includes(q.answer));
      assert.ok(q.choices.every((c) => Number.isInteger(c) && c >= 0));
    }
  }
});
