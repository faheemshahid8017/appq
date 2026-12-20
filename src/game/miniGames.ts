/**
 * Pure game logic for the Classic Checkers Kids Mini-Games Arcade:
 * 1. Tic-Tac-Toe (win detection + Easy/Smart bot)
 * 2. Connect Four / 4-in-a-Row (gravity drop + 4-way win + bot)
 * 3. Memory Match (deck builder + exact pair shuffle)
 * 4. Math Pop (friendly positive-integer arithmetic quiz)
 *
 * Zero DOM or Firebase dependencies so it is 100% unit-testable.
 */

import { AvatarId } from './progression';

/* =====================================================================
   1. TIC-TAC-TOE
   ===================================================================== */

export type TttCell = 0 | 1 | 2; // 0 = empty, 1 = Red (X/Star), 2 = Blue (O/Circle)
export type TttBoard = TttCell[];

export const TTT_WIN_LINES: ReadonlyArray<readonly [number, number, number]> = Object.freeze([
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]);

export interface TttResult {
  winner: 0 | 1 | 2;
  line: readonly [number, number, number] | null;
  isDraw: boolean;
}

export function createEmptyTttBoard(): TttBoard {
  return [0, 0, 0, 0, 0, 0, 0, 0, 0];
}

export function checkTttWinner(board: readonly TttCell[]): TttResult {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] !== 0 && board[a] === board[b] && board[b] === board[c]) {
      return { winner: board[a], line, isDraw: false };
    }
  }
  const full = board.every((cell) => cell !== 0);
  return { winner: 0, line: null, isDraw: full };
}

export function pickTttBotMove(
  board: readonly TttCell[],
  botPlayer: 1 | 2 = 2,
  smart = true,
  rng: () => number = Math.random
): number {
  const empties: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === 0) empties.push(i);
  }
  if (empties.length === 0) return -1;

  if (!smart) {
    return empties[Math.floor(rng() * empties.length)];
  }

  const opp: 1 | 2 = botPlayer === 1 ? 2 : 1;
  // 1. Win immediately if possible
  for (const idx of empties) {
    const next = [...board];
    next[idx] = botPlayer;
    if (checkTttWinner(next).winner === botPlayer) return idx;
  }
  // 2. Block opponent win
  for (const idx of empties) {
    const next = [...board];
    next[idx] = opp;
    if (checkTttWinner(next).winner === opp) return idx;
  }
  // 3. Center
  if (board[4] === 0) return 4;
  // 4. Corners
  const corners = [0, 2, 6, 8].filter((i) => board[i] === 0);
  if (corners.length > 0) return corners[Math.floor(rng() * corners.length)];
  // 5. Fallback
  return empties[Math.floor(rng() * empties.length)];
}

/* =====================================================================
   2. CONNECT FOUR (4-in-a-Row)
   ===================================================================== */

export const C4_ROWS = 6;
export const C4_COLS = 7;

export type C4Cell = 0 | 1 | 2;
export type C4Board = C4Cell[]; // length 42, row 0 = top

export interface C4Result {
  winner: 0 | 1 | 2;
  cells: Array<[number, number]>;
  isDraw: boolean;
}

export function createEmptyC4Board(): C4Board {
  return Array.from({ length: C4_ROWS * C4_COLS }, () => 0 as C4Cell);
}

export function getC4Index(r: number, c: number): number {
  return r * C4_COLS + c;
}

export function dropC4Disc(
  board: readonly C4Cell[],
  col: number,
  player: 1 | 2
): { board: C4Board; row: number } | null {
  if (col < 0 || col >= C4_COLS) return null;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    const idx = getC4Index(r, col);
    if (board[idx] === 0) {
      const next = [...board] as C4Board;
      next[idx] = player;
      return { board: next, row: r };
    }
  }
  return null;
}

export function checkC4Winner(board: readonly C4Cell[]): C4Result {
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const p = board[getC4Index(r, c)];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const cells: Array<[number, number]> = [[r, c]];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS) break;
          if (board[getC4Index(nr, nc)] !== p) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) {
          return { winner: p, cells, isDraw: false };
        }
      }
    }
  }

  let hasEmpty = false;
  for (let c = 0; c < C4_COLS; c++) {
    if (board[getC4Index(0, c)] === 0) {
      hasEmpty = true;
      break;
    }
  }
  return { winner: 0, cells: [], isDraw: !hasEmpty };
}

export function pickC4BotCol(
  board: readonly C4Cell[],
  botPlayer: 1 | 2 = 2,
  smart = true,
  rng: () => number = Math.random
): number {
  const validCols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (board[getC4Index(0, c)] === 0) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  if (!smart) {
    return validCols[Math.floor(rng() * validCols.length)];
  }

  const opp: 1 | 2 = botPlayer === 1 ? 2 : 1;
  // 1. Immediate win
  for (const c of validCols) {
    const res = dropC4Disc(board, c, botPlayer);
    if (res && checkC4Winner(res.board).winner === botPlayer) return c;
  }
  // 2. Block opponent win
  for (const c of validCols) {
    const res = dropC4Disc(board, c, opp);
    if (res && checkC4Winner(res.board).winner === opp) return c;
  }
  // 3. Avoid gifting opponent a winning move right above our disc
  const safeCols = validCols.filter((c) => {
    const afterBot = dropC4Disc(board, c, botPlayer);
    if (!afterBot) return false;
    const afterOpp = dropC4Disc(afterBot.board, c, opp);
    return !afterOpp || checkC4Winner(afterOpp.board).winner !== opp;
  });
  const pool = safeCols.length > 0 ? safeCols : validCols;
  // Prefer center columns slightly
  const weighted = [...pool].sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));
  return weighted[0];
}

/* =====================================================================
   3. MEMORY MATCH
   ===================================================================== */

export const MEMORY_ICON_POOL: readonly AvatarId[] = Object.freeze([
  'crown',
  'fox',
  'owl',
  'star',
  'diamond',
  'flame',
  'shield',
  'knight',
]);

export interface MemoryCard {
  id: number;
  iconId: AvatarId;
  matched: boolean;
}

export function createMemoryDeck(
  pairCount: 6 | 8,
  rng: () => number = Math.random
): MemoryCard[] {
  const icons = MEMORY_ICON_POOL.slice(0, pairCount);
  const raw: AvatarId[] = [...icons, ...icons];
  // Fisher-Yates shuffle
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  return raw.map((iconId, id) => ({ id, iconId, matched: false }));
}

/* =====================================================================
   4. MATH POP QUIZ
   ===================================================================== */

export type MathLevel = 'easy' | 'super';

export interface MathQuestion {
  prompt: string;
  answer: number;
  choices: number[];
}

export function generateMathQuestion(
  level: MathLevel,
  rng: () => number = Math.random
): MathQuestion {
  const randInt = (min: number, max: number) =>
    min + Math.floor(rng() * (max - min + 1));

  let a = 1;
  let b = 1;
  let op: '+' | '-' | '×' = '+';
  let answer = 2;

  if (level === 'easy') {
    op = rng() < 0.55 ? '+' : '-';
    if (op === '+') {
      a = randInt(1, 9);
      b = randInt(1, 10 - Math.min(a, 5));
      answer = a + b;
    } else {
      a = randInt(3, 12);
      b = randInt(1, a - 1);
      answer = a - b;
    }
  } else {
    const roll = rng();
    if (roll < 0.38) {
      op = '+';
      a = randInt(4, 15);
      b = randInt(3, 12);
      answer = a + b;
    } else if (roll < 0.72) {
      op = '-';
      a = randInt(8, 24);
      b = randInt(2, a - 1);
      answer = a - b;
    } else {
      op = '×';
      a = randInt(2, 6);
      b = randInt(2, 6);
      answer = a * b;
    }
  }

  const choiceSet = new Set<number>([answer]);
  const offsets = [-3, -2, -1, 1, 2, 3, 4, 5];
  let guard = 0;
  while (choiceSet.size < 4 && guard < 40) {
    guard++;
    const delta = offsets[Math.floor(rng() * offsets.length)];
    const candidate = answer + delta;
    if (candidate >= 0 && candidate !== answer) {
      choiceSet.add(candidate);
    }
  }
  let fallback = 1;
  while (choiceSet.size < 4) {
    if (!choiceSet.has(answer + fallback)) choiceSet.add(answer + fallback);
    fallback++;
  }

  const choices = Array.from(choiceSet);
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return {
    prompt: `${a} ${op} ${b} = ?`,
    answer,
    choices,
  };
}
