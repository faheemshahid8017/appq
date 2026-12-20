/**
 * Classic Checkers (Draughts) - Pure Rules Engine.
 * Zero DOM access, zero side effects, fully deterministic.
 *
 * Coordinate convention (Standard American Checkers per prompt spec E):
 * - (r, c): r = 0 at top (Black's back row), r = 7 at bottom (Red's back row).
 * - c = 0 at left (file a), c = 7 at right (file h).
 * - Dark squares are playable when (r + c) % 2 === 1 (so a1 = (7,0) is dark).
 * - Standard square numbers 1..32 run from Red's bottom-left dark square (a1=1),
 *   left to right, bottom to top, ending at h8=32.
 *   Note: algebraic notation also maps unambiguously (a1..h8).
 */

import {
  BOARD_SIZE,
  CONFIG,
  Coord,
  EngineRulesConfig,
  GameState,
  Move,
  MoveRecord,
  PIECE_BLACK_KING,
  PIECE_BLACK_MAN,
  PIECE_EMPTY,
  PIECE_RED_KING,
  PIECE_RED_MAN,
  PLAYER_BLACK,
  PLAYER_RED,
  PieceCode,
  Player,
  REASON_BLOCKADE,
  REASON_CAPTURE,
  REASON_FORTY_MOVE,
  REASON_REPETITION,
  STATUS_DRAW,
  STATUS_PLAYING,
  STATUS_WIN,
} from './types';

export const DEFAULT_RULES_CONFIG: EngineRulesConfig = Object.freeze({
  variant: 'american',
  mandatoryCapture: true,
  maxChainLength: CONFIG.MAX_CHAIN_LENGTH,
  noProgressDrawLimit: CONFIG.NO_PROGRESS_LIMIT,
  repetitionDrawCount: CONFIG.REPETITION_LIMIT,
});

const FILES = 'abcdefgh';

// Precompute Zobrist 32-bit random keys deterministically (mulberry32).
function createSeededRngInternal(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeededRng(seed: number): () => number {
  return createSeededRngInternal(seed);
}

const zobristRng = createSeededRngInternal(0x5a17c9d3);
const ZOBRIST_PIECES = new Uint32Array(64 * 5);
for (let i = 0; i < ZOBRIST_PIECES.length; i++) {
  ZOBRIST_PIECES[i] = Math.floor(zobristRng() * 0xffffffff) >>> 0;
}
const ZOBRIST_TURN_BLACK = Math.floor(zobristRng() * 0xffffffff) >>> 0;

/**
 * Check if (r, c) is within the 8x8 board bounds.
 */
export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

/**
 * Check if (r, c) is a playable dark square. a1=(7,0) => (7+0)%2===1.
 */
export function isDarkSquare(r: number, c: number): boolean {
  return inBounds(r, c) && ((r + c) & 1) === 1;
}

/**
 * Return the opposing player.
 */
export function opposite(player: Player): Player {
  return player === PLAYER_RED ? PLAYER_BLACK : PLAYER_RED;
}

/**
 * Return forward row direction: Red moves up (-1), Black moves down (+1).
 */
export function forwardDir(player: Player): number {
  return player === PLAYER_RED ? -1 : 1;
}

/**
 * Convert (r, c) to flat board index 0..63.
 */
export function rcToIndex(r: number, c: number): number {
  return r * BOARD_SIZE + c;
}

/**
 * Convert flat board index 0..63 to (r, c).
 */
export function indexToRc(idx: number): Coord {
  return { r: Math.floor(idx / BOARD_SIZE), c: idx % BOARD_SIZE };
}

/**
 * Convert (r, c) to standard square number 1..32 (bottom-left a1 = 1, top-right h8 = 32).
 * Returns 0 if square is light or out of bounds.
 */
export function rcToSq(r: number, c: number): number {
  if (!isDarkSquare(r, c)) return 0;
  const rowFromBottom = 7 - r;
  return rowFromBottom * 4 + Math.floor(c / 2) + 1;
}

/**
 * Convert standard square number 1..32 to (r, c).
 */
export function sqToRc(sq: number): Coord {
  if (sq < 1 || sq > 32 || !Number.isInteger(sq)) {
    return { r: -1, c: -1 };
  }
  const zero = sq - 1;
  const rowFromBottom = Math.floor(zero / 4);
  const r = 7 - rowFromBottom;
  const colPair = zero % 4;
  // On bottom row (r=7, odd), dark cols are 0,2,4,6. On r=6 (even), dark cols are 1,3,5,7.
  const c = colPair * 2 + ((r & 1) === 1 ? 0 : 1);
  return { r, c };
}

/**
 * Convert (r, c) to algebraic notation (e.g. a1..h8).
 */
export function rcToAlg(r: number, c: number): string {
  if (!inBounds(r, c)) return '';
  return `${FILES[c]}${8 - r}`;
}

/**
 * Convert algebraic notation (e.g. c3) to (r, c).
 */
export function algToRc(alg: string): Coord {
  if (typeof alg !== 'string' || alg.length !== 2) return { r: -1, c: -1 };
  const c = FILES.indexOf(alg[0].toLowerCase());
  const rank = Number(alg[1]);
  if (c === -1 || !Number.isInteger(rank) || rank < 1 || rank > 8) {
    return { r: -1, c: -1 };
  }
  return { r: 8 - rank, c };
}

/**
 * Convert square number 1..32 to algebraic name.
 */
export function sqToAlg(sq: number): string {
  const { r, c } = sqToRc(sq);
  return rcToAlg(r, c);
}

/**
 * Check piece ownership and type helpers.
 */
export function pieceOwner(code: number): Player | null {
  if (code === PIECE_RED_MAN || code === PIECE_RED_KING) return PLAYER_RED;
  if (code === PIECE_BLACK_MAN || code === PIECE_BLACK_KING) return PLAYER_BLACK;
  return null;
}

export function isKing(code: number): boolean {
  return code === PIECE_RED_KING || code === PIECE_BLACK_KING;
}

export function isMan(code: number): boolean {
  return code === PIECE_RED_MAN || code === PIECE_BLACK_MAN;
}

export function makePiece(player: Player, king: boolean): PieceCode {
  if (player === PLAYER_RED) return king ? PIECE_RED_KING : PIECE_RED_MAN;
  return king ? PIECE_BLACK_KING : PIECE_BLACK_MAN;
}

/**
 * Compute fast 32-bit Zobrist-like hash for repetition detection & transposition table.
 */
export function computeHash(board: Uint8Array, currentPlayer: Player): number {
  let h = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p !== PIECE_EMPTY) {
      h ^= ZOBRIST_PIECES[i * 5 + p];
    }
  }
  if (currentPlayer === PLAYER_BLACK) {
    h ^= ZOBRIST_TURN_BLACK;
  }
  return h >>> 0;
}

/**
 * Immutable Move factory ensuring uniform move object shape.
 */
export function createMove(
  from: number,
  to: number,
  path: number[],
  captures: number[],
  promotes: boolean
): Move {
  const sep = captures.length > 0 ? 'x' : '-';
  const notation = path.join(sep);
  return {
    from,
    to,
    path: [...path],
    captures: [...captures],
    promotes,
    notation,
  };
}

/**
 * Named initial position constant (Red bottom 3 rows, Black top 3 rows).
 */
export const INITIAL_DIAGRAM = [
  '.b.b.b.b',
  'b.b.b.b.',
  '.b.b.b.b',
  '........',
  '........',
  'r.r.r.r.',
  '.r.r.r.r',
  'r.r.r.r.',
].join('\n');

/**
 * Parse an ASCII diagram (8 lines of 8 chars: r/R/b/B/.).
 * Uppercase R/B = King; lowercase r/b = Man.
 */
export function fromDiagram(
  text: string,
  currentPlayer: Player = PLAYER_RED
): { state?: GameState; error?: string } {
  if (typeof text !== 'string') {
    return { error: 'Diagram text must be a string.' };
  }
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ''))
    .filter((l) => l.length > 0);

  if (lines.length !== BOARD_SIZE) {
    return { error: `Expected 8 rows, got ${lines.length}.` };
  }

  const board = new Uint8Array(64);
  let redCount = 0;
  let blackCount = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    const line = lines[r];
    if (line.length !== BOARD_SIZE) {
      return { error: `Row ${r + 1} must have 8 columns, got ${line.length}.` };
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      const ch = line[c];
      if (ch === '.' || ch === '_' || ch === '-') continue;
      if (!isDarkSquare(r, c)) {
        return { error: `Piece '${ch}' placed on light square ${rcToAlg(r, c)}.` };
      }
      let code: PieceCode = PIECE_EMPTY;
      if (ch === 'r') {
        if (r === 0) return { error: `Red man cannot start on promotion row ${rcToAlg(r, c)}.` };
        code = PIECE_RED_MAN;
        redCount++;
      } else if (ch === 'R') {
        code = PIECE_RED_KING;
        redCount++;
      } else if (ch === 'b') {
        if (r === 7) return { error: `Black man cannot start on promotion row ${rcToAlg(r, c)}.` };
        code = PIECE_BLACK_MAN;
        blackCount++;
      } else if (ch === 'B') {
        code = PIECE_BLACK_KING;
        blackCount++;
      } else {
        return { error: `Unknown character '${ch}' at ${rcToAlg(r, c)}.` };
      }
      board[rcToIndex(r, c)] = code;
    }
  }

  if (redCount > 12) return { error: `Red has too many pieces (${redCount} > 12).` };
  if (blackCount > 12) return { error: `Black has too many pieces (${blackCount} > 12).` };

  const hash = computeHash(board, currentPlayer);
  const state: GameState = {
    board,
    currentPlayer,
    moveHistory: [],
    noProgressCount: 0,
    positionHistory: [hash],
    status: STATUS_PLAYING,
    winner: null,
    reason: null,
    hash,
    mandatoryCapture: false,
  };
  return { state: finalizeStatus(state, DEFAULT_RULES_CONFIG) };
}

/**
 * Print an ASCII diagram of the board for debugging.
 */
export function toDiagram(state: GameState): string {
  const rows: string[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    let row = '';
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = state.board[rcToIndex(r, c)];
      if (p === PIECE_EMPTY) row += '.';
      else if (p === PIECE_RED_MAN) row += 'r';
      else if (p === PIECE_RED_KING) row += 'R';
      else if (p === PIECE_BLACK_MAN) row += 'b';
      else if (p === PIECE_BLACK_KING) row += 'B';
    }
    rows.push(row);
  }
  return rows.join('\n');
}

/**
 * Strict position loader for puzzles and imports.
 */
export function loadPosition(
  text: string,
  toMove: Player = PLAYER_RED
): { state?: GameState; error?: string } {
  return fromDiagram(text, toMove);
}

/**
 * Create a fresh initial game state.
 */
export function createInitialState(
  handicap: 'none' | 'red' | 'black' = 'none',
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): GameState {
  const res = fromDiagram(INITIAL_DIAGRAM, PLAYER_RED);
  const base = res.state!;
  if (handicap !== 'none') {
    const board = new Uint8Array(base.board);
    // Remove one edge piece from the handicapped side (symmetric & fair).
    if (handicap === 'red') {
      board[rcToIndex(7, 0)] = PIECE_EMPTY; // square 1
    } else if (handicap === 'black') {
      board[rcToIndex(0, 7)] = PIECE_EMPTY; // square 32
    }
    const hash = computeHash(board, PLAYER_RED);
    const updated: GameState = {
      ...base,
      board,
      hash,
      positionHistory: [hash],
    };
    return finalizeStatus(updated, rules);
  }
  return finalizeStatus(base, rules);
}

// Direction vectors for diagonal movement.
const ALL_DIRS: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

function getDirsForPiece(code: number): ReadonlyArray<[number, number]> {
  if (isKing(code)) return ALL_DIRS;
  const dr = code === PIECE_RED_MAN ? forwardDir(PLAYER_RED) : forwardDir(PLAYER_BLACK);
  return [
    [dr, -1],
    [dr, 1],
  ];
}

function isPromotionRow(r: number, player: Player): boolean {
  return player === PLAYER_RED ? r === 0 : r === 7;
}

/**
 * Recursively generate all capture chains from (r, c) for a single piece.
 * Rule 138/139/140: jumped pieces remain blocking until chain ends and cannot be jumped twice;
 * the moving piece's vacated start square is treated as empty so kings may loop back to it.
 * Rule 136: if a man reaches the promotion row mid-jump, the chain ends immediately.
 */
function findCaptureChains(
  board: Uint8Array,
  startR: number,
  startC: number,
  curR: number,
  curC: number,
  code: number,
  player: Player,
  path: number[],
  captures: number[],
  capturedSet: Set<number>,
  out: Move[],
  maxChainLength: number
): void {
  const dirs = getDirsForPiece(code);
  const pieceIsMan = isMan(code);
  let foundExtension = false;

  if (captures.length < maxChainLength) {
    for (let i = 0; i < dirs.length; i++) {
      const [dr, dc] = dirs[i];
      const midR = curR + dr;
      const midC = curC + dc;
      const landR = curR + dr * 2;
      const landC = curC + dc * 2;
      if (!inBounds(landR, landC)) continue;

      const midIdx = rcToIndex(midR, midC);
      const midPiece = board[midIdx];
      if (midPiece === PIECE_EMPTY || pieceOwner(midPiece) === player) continue;
      if (capturedSet.has(midIdx)) continue; // cannot jump same piece twice

      // Vacated start square is empty during chain (rule 140/184)
      const landIdx = rcToIndex(landR, landC);
      const landIsVacatedStart = landR === startR && landC === startC;
      if (board[landIdx] !== PIECE_EMPTY && !landIsVacatedStart) continue;

      foundExtension = true;
      const landSq = rcToSq(landR, landC);
      const midSq = rcToSq(midR, midC);
      const promotesHere = pieceIsMan && isPromotionRow(landR, player);

      path.push(landSq);
      captures.push(midSq);
      capturedSet.add(midIdx);

      if (promotesHere) {
        // Rule 136: Promotion mid-jump ends the turn immediately.
        out.push(createMove(path[0], landSq, path, captures, true));
      } else {
        findCaptureChains(
          board,
          startR,
          startC,
          landR,
          landC,
          code,
          player,
          path,
          captures,
          capturedSet,
          out,
          maxChainLength
        );
      }

      capturedSet.delete(midIdx);
      captures.pop();
      path.pop();
    }
  }

  if (!foundExtension && captures.length > 0) {
    const endSq = path[path.length - 1];
    out.push(createMove(path[0], endSq, path, captures, false));
  }
}

/**
 * Generate all legal moves for `player` from `board`.
 * Standard American rules: mandatory capture, non-forced longest chain, non-flying kings.
 */
export function getLegalMovesForBoard(
  board: Uint8Array,
  player: Player,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): { moves: Move[]; capturesExist: boolean } {
  const captures: Move[] = [];
  const quiet: Move[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!isDarkSquare(r, c)) continue;
      const code = board[rcToIndex(r, c)];
      if (code === PIECE_EMPTY || pieceOwner(code) !== player) continue;
      const fromSq = rcToSq(r, c);

      findCaptureChains(
        board,
        r,
        c,
        r,
        c,
        code,
        player,
        [fromSq],
        [],
        new Set<number>(),
        captures,
        rules.maxChainLength
      );
    }
  }

  const capturesExist = captures.length > 0;
  if (capturesExist && rules.mandatoryCapture) {
    return { moves: captures, capturesExist: true };
  }

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!isDarkSquare(r, c)) continue;
      const code = board[rcToIndex(r, c)];
      if (code === PIECE_EMPTY || pieceOwner(code) !== player) continue;
      const fromSq = rcToSq(r, c);
      const dirs = getDirsForPiece(code);
      const pieceIsMan = isMan(code);

      for (let i = 0; i < dirs.length; i++) {
        const [dr, dc] = dirs[i];
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        if (board[rcToIndex(nr, nc)] !== PIECE_EMPTY) continue;
        const toSq = rcToSq(nr, nc);
        const promotes = pieceIsMan && isPromotionRow(nr, player);
        quiet.push(createMove(fromSq, toSq, [fromSq, toSq], [], promotes));
      }
    }
  }

  if (capturesExist) {
    return { moves: [...captures, ...quiet], capturesExist: true };
  }
  return { moves: quiet, capturesExist: false };
}

/**
 * Return all legal moves for the current state (does not mutate state).
 */
export function getLegalMoves(
  state: GameState,
  player: Player = state.currentPlayer,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): Move[] {
  if (state.status !== STATUS_PLAYING) return [];
  return getLegalMovesForBoard(state.board, player, rules).moves;
}

/**
 * Return true if `player` has at least one mandatory capture.
 */
export function isMandatoryCapture(
  state: GameState,
  player: Player = state.currentPlayer,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): boolean {
  if (state.status !== STATUS_PLAYING) return false;
  return getLegalMovesForBoard(state.board, player, rules).capturesExist;
}

/**
 * Return all legal moves originating from square `sq` (1..32).
 */
export function getMovesFrom(
  state: GameState,
  sq: number,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): Move[] {
  return getLegalMoves(state, state.currentPlayer, rules).filter((m) => m.from === sq);
}

/**
 * List square numbers (1..32) of pieces owned by `player` that can capture right now.
 */
export function getCapturingPieces(
  state: GameState,
  player: Player = state.currentPlayer,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): number[] {
  if (state.status !== STATUS_PLAYING) return [];
  const { moves, capturesExist } = getLegalMovesForBoard(state.board, player, rules);
  if (!capturesExist) return [];
  const set = new Set<number>();
  for (const m of moves) {
    if (m.captures.length > 0) set.add(m.from);
  }
  return Array.from(set);
}

/**
 * Count men and kings for both sides.
 */
export function getPiecesCount(state: GameState): {
  redMen: number;
  redKings: number;
  blackMen: number;
  blackKings: number;
  redTotal: number;
  blackTotal: number;
} {
  let redMen = 0;
  let redKings = 0;
  let blackMen = 0;
  let blackKings = 0;
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (p === PIECE_RED_MAN) redMen++;
    else if (p === PIECE_RED_KING) redKings++;
    else if (p === PIECE_BLACK_MAN) blackMen++;
    else if (p === PIECE_BLACK_KING) blackKings++;
  }
  return {
    redMen,
    redKings,
    blackMen,
    blackKings,
    redTotal: redMen + redKings,
    blackTotal: blackMen + blackKings,
  };
}

/**
 * Derived captured piece counts (never stored separately).
 */
export function getCapturedCount(state: GameState): {
  redCaptured: number; // Black pieces captured by Red
  blackCaptured: number; // Red pieces captured by Black
} {
  const counts = getPiecesCount(state);
  return {
    redCaptured: Math.max(0, 12 - counts.blackTotal),
    blackCaptured: Math.max(0, 12 - counts.redTotal),
  };
}

/**
 * Return square numbers of pieces of `player` that cannot move at all (for AI eval).
 */
export function getBlockedPieces(board: Uint8Array, player: Player): number[] {
  const { moves } = getLegalMovesForBoard(board, player, {
    ...DEFAULT_RULES_CONFIG,
    mandatoryCapture: false,
  });
  const movable = new Set<number>();
  for (const m of moves) movable.add(m.from);
  const blocked: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!isDarkSquare(r, c)) continue;
      const p = board[rcToIndex(r, c)];
      if (p !== PIECE_EMPTY && pieceOwner(p) === player) {
        const sq = rcToSq(r, c);
        if (!movable.has(sq)) blocked.push(sq);
      }
    }
  }
  return blocked;
}

/**
 * Return the set of squares (1..32) currently attacked/threatened by `attacker` captures.
 */
export function getAttackedSquares(board: Uint8Array, attacker: Player): Set<number> {
  const attacked = new Set<number>();
  const { moves } = getLegalMovesForBoard(board, attacker, DEFAULT_RULES_CONFIG);
  for (const m of moves) {
    for (const capSq of m.captures) attacked.add(capSq);
  }
  return attacked;
}

/**
 * Return pieces owned by `player` that can be captured on the opponent's next turn.
 */
export function getThreatenedPieces(state: GameState, player: Player = state.currentPlayer): number[] {
  if (state.status !== STATUS_PLAYING) return [];
  const opp = opposite(player);
  const attacked = getAttackedSquares(state.board, opp);
  return Array.from(attacked);
}

/**
 * Check if two moves are identical (matching path and captured set).
 */
export function movesEqual(a: Move, b: Move): boolean {
  if (a.from !== b.from || a.to !== b.to) return false;
  if (a.path.length !== b.path.length || a.captures.length !== b.captures.length) return false;
  for (let i = 0; i < a.path.length; i++) {
    if (a.path[i] !== b.path[i]) return false;
  }
  const setA = new Set(a.captures);
  for (const cap of b.captures) {
    if (!setA.has(cap)) return false;
  }
  return true;
}

/**
 * Recompute game status (win/draw/playing) and mandatoryCapture flag.
 */
export function finalizeStatus(
  state: GameState,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): GameState {
  if (state.status !== STATUS_PLAYING) return state;

  const counts = getPiecesCount(state);
  const nextPlayer = state.currentPlayer;
  const { moves, capturesExist } = getLegalMovesForBoard(state.board, nextPlayer, rules);

  // Win by capture
  if (counts.redTotal === 0) {
    return { ...state, status: STATUS_WIN, winner: PLAYER_BLACK, reason: REASON_CAPTURE, mandatoryCapture: false };
  }
  if (counts.blackTotal === 0) {
    return { ...state, status: STATUS_WIN, winner: PLAYER_RED, reason: REASON_CAPTURE, mandatoryCapture: false };
  }

  // Win by blockade
  if (moves.length === 0) {
    return {
      ...state,
      status: STATUS_WIN,
      winner: opposite(nextPlayer),
      reason: REASON_BLOCKADE,
      mandatoryCapture: false,
    };
  }

  // Draw by 40-move quiet rule
  if (state.noProgressCount >= rules.noProgressDrawLimit) {
    return { ...state, status: STATUS_DRAW, winner: null, reason: REASON_FORTY_MOVE, mandatoryCapture: capturesExist };
  }

  // Draw by threefold repetition (tracked automatically as claimable or auto on 3rd occurrence)
  const occurrences = countPositionOccurrences(state);
  if (occurrences >= rules.repetitionDrawCount) {
    return { ...state, status: STATUS_DRAW, winner: null, reason: REASON_REPETITION, mandatoryCapture: capturesExist };
  }

  return { ...state, mandatoryCapture: capturesExist && rules.mandatoryCapture };
}

/**
 * Count occurrences of the current position hash in positionHistory.
 */
export function countPositionOccurrences(state: GameState): number {
  let count = 0;
  for (let i = 0; i < state.positionHistory.length; i++) {
    if (state.positionHistory[i] === state.hash) count++;
  }
  return count;
}

/**
 * Check if a move matches a legal move in the current position and apply it immutably.
 * Returns `{ state }` on success or `{ error }` on illegal move.
 */
export function applyMove(
  state: GameState,
  move: Move,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG,
  timestamp = 0
): { state?: GameState; error?: string } {
  if (state.status !== STATUS_PLAYING) {
    return { error: 'Game is already over.' };
  }
  if (!move || !Array.isArray(move.path) || move.path.length < 2) {
    return { error: 'Malformed move object.' };
  }

  const legal = getLegalMoves(state, state.currentPlayer, rules);
  const matched = legal.find((lm) => movesEqual(lm, move));
  if (!matched) {
    return { error: `Illegal move ${move.notation || `${move.from}-${move.to}`}.` };
  }

  const newBoard = new Uint8Array(state.board);
  const fromRc = sqToRc(matched.from);
  const toRc = sqToRc(matched.to);
  const fromIdx = rcToIndex(fromRc.r, fromRc.c);
  const toIdx = rcToIndex(toRc.r, toRc.c);
  const movingPiece = newBoard[fromIdx];
  const wasMan = isMan(movingPiece);

  newBoard[fromIdx] = PIECE_EMPTY;
  for (const capSq of matched.captures) {
    const capRc = sqToRc(capSq);
    newBoard[rcToIndex(capRc.r, capRc.c)] = PIECE_EMPTY;
  }
  const finalPiece = matched.promotes ? makePiece(state.currentPlayer, true) : movingPiece;
  newBoard[toIdx] = finalPiece;

  const nextPlayer = opposite(state.currentPlayer);
  const newHash = computeHash(newBoard, nextPlayer);
  const isCapture = matched.captures.length > 0;
  const resetProgress = isCapture || wasMan;
  const noProgressCount = resetProgress ? 0 : state.noProgressCount + 1;
  // Rule 165: reset positionHistory after capture or man move because earlier positions cannot repeat
  const positionHistory = resetProgress
    ? [newHash]
    : [...state.positionHistory, newHash];

  const record: MoveRecord = {
    move: matched,
    player: state.currentPlayer,
    timestamp,
  };
  const nextHistory =
    state.moveHistory.length >= CONFIG.MAX_HISTORY_LENGTH
      ? [...state.moveHistory.slice(state.moveHistory.length - CONFIG.MAX_HISTORY_LENGTH + 1), record]
      : [...state.moveHistory, record];

  const nextState: GameState = {
    board: newBoard,
    currentPlayer: nextPlayer,
    moveHistory: nextHistory,
    noProgressCount,
    positionHistory,
    status: STATUS_PLAYING,
    winner: null,
    reason: null,
    hash: newHash,
    mandatoryCapture: false,
  };

  return { state: finalizeStatus(nextState, rules) };
}

/**
 * Check if game is over.
 */
export function isGameOver(state: GameState): {
  over: boolean;
  status: GameState['status'];
  winner: Player | null;
  reason: GameState['reason'];
} {
  return {
    over: state.status !== STATUS_PLAYING,
    status: state.status,
    winner: state.winner,
    reason: state.reason,
  };
}

/**
 * Return winner or null.
 */
export function getWinner(state: GameState): { winner: Player | null; reason: GameState['reason'] } {
  return { winner: state.winner, reason: state.reason };
}

/**
 * Convert move object to standard notation string (e.g. 9-13, 22x18, 22x15x8).
 */
export function moveToNotation(move: Move): string {
  const sep = move.captures.length > 0 ? 'x' : '-';
  return move.path.join(sep);
}

/**
 * Parse a notation string against the current legal moves in `state`.
 */
export function notationToMove(
  state: GameState,
  notation: string,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): Move | null {
  if (typeof notation !== 'string') return null;
  const clean = notation.trim().toLowerCase().replace(/\s+/g, '');
  const legal = getLegalMoves(state, state.currentPlayer, rules);

  const exact = legal.find((m) => m.notation.toLowerCase() === clean);
  if (exact) return exact;

  // Allow abbreviated capture notation like "18x9" matching unique path from 18 to 9.
  const parts = clean.split(/[-x]/).map(Number);
  if (parts.length === 2 && parts.every((n) => Number.isInteger(n) && n >= 1 && n <= 32)) {
    const candidates = legal.filter((m) => m.from === parts[0] && m.to === parts[1]);
    if (candidates.length === 1) return candidates[0];
  }
  return null;
}

/**
 * Return human-readable English description of a move (for fallback/logs).
 */
export function describeMove(move: Move, player: Player): string {
  const side = player === PLAYER_RED ? 'Red' : 'Black';
  const fromAlg = sqToAlg(move.from);
  const toAlg = sqToAlg(move.to);
  if (move.captures.length > 0) {
    const caps = move.captures.map(sqToAlg).join(', ');
    const promo = move.promotes ? ' and promotes to King' : '';
    return `${side} captures ${caps}, lands on ${toAlg}${promo}`;
  }
  const promo = move.promotes ? ' and promotes to King' : '';
  return `${side} moves from ${fromAlg} to ${toAlg}${promo}`;
}

/**
 * Check all internal board and state invariants. Returns list of violations (empty = valid).
 */
export function checkInvariants(state: GameState): string[] {
  const errors: string[] = [];
  if (!state || !(state.board instanceof Uint8Array) || state.board.length !== 64) {
    errors.push('Board must be a 64-byte Uint8Array.');
    return errors;
  }
  let redCount = 0;
  let blackCount = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = state.board[rcToIndex(r, c)];
      if (p < 0 || p > 4) {
        errors.push(`Invalid piece code ${p} at ${rcToAlg(r, c)}.`);
        continue;
      }
      if (p === PIECE_EMPTY) continue;
      if (!isDarkSquare(r, c)) {
        errors.push(`Piece on light square ${rcToAlg(r, c)}.`);
      }
      if (p === PIECE_RED_MAN) {
        redCount++;
        if (r === 0) errors.push(`Unpromoted Red man on row 0 (${rcToAlg(r, c)}).`);
      } else if (p === PIECE_RED_KING) {
        redCount++;
      } else if (p === PIECE_BLACK_MAN) {
        blackCount++;
        if (r === 7) errors.push(`Unpromoted Black man on row 7 (${rcToAlg(r, c)}).`);
      } else if (p === PIECE_BLACK_KING) {
        blackCount++;
      }
    }
  }
  if (redCount > 12) errors.push(`Red piece count ${redCount} exceeds 12.`);
  if (blackCount > 12) errors.push(`Black piece count ${blackCount} exceeds 12.`);
  if (state.currentPlayer !== PLAYER_RED && state.currentPlayer !== PLAYER_BLACK) {
    errors.push(`Invalid currentPlayer: ${state.currentPlayer}.`);
  }
  const expectedHash = computeHash(state.board, state.currentPlayer);
  if (state.hash !== expectedHash) {
    errors.push('State hash mismatch.');
  }
  if (state.noProgressCount < 0) {
    errors.push(`Negative noProgressCount: ${state.noProgressCount}.`);
  }
  return errors;
}

/**
 * Equality check for states (board, turn, status, counters).
 */
export function statesEqual(a: GameState, b: GameState): boolean {
  if (
    a.currentPlayer !== b.currentPlayer ||
    a.status !== b.status ||
    a.winner !== b.winner ||
    a.reason !== b.reason ||
    a.noProgressCount !== b.noProgressCount ||
    a.hash !== b.hash ||
    a.moveHistory.length !== b.moveHistory.length
  ) {
    return false;
  }
  for (let i = 0; i < 64; i++) {
    if (a.board[i] !== b.board[i]) return false;
  }
  return true;
}

/**
 * Perft-style legal move node counter for engine verification.
 */
export function perft(
  state: GameState,
  depth: number,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): number {
  if (depth <= 0) return 1;
  if (state.status !== STATUS_PLAYING) return 0;
  const moves = getLegalMoves(state, state.currentPlayer, rules);
  if (depth === 1) return moves.length;
  let total = 0;
  for (let i = 0; i < moves.length; i++) {
    const next = applyMoveFast(state.board, state.currentPlayer, moves[i]);
    total += perftBoard(next.board, next.nextPlayer, depth - 1, rules);
  }
  return total;
}

function applyMoveFast(
  board: Uint8Array,
  player: Player,
  move: Move
): { board: Uint8Array; nextPlayer: Player } {
  const newBoard = new Uint8Array(board);
  const fromRc = sqToRc(move.from);
  const toRc = sqToRc(move.to);
  const fromIdx = rcToIndex(fromRc.r, fromRc.c);
  const toIdx = rcToIndex(toRc.r, toRc.c);
  const moving = newBoard[fromIdx];
  newBoard[fromIdx] = PIECE_EMPTY;
  for (let i = 0; i < move.captures.length; i++) {
    const capRc = sqToRc(move.captures[i]);
    newBoard[rcToIndex(capRc.r, capRc.c)] = PIECE_EMPTY;
  }
  newBoard[toIdx] = move.promotes ? makePiece(player, true) : moving;
  return { board: newBoard, nextPlayer: opposite(player) };
}

function perftBoard(
  board: Uint8Array,
  player: Player,
  depth: number,
  rules: EngineRulesConfig
): number {
  const { moves } = getLegalMovesForBoard(board, player, rules);
  if (depth === 1) return moves.length;
  let total = 0;
  for (let i = 0; i < moves.length; i++) {
    const next = applyMoveFast(board, player, moves[i]);
    total += perftBoard(next.board, next.nextPlayer, depth - 1, rules);
  }
  return total;
}

/**
 * Serialize a game state + optional metadata (clocks, etc.) to validated JSON text.
 */
export function serializeState(
  state: GameState,
  meta?: { redClockMs?: number; blackClockMs?: number; initialDiagram?: string }
): string {
  const payload = {
    v: 2,
    initial: meta?.initialDiagram || INITIAL_DIAGRAM,
    diagram: toDiagram(state),
    turn: state.currentPlayer,
    noProgress: state.noProgressCount,
    moves: state.moveHistory.map((m) => m.move.notation),
    status: state.status,
    winner: state.winner,
    reason: state.reason,
    redClockMs: meta?.redClockMs ?? null,
    blackClockMs: meta?.blackClockMs ?? null,
  };
  return JSON.stringify(payload);
}

/**
 * Strictly deserialize and validate exported game text.
 */
export function deserializeState(
  text: string,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): {
  state?: GameState;
  historyStates?: GameState[];
  redClockMs?: number | null;
  blackClockMs?: number | null;
  error?: string;
} {
  if (typeof text !== 'string' || text.length === 0) {
    return { error: 'Import text is empty.' };
  }
  if (text.length > 200_000) {
    return { error: 'Import text is too large.' };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: 'Import text is not valid JSON.' };
  }
  if (!raw || typeof raw !== 'object') {
    return { error: 'Import data must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.v !== 2 || !Array.isArray(obj.moves) || typeof obj.initial !== 'string') {
    return { error: 'Unrecognized game format.' };
  }
  const startRes = fromDiagram(obj.initial, PLAYER_RED);
  if (!startRes.state) {
    return { error: startRes.error || 'Invalid starting board.' };
  }

  let cur = startRes.state;
  const historyStates: GameState[] = [cur];
  for (let i = 0; i < obj.moves.length; i++) {
    const notation = obj.moves[i];
    if (typeof notation !== 'string') {
      return { error: `Invalid move at index ${i + 1}.` };
    }
    const move = notationToMove(cur, notation, rules);
    if (!move) {
      return { error: `Illegal move '${notation}' at move ${i + 1}.` };
    }
    const res = applyMove(cur, move, rules);
    if (!res.state) {
      return { error: res.error || `Failed at move ${i + 1}.` };
    }
    cur = res.state;
    historyStates.push(cur);
  }

  const redClockMs = typeof obj.redClockMs === 'number' && obj.redClockMs >= 0 ? obj.redClockMs : null;
  const blackClockMs =
    typeof obj.blackClockMs === 'number' && obj.blackClockMs >= 0 ? obj.blackClockMs : null;

  return { state: cur, historyStates, redClockMs, blackClockMs };
}

/**
 * Rebuild a complete state history array from move notations.
 */
export function replayFromMoves(
  notations: string[],
  startState: GameState = createInitialState(),
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): { states: GameState[]; error?: string } {
  const states: GameState[] = [startState];
  let cur = startState;
  for (let i = 0; i < notations.length; i++) {
    const move = notationToMove(cur, notations[i], rules);
    if (!move) {
      return { states, error: `Illegal move '${notations[i]}' at index ${i}.` };
    }
    const res = applyMove(cur, move, rules);
    if (!res.state) {
      return { states, error: res.error };
    }
    cur = res.state;
    states.push(cur);
  }
  return { states };
}
