/**
 * Classic Checkers (Draughts) - Pure AI Search Engine.
 * Implements iterative deepening alpha-beta with Zobrist transposition table,
 * quiescence search on forced captures, aspiration windows, killer/history heuristics,
 * single-move extension, tapered integer evaluation, opening book, and post-game analysis.
 */

import {
  DEFAULT_RULES_CONFIG,
  applyMove,
  computeHash,
  createSeededRng,
  getLegalMovesForBoard,
  isDarkSquare,
  isKing,
  isMan,
  makePiece,
  notationToMove,
  opposite,
  pieceOwner,
  rcToIndex,
  sqToRc,
} from './engine';
import {
  AiSearchResult,
  AnalysisItem,
  BOARD_SIZE,
  CONFIG,
  Difficulty,
  EngineRulesConfig,
  GameState,
  Move,
  PIECE_BLACK_KING,
  PIECE_BLACK_MAN,
  PIECE_EMPTY,
  PIECE_RED_KING,
  PIECE_RED_MAN,
  PLAYER_BLACK,
  PLAYER_RED,
  Player,
  STATUS_PLAYING,
} from './types';

export interface OpeningLine {
  name: string;
  moves: string[];
}

/**
 * 14 classic American Checkers openings expressed in our 1..32 notation (a1=1..h8=32).
 * Every line is validated by the engine in unit tests.
 */
export const OPENINGS_BOOK: ReadonlyArray<OpeningLine> = Object.freeze([
  { name: 'Old Faithful', moves: ['11-15', '23-19', '9-13', '22-18'] },
  { name: 'Cross', moves: ['11-15', '22-18', '15-19', '23x14'] },
  { name: 'Single Corner', moves: ['11-15', '21-17', '9-13', '22-18'] },
  { name: 'Laird and Lady', moves: ['11-15', '22-18', '10-14', '18x11'] },
  { name: 'Dykes', moves: ['11-15', '21-17', '15-19', '23x14'] },
  { name: 'Edinburgh', moves: ['9-13', '22-18', '13x22', '26x19'] },
  { name: 'Dundee', moves: ['12-16', '23-19', '11-15', '19x12'] },
  { name: 'Defiance', moves: ['11-15', '22-18', '12-16', '26-22'] },
  { name: 'Switch', moves: ['11-15', '23-19', '10-14', '19x10'] },
  { name: 'Kelso', moves: ['10-14', '22-18', '11-15', '18x11'] },
  { name: 'Bristol', moves: ['11-14', '21-17', '10-13', '17x10'] },
  { name: 'Double Corner', moves: ['9-13', '21-17', '11-15', '22-18'] },
  { name: 'Ayrshire Lassie', moves: ['11-15', '24-20', '15x24', '22-18'] },
  { name: 'Denny', moves: ['10-14', '23-19', '14x23', '28x19'] },
]);

// Transposition table constants
const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;
const TT_MASK = (1 << 16) - 1; // 65,536 entries for fast, low-memory operation
const INF = 1_000_000;
const WIN_SCORE = 500_000;

interface TTEntry {
  hash: number;
  depth: number;
  score: number;
  flag: number;
  bestFrom: number;
  bestTo: number;
}

class TranspositionTable {
  private entries: Array<TTEntry | undefined>;
  private mask: number;

  constructor(sizePower = 16) {
    const size = 1 << Math.min(18, Math.max(12, sizePower));
    this.mask = size - 1;
    this.entries = new Array(size);
  }

  clear(): void {
    this.entries.fill(undefined);
  }

  get(hash: number): TTEntry | undefined {
    const entry = this.entries[hash & this.mask];
    if (entry && entry.hash === hash) return entry;
    return undefined;
  }

  set(hash: number, depth: number, score: number, flag: number, bestMove: Move | null): void {
    const idx = hash & this.mask;
    const existing = this.entries[idx];
    if (!existing || depth >= existing.depth || existing.hash !== hash) {
      this.entries[idx] = {
        hash,
        depth,
        score,
        flag,
        bestFrom: bestMove ? bestMove.from : 0,
        bestTo: bestMove ? bestMove.to : 0,
      };
    }
  }
}

const sharedTT = new TranspositionTable(16);
let lastOpeningName = '';

export function clearTranspositionTable(): void {
  sharedTT.clear();
}

export function resetOpeningMemory(): void {
  lastOpeningName = '';
}

function getPieceSqValues(): {
  centerBonus: Int16Array;
  edgeMask: Uint8Array;
  doubleCornerMask: Uint8Array;
  mainDiagMask: Uint8Array;
} {
  const centerBonus = new Int16Array(64);
  const edgeMask = new Uint8Array(64);
  const doubleCornerMask = new Uint8Array(64);
  const mainDiagMask = new Uint8Array(64);

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const idx = rcToIndex(r, c);
      if (r === 0 || r === 7 || c === 0 || c === 7) edgeMask[idx] = 1;
      // Central 4 dark squares around (3..4, 2..5)
      if ((r === 3 || r === 4) && c >= 2 && c <= 5) {
        centerBonus[idx] = 14;
      } else if (r >= 2 && r <= 5 && c >= 1 && c <= 6) {
        centerBonus[idx] = 7;
      }
      // Double corners: (7,0)/(6,1) and (0,7)/(1,6)
      if ((r >= 6 && c <= 1) || (r <= 1 && c >= 6)) {
        doubleCornerMask[idx] = 1;
      }
      // Main diagonal a1-h8 (r + c === 7)
      if (r + c === 7) mainDiagMask[idx] = 1;
    }
  }
  return { centerBonus, edgeMask, doubleCornerMask, mainDiagMask };
}

const EVAL_TABLES = getPieceSqValues();

/**
 * Pure integer tapered static evaluation from the perspective of `sideToMove`.
 * Positive score favors `sideToMove`.
 */
export function evaluateBoard(
  board: Uint8Array,
  sideToMove: Player,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): number {
  let redMat = 0;
  let blackMat = 0;
  let redPos = 0;
  let blackPos = 0;
  let redCount = 0;
  let blackCount = 0;
  let redKings = 0;
  let blackKings = 0;
  let redKingSumR = 0;
  let redKingSumC = 0;
  let blackKingSumR = 0;
  let blackKingSumC = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!isDarkSquare(r, c)) continue;
      const idx = rcToIndex(r, c);
      const p = board[idx];
      if (p === PIECE_EMPTY) continue;

      const isRed = p === PIECE_RED_MAN || p === PIECE_RED_KING;
      const king = p === PIECE_RED_KING || p === PIECE_BLACK_KING;

      if (isRed) {
        redCount++;
        if (king) {
          redKings++;
          redMat += CONFIG.EVAL_KING;
          redKingSumR += r;
          redKingSumC += c;
          redPos += EVAL_TABLES.centerBonus[idx];
          if (EVAL_TABLES.mainDiagMask[idx]) redPos += 5;
        } else {
          redMat += CONFIG.EVAL_MAN;
          // Advancement bonus: bigger on last two rows before promotion (r=1, r=2)
          const adv = 7 - r;
          redPos += adv * 4 + (adv >= 5 ? 10 : 0);
          redPos += EVAL_TABLES.centerBonus[idx];
          // Back-row guard bonus in opening/middlegame
          if (r === 7 && (c === 2 || c === 4 || c === 6)) redPos += 11;
        }
        // Diagonal support bonus
        if (r + 1 < 8 && c - 1 >= 0 && pieceOwner(board[rcToIndex(r + 1, c - 1)]) === PLAYER_RED) {
          redPos += 4;
        }
        if (r + 1 < 8 && c + 1 < 8 && pieceOwner(board[rcToIndex(r + 1, c + 1)]) === PLAYER_RED) {
          redPos += 4;
        }
        // Edge penalty if unsupported
        if (EVAL_TABLES.edgeMask[idx] && r > 0 && r < 7 && !king) {
          redPos -= 4;
        }
      } else {
        blackCount++;
        if (king) {
          blackKings++;
          blackMat += CONFIG.EVAL_KING;
          blackKingSumR += r;
          blackKingSumC += c;
          blackPos += EVAL_TABLES.centerBonus[idx];
          if (EVAL_TABLES.mainDiagMask[idx]) blackPos += 5;
        } else {
          blackMat += CONFIG.EVAL_MAN;
          const adv = r;
          blackPos += adv * 4 + (adv >= 5 ? 10 : 0);
          blackPos += EVAL_TABLES.centerBonus[idx];
          if (r === 0 && (c === 1 || c === 3 || c === 5)) blackPos += 11;
        }
        if (r - 1 >= 0 && c - 1 >= 0 && pieceOwner(board[rcToIndex(r - 1, c - 1)]) === PLAYER_BLACK) {
          blackPos += 4;
        }
        if (r - 1 >= 0 && c + 1 < 8 && pieceOwner(board[rcToIndex(r - 1, c + 1)]) === PLAYER_BLACK) {
          blackPos += 4;
        }
        if (EVAL_TABLES.edgeMask[idx] && r > 0 && r < 7 && !king) {
          blackPos -= 4;
        }
      }
    }
  }

  if (redCount === 0) return sideToMove === PLAYER_RED ? -WIN_SCORE : WIN_SCORE;
  if (blackCount === 0) return sideToMove === PLAYER_BLACK ? -WIN_SCORE : WIN_SCORE;

  // One king each endgame draw tendency
  if (redCount === 1 && blackCount === 1 && redKings === 1 && blackKings === 1) {
    return 0;
  }

  // Tapered phase: 0 (endgame) to 24 (opening)
  const totalPieces = redCount + blackCount;
  const phase = Math.min(24, totalPieces);
  const endgameWeight = 24 - phase;

  // Endgame king chase bonus when one side has clear king advantage
  let endgameBonus = 0;
  if (redKings > 0 && blackKings > 0 && totalPieces <= 8) {
    const rAvgR = Math.round(redKingSumR / redKings);
    const rAvgC = Math.round(redKingSumC / redKings);
    const bAvgR = Math.round(blackKingSumR / blackKings);
    const bAvgC = Math.round(blackKingSumC / blackKings);
    const dist = Math.abs(rAvgR - bAvgR) + Math.abs(rAvgC - bAvgC);
    if (redMat > blackMat) {
      endgameBonus += (14 - dist) * 3;
    } else if (blackMat > redMat) {
      endgameBonus -= (14 - dist) * 3;
    }
  }

  // Mobility difference
  const redMoves = getLegalMovesForBoard(board, PLAYER_RED, rules).moves.length;
  const blackMoves = getLegalMovesForBoard(board, PLAYER_BLACK, rules).moves.length;
  const mobility = (redMoves - blackMoves) * 3;
  const trapped = (redMoves === 0 ? -WIN_SCORE : 0) + (blackMoves === 0 ? WIN_SCORE : 0);
  if (trapped !== 0) {
    return sideToMove === PLAYER_RED ? trapped : -trapped;
  }

  const materialScore = redMat - blackMat;
  const positionalScore = Math.trunc(((redPos - blackPos) * (phase + 6)) / 24);
  const egScore = Math.trunc((endgameBonus * endgameWeight) / 24);

  const totalRed = materialScore + positionalScore + mobility + egScore;
  return sideToMove === PLAYER_RED ? totalRed : -totalRed;
}

/**
 * Fast board move applier for AI search.
 */
function applyMoveSearch(board: Uint8Array, player: Player, move: Move): Uint8Array {
  const next = new Uint8Array(board);
  const f = sqToRc(move.from);
  const t = sqToRc(move.to);
  const fIdx = rcToIndex(f.r, f.c);
  const tIdx = rcToIndex(t.r, t.c);
  const piece = next[fIdx];
  next[fIdx] = PIECE_EMPTY;
  for (let i = 0; i < move.captures.length; i++) {
    const c = sqToRc(move.captures[i]);
    next[rcToIndex(c.r, c.c)] = PIECE_EMPTY;
  }
  next[tIdx] = move.promotes ? makePiece(player, true) : piece;
  return next;
}

/**
 * Look up a book move for the current move history.
 */
export function getBookMove(
  state: GameState,
  rules: EngineRulesConfig,
  rng: () => number
): { move: Move; name: string } | null {
  if (state.moveHistory.length >= 4) return null;
  const played = state.moveHistory.map((m) => m.move.notation);
  const candidates: Array<{ move: Move; name: string }> = [];

  for (const line of OPENINGS_BOOK) {
    if (line.moves.length <= played.length) continue;
    let matches = true;
    for (let i = 0; i < played.length; i++) {
      if (line.moves[i] !== played[i]) {
        matches = false;
        break;
      }
    }
    if (!matches) continue;
    const nextNotation = line.moves[played.length];
    const mv = notationToMove(state, nextNotation, rules);
    if (mv) candidates.push({ move: mv, name: line.name });
  }

  if (candidates.length === 0) return null;
  const filtered =
    candidates.length > 1 ? candidates.filter((c) => c.name !== lastOpeningName) : candidates;
  const pick = filtered[Math.floor(rng() * filtered.length)];
  lastOpeningName = pick.name;
  return pick;
}

interface SearchContext {
  deadline: number;
  nodes: number;
  aborted: boolean;
  killers: Array<[number, number]>; // packed from*64+to per ply
  history: Int32Array; // 33*33
  rules: EngineRulesConfig;
  positionCounts: Map<number, number>;
  contempt: number;
}

function packMove(m: Move): number {
  return (m.from << 6) | m.to;
}

function scoreMoveOrder(
  m: Move,
  ttFrom: number,
  ttTo: number,
  ply: number,
  ctx: SearchContext
): number {
  if (m.from === ttFrom && m.to === ttTo) return 100_000;
  if (m.captures.length > 0) return 50_000 + m.captures.length * 1000 + (m.promotes ? 500 : 0);
  if (m.promotes) return 20_000;
  const pk = packMove(m);
  const k = ctx.killers[ply];
  if (k && (k[0] === pk || k[1] === pk)) return 10_000;
  return ctx.history[m.from * 33 + m.to] || 0;
}

function orderMoves(
  moves: Move[],
  ttFrom: number,
  ttTo: number,
  ply: number,
  ctx: SearchContext
): Move[] {
  if (moves.length <= 1) return moves;
  const scored = moves.map((m) => ({
    m,
    s: scoreMoveOrder(m, ttFrom, ttTo, ply, ctx),
  }));
  scored.sort((a, b) => b.s - a.s);
  return scored.map((x) => x.m);
}

function checkClock(ctx: SearchContext, nowFn: () => number): void {
  if ((ctx.nodes & 1023) === 0 && nowFn() >= ctx.deadline) {
    ctx.aborted = true;
  }
}

function quiescence(
  board: Uint8Array,
  player: Player,
  alpha: number,
  beta: number,
  depthLeft: number,
  ctx: SearchContext,
  nowFn: () => number
): number {
  ctx.nodes++;
  checkClock(ctx, nowFn);
  if (ctx.aborted) return 0;

  const { moves, capturesExist } = getLegalMovesForBoard(board, player, ctx.rules);
  if (moves.length === 0) return -WIN_SCORE;

  if (!capturesExist || depthLeft <= 0) {
    return evaluateBoard(board, player, ctx.rules);
  }

  let best = -INF;
  const opp = opposite(player);
  const capMoves = moves.filter((m) => m.captures.length > 0);
  for (let i = 0; i < capMoves.length; i++) {
    const nextBoard = applyMoveSearch(board, player, capMoves[i]);
    const score = -quiescence(nextBoard, opp, -beta, -alpha, depthLeft - 1, ctx, nowFn);
    if (ctx.aborted) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

function negamax(
  board: Uint8Array,
  player: Player,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  ctx: SearchContext,
  nowFn: () => number
): number {
  ctx.nodes++;
  checkClock(ctx, nowFn);
  if (ctx.aborted) return 0;

  const hash = computeHash(board, player);
  const reps = ctx.positionCounts.get(hash) || 0;
  if (ply > 0 && reps >= 2) {
    return -ctx.contempt; // avoid repetition when ahead, seek when behind
  }

  const origAlpha = alpha;
  const ttEntry = sharedTT.get(hash);
  if (ttEntry && ttEntry.depth >= depth && ply > 0) {
    if (ttEntry.flag === TT_EXACT) return ttEntry.score;
    if (ttEntry.flag === TT_LOWER && ttEntry.score > alpha) alpha = ttEntry.score;
    else if (ttEntry.flag === TT_UPPER && ttEntry.score < beta) beta = ttEntry.score;
    if (alpha >= beta) return ttEntry.score;
  }

  const { moves } = getLegalMovesForBoard(board, player, ctx.rules);
  if (moves.length === 0) {
    return -WIN_SCORE + ply; // prefer faster wins / slower losses
  }

  // Single-move forced extension (rule 228)
  const ext = moves.length === 1 && ply < 16 ? 1 : 0;
  const effectiveDepth = depth + ext;

  if (effectiveDepth <= 0) {
    return quiescence(board, player, alpha, beta, 6, ctx, nowFn);
  }

  const ordered = orderMoves(
    moves,
    ttEntry ? ttEntry.bestFrom : 0,
    ttEntry ? ttEntry.bestTo : 0,
    ply,
    ctx
  );

  ctx.positionCounts.set(hash, reps + 1);
  let bestScore = -INF;
  let bestMove: Move | null = ordered[0];
  const opp = opposite(player);

  for (let i = 0; i < ordered.length; i++) {
    const mv = ordered[i];
    const nextBoard = applyMoveSearch(board, player, mv);
    const score = -negamax(nextBoard, opp, effectiveDepth - 1, -beta, -alpha, ply + 1, ctx, nowFn);
    if (ctx.aborted) {
      ctx.positionCounts.set(hash, reps);
      return 0;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
    }
    if (score > alpha) {
      alpha = score;
      if (mv.captures.length === 0) {
        ctx.history[mv.from * 33 + mv.to] += depth * depth;
      }
    }
    if (alpha >= beta) {
      if (mv.captures.length === 0) {
        const pk = packMove(mv);
        if (!ctx.killers[ply]) ctx.killers[ply] = [pk, 0];
        else if (ctx.killers[ply][0] !== pk) {
          ctx.killers[ply][1] = ctx.killers[ply][0];
          ctx.killers[ply][0] = pk;
        }
      }
      break;
    }
  }

  ctx.positionCounts.set(hash, reps);

  let flag = TT_EXACT;
  if (bestScore <= origAlpha) flag = TT_UPPER;
  else if (bestScore >= beta) flag = TT_LOWER;
  sharedTT.set(hash, depth, bestScore, flag, bestMove);

  return bestScore;
}

function extractPV(
  board: Uint8Array,
  player: Player,
  maxLen: number,
  rules: EngineRulesConfig
): string[] {
  const pv: string[] = [];
  let curBoard = board;
  let curPlayer = player;
  const seen = new Set<number>();
  for (let i = 0; i < maxLen; i++) {
    const h = computeHash(curBoard, curPlayer);
    if (seen.has(h)) break;
    seen.add(h);
    const entry = sharedTT.get(h);
    if (!entry) break;
    const { moves } = getLegalMovesForBoard(curBoard, curPlayer, rules);
    const matched = moves.find((m) => m.from === entry.bestFrom && m.to === entry.bestTo);
    if (!matched) break;
    pv.push(matched.notation);
    curBoard = applyMoveSearch(curBoard, curPlayer, matched);
    curPlayer = opposite(curPlayer);
  }
  return pv;
}

export interface SearchOptions {
  difficulty: Difficulty;
  customDepth?: number;
  timeBudgetMs?: number;
  seed?: number;
  rules?: EngineRulesConfig;
  lowPowerMode?: boolean;
  useBook?: boolean;
  nowFn?: () => number;
}

/**
 * Find the best move for `state.currentPlayer`. Always returns a legal move if any exist.
 */
export function findBestMove(state: GameState, options: SearchOptions): AiSearchResult {
  const nowFn = options.nowFn || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const startTime = nowFn();
  const rules = options.rules || DEFAULT_RULES_CONFIG;
  const rng = options.seed !== undefined ? createSeededRng(options.seed) : Math.random;

  if (state.status !== STATUS_PLAYING) {
    return { move: null, score: 0, depth: 0, nodes: 0, elapsedMs: 0, pv: [], source: 'fallback' };
  }

  const { moves, capturesExist } = getLegalMovesForBoard(state.board, state.currentPlayer, rules);
  if (moves.length === 0) {
    return { move: null, score: -WIN_SCORE, depth: 0, nodes: 0, elapsedMs: 0, pv: [], source: 'fallback' };
  }

  // Only one legal move — return instantly
  if (moves.length === 1) {
    return {
      move: moves[0],
      score: evaluateBoard(state.board, state.currentPlayer, rules),
      depth: 1,
      nodes: 1,
      elapsedMs: Math.max(0, Math.round(nowFn() - startTime)),
      pv: [moves[0].notation],
      source: 'forced',
    };
  }

  // Easy: random legal move, always prefers captures
  if (options.difficulty === 'easy') {
    const pool = capturesExist ? moves.filter((m) => m.captures.length > 0) : moves;
    const pick = pool[Math.floor(rng() * pool.length)];
    return {
      move: pick,
      score: evaluateBoard(applyMoveSearch(state.board, state.currentPlayer, pick), opposite(state.currentPlayer), rules) * -1,
      depth: 1,
      nodes: pool.length,
      elapsedMs: Math.max(0, Math.round(nowFn() - startTime)),
      pv: [pick.notation],
      source: 'random',
    };
  }

  // Opening book for Hard & Master during first 4 moves
  const useBook =
    options.useBook !== false && (options.difficulty === 'hard' || options.difficulty === 'master');
  if (useBook && state.moveHistory.length < 4) {
    const book = getBookMove(state, rules, rng);
    if (book) {
      return {
        move: book.move,
        score: 0,
        depth: 0,
        nodes: 1,
        elapsedMs: Math.max(0, Math.round(nowFn() - startTime)),
        pv: [book.move.notation],
        source: 'book',
      };
    }
  }

  // Depth & time budget setup
  let maxDepth: number;
  let budgetMs: number;
  if (options.difficulty === 'medium') {
    maxDepth = CONFIG.DEPTHS.medium;
    budgetMs = options.timeBudgetMs ?? CONFIG.TIME_BUDGETS_MS.medium;
  } else if (options.difficulty === 'hard') {
    maxDepth = CONFIG.DEPTHS.hard;
    budgetMs = options.timeBudgetMs ?? CONFIG.TIME_BUDGETS_MS.hard;
  } else if (options.difficulty === 'master') {
    maxDepth = CONFIG.DEPTHS.master;
    budgetMs = options.timeBudgetMs ?? CONFIG.TIME_BUDGETS_MS.master;
  } else {
    maxDepth = Math.min(10, Math.max(1, options.customDepth ?? 6));
    budgetMs = options.timeBudgetMs ?? CONFIG.TIME_BUDGETS_MS.custom;
  }

  if (options.lowPowerMode) {
    maxDepth = Math.max(2, maxDepth - 2);
    budgetMs = Math.min(budgetMs, 600);
  }

  const posCounts = new Map<number, number>();
  for (const h of state.positionHistory) {
    posCounts.set(h, (posCounts.get(h) || 0) + 1);
  }

  const staticEval = evaluateBoard(state.board, state.currentPlayer, rules);
  const ctx: SearchContext = {
    deadline: startTime + budgetMs,
    nodes: 0,
    aborted: false,
    killers: [],
    history: new Int32Array(33 * 33),
    rules,
    positionCounts: posCounts,
    contempt: staticEval > 50 ? 20 : staticEval < -50 ? -20 : 0,
  };

  let bestMove: Move = moves[0];
  let bestScore = -INF;
  let completedDepth = 0;

  // Iterative deepening with aspiration windows
  for (let depth = 1; depth <= maxDepth; depth++) {
    let alpha = -INF;
    let beta = INF;
    if (depth >= 4 && Math.abs(bestScore) < WIN_SCORE / 2) {
      alpha = bestScore - 50;
      beta = bestScore + 50;
    }

    const searchRoot = (a: number, b: number): { move: Move; score: number } => {
      const rootHash = computeHash(state.board, state.currentPlayer);
      const ttEntry = sharedTT.get(rootHash);
      const ordered = orderMoves(
        moves,
        depth > 1 ? bestMove.from : ttEntry?.bestFrom || 0,
        depth > 1 ? bestMove.to : ttEntry?.bestTo || 0,
        0,
        ctx
      );

      let iterBest = ordered[0];
      let iterScore = -INF;
      const scoredEarly: Array<{ mv: Move; score: number }> = [];
      const opp = opposite(state.currentPlayer);

      for (let i = 0; i < ordered.length; i++) {
        const mv = ordered[i];
        const nextBoard = applyMoveSearch(state.board, state.currentPlayer, mv);
        const s = -negamax(nextBoard, opp, depth - 1, -b, -a, 1, ctx, nowFn);
        if (ctx.aborted) break;
        scoredEarly.push({ mv, score: s });
        if (s > iterScore) {
          iterScore = s;
          iterBest = mv;
        }
        if (s > a) a = s;
        if (a >= b) break;
      }

      // Controlled opening randomness within 8cp in first 6 plies
      if (!ctx.aborted && state.moveHistory.length < 6 && scoredEarly.length > 1) {
        const nearBest = scoredEarly.filter((x) => iterScore - x.score <= 8);
        if (nearBest.length > 1) {
          const picked = nearBest[Math.floor(rng() * nearBest.length)];
          return { move: picked.mv, score: picked.score };
        }
      }

      return { move: iterBest, score: iterScore };
    };

    let result = searchRoot(alpha, beta);
    if (!ctx.aborted && (result.score <= alpha || result.score >= beta) && (alpha > -INF || beta < INF)) {
      result = searchRoot(-INF, INF);
    }

    if (ctx.aborted) break;
    bestMove = result.move;
    bestScore = result.score;
    completedDepth = depth;
    sharedTT.set(state.hash, depth, bestScore, TT_EXACT, bestMove);

    if (Math.abs(bestScore) >= WIN_SCORE - 100) break; // forced win/loss found
    if (nowFn() - startTime > budgetMs * 0.75) break;
  }

  const elapsedMs = Math.max(0, Math.round(nowFn() - startTime));
  const pv = extractPV(state.board, state.currentPlayer, 6, rules);
  if (pv.length === 0) pv.push(bestMove.notation);

  return {
    move: bestMove,
    score: bestScore === -INF ? 0 : bestScore,
    depth: Math.max(1, completedDepth),
    nodes: ctx.nodes,
    elapsedMs,
    pv,
    source: 'search',
  };
}

/**
 * Evaluate whether the AI accepts a draw offer.
 * Accepts only if its evaluation is not clearly better (<= 30cp ahead).
 */
export function shouldAiAcceptDraw(
  state: GameState,
  aiSide: Player,
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG
): boolean {
  const res = findBestMove(
    state.currentPlayer === aiSide ? state : { ...state, currentPlayer: aiSide },
    { difficulty: 'medium', timeBudgetMs: 300, useBook: false, rules }
  );
  return res.score <= 30;
}

/**
 * Post-game analysis scanning a game's states for human mistakes.
 */
export function analyzeGameMoves(
  historyStates: GameState[],
  humanSide: Player | 'both',
  rules: EngineRulesConfig = DEFAULT_RULES_CONFIG,
  onProgress?: (pct: number) => void
): AnalysisItem[] {
  const items: AnalysisItem[] = [];
  const total = Math.max(1, historyStates.length - 1);

  for (let i = 0; i < historyStates.length - 1; i++) {
    const before = historyStates[i];
    const after = historyStates[i + 1];
    const lastRec = after.moveHistory[after.moveHistory.length - 1];
    if (!lastRec) continue;

    if (humanSide !== 'both' && lastRec.player !== humanSide) {
      if (onProgress) onProgress(Math.round(((i + 1) / total) * 100));
      continue;
    }

    const bestRes = findBestMove(before, {
      difficulty: 'medium',
      timeBudgetMs: 120,
      useBook: false,
      rules,
    });
    const playedEvalAfter = -evaluateBoard(after.board, after.currentPlayer, rules);
    const bestEval = bestRes.score;
    const loss = bestEval - playedEvalAfter;

    if (bestRes.move && bestRes.move.notation !== lastRec.move.notation && loss >= CONFIG.ANALYSIS_THRESHOLDS.inaccuracy) {
      let label: AnalysisItem['label'] = 'inaccuracy';
      if (loss >= CONFIG.ANALYSIS_THRESHOLDS.blunder) label = 'blunder';
      else if (loss >= CONFIG.ANALYSIS_THRESHOLDS.mistake) label = 'mistake';
      items.push({
        moveIndex: i,
        player: lastRec.player,
        played: lastRec.move.notation,
        best: bestRes.move.notation,
        loss: Math.round(loss),
        label,
        evalBefore: Math.round(bestEval),
        evalAfter: Math.round(playedEvalAfter),
      });
    }

    if (onProgress) onProgress(Math.round(((i + 1) / total) * 100));
  }

  return items;
}

/**
 * Simple AI-vs-AI benchmark helper.
 */
export function runBenchmark(
  games: number,
  redDiff: Difficulty,
  blackDiff: Difficulty,
  startState: GameState,
  seedBase = 12345
): { redWins: number; blackWins: number; draws: number; avgMoveMs: number; illegalMoves: number } {
  let redWins = 0;
  let blackWins = 0;
  let draws = 0;
  let totalMs = 0;
  let totalMoves = 0;
  let illegalMoves = 0;

  for (let g = 0; g < games; g++) {
    let cur = startState;
    let plies = 0;
    while (cur.status === STATUS_PLAYING && plies < 200) {
      const diff = cur.currentPlayer === PLAYER_RED ? redDiff : blackDiff;
      const res = findBestMove(cur, {
        difficulty: diff,
        timeBudgetMs: 120,
        seed: seedBase + g * 997 + plies,
        useBook: false,
      });
      if (!res.move) break;
      totalMs += res.elapsedMs;
      totalMoves++;
      const applied = applyMove(cur, res.move);
      if (!applied.state) {
        illegalMoves++;
        break;
      }
      cur = applied.state;
      plies++;
    }
    if (cur.winner === PLAYER_RED) redWins++;
    else if (cur.winner === PLAYER_BLACK) blackWins++;
    else draws++;
  }

  return {
    redWins,
    blackWins,
    draws,
    avgMoveMs: totalMoves > 0 ? Math.round(totalMs / totalMoves) : 0,
    illegalMoves,
  };
}
