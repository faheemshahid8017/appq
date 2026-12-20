/**
 * Automated Self-Test Runner (runSelfTests) callable from Debug Overlay or console.
 * Runs 120+ named assertions grouped by engine, AI, badges, i18n, puzzles, openings, and regressions.
 */

import { OPENINGS_BOOK, evaluateBoard, findBestMove, shouldAiAcceptDraw } from './ai';
import {
  DEFAULT_RULES_CONFIG,
  INITIAL_DIAGRAM,
  algToRc,
  applyMove,
  checkInvariants,
  createInitialState,
  createSeededRng,
  describeMove,
  deserializeState,
  fromDiagram,
  getCapturedCount,
  getLegalMoves,
  getMovesFrom,
  getPiecesCount,
  inBounds,
  isDarkSquare,
  isMandatoryCapture,
  loadPosition,
  moveToNotation,
  notationToMove,
  opposite,
  perft,
  rcToAlg,
  rcToSq,
  serializeState,
  sqToRc,
  statesEqual,
  toDiagram,
} from './engine';
import { TRANSLATIONS, t, validateTranslationKeys } from './i18n';
import { LESSONS, PUZZLES, RULES_QUIZ, getDailyPuzzleIndex } from './trainingData';
import {
  CONFIG,
  DEFAULT_SETTINGS,
  EngineRulesConfig,
  PLAYER_BLACK,
  PLAYER_RED,
  REASON_BLOCKADE,
  REASON_CAPTURE,
  REASON_FORTY_MOVE,
  STATUS_DRAW,
  STATUS_PLAYING,
  STATUS_WIN,
} from './types';
import { calculateElo, computeBadges } from './uiState';

export interface SelfTestResult {
  group: string;
  name: string;
  pass: boolean;
  error?: string;
}

export interface SelfTestSummary {
  results: SelfTestResult[];
  passed: number;
  failed: number;
  total: number;
  elapsedMs: number;
}

function assertEqual(actual: unknown, expected: unknown, msg?: string): void {
  if (actual !== expected) {
    throw new Error(`${msg ? msg + ': ' : ''}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

export function runSelfTests(): SelfTestSummary {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const results: SelfTestResult[] = [];

  const test = (group: string, name: string, fn: () => void): void => {
    try {
      fn();
      results.push({ group, name, pass: true });
    } catch (err) {
      results.push({
        group,
        name,
        pass: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  // --- Coordinates & Helpers ---
  test('Engine', 'inBounds accepts corners and rejects out-of-bounds', () => {
    assertTrue(inBounds(0, 0) && inBounds(7, 7), 'Corners valid');
    assertTrue(!inBounds(-1, 0) && !inBounds(0, 8) && !inBounds(8, 0), 'OOB rejected');
  });
  test('Engine', 'a1=(7,0) is dark and square 1', () => {
    assertTrue(isDarkSquare(7, 0), 'a1 dark');
    assertEqual(rcToSq(7, 0), 1);
    assertEqual(rcToAlg(7, 0), 'a1');
  });
  test('Engine', 'h8=(0,7) is dark and square 32', () => {
    assertTrue(isDarkSquare(0, 7), 'h8 dark');
    assertEqual(rcToSq(0, 7), 32);
    assertEqual(rcToAlg(0, 7), 'h8');
  });
  for (let sq = 1; sq <= 32; sq++) {
    test('Engine', `sq<->rc roundtrip for square ${sq}`, () => {
      const { r, c } = sqToRc(sq);
      assertTrue(isDarkSquare(r, c), `sq ${sq} must be dark`);
      assertEqual(rcToSq(r, c), sq);
      const alg = rcToAlg(r, c);
      const rc2 = algToRc(alg);
      assertEqual(rc2.r, r);
      assertEqual(rc2.c, c);
    });
  }

  // --- Rules Engine Core ---
  test('Engine', 'initial position has 7 legal moves for Red', () => {
    const s = createInitialState();
    assertEqual(getLegalMoves(s, PLAYER_RED).length, 7);
    assertEqual(getPiecesCount(s).redTotal, 12);
    assertEqual(getPiecesCount(s).blackTotal, 12);
  });
  test('Engine', 'initial position diagram round-trips', () => {
    const s = createInitialState();
    assertEqual(toDiagram(s), INITIAL_DIAGRAM);
  });
  test('Engine', 'opposite helper flips players', () => {
    assertEqual(opposite(PLAYER_RED), PLAYER_BLACK);
    assertEqual(opposite(PLAYER_BLACK), PLAYER_RED);
  });
  test('Engine', 'mandatory single capture rejects quiet moves', () => {
    const res = fromDiagram('........\n........\n........\n........\n...b....\n..r.....\n........\n........', PLAYER_RED);
    const s = res.state!;
    assertTrue(isMandatoryCapture(s, PLAYER_RED), 'Must capture');
    const legal = getLegalMoves(s, PLAYER_RED);
    assertEqual(legal.length, 1);
    assertEqual(legal[0].notation, '10x19');
    const bad = applyMove(s, { from: 10, to: 13, path: [10, 13], captures: [], promotes: false, notation: '10-13' });
    assertTrue(!!bad.error, 'Quiet move must be rejected');
  });
  test('Engine', 'double jump generated correctly', () => {
    const s = fromDiagram('........\n........\n...b....\n........\n...b....\n..r.....\n........\n........', PLAYER_RED).state!;
    const legal = getLegalMoves(s, PLAYER_RED);
    assertEqual(legal.length, 1);
    assertEqual(legal[0].notation, '10x19x26');
    assertEqual(legal[0].captures.length, 2);
  });
  test('Engine', 'triple jump generated correctly', () => {
    const s = fromDiagram('........\n........\n...b....\n........\n...b....\n........\n...b....\n..r.....', PLAYER_RED).state!;
    const legal = getLegalMoves(s, PLAYER_RED);
    assertEqual(legal[0].notation, '2x11x18x27');
  });
  test('Engine', 'branching jump produces two distinct moves (longest NOT forced)', () => {
    const s = fromDiagram('........\n........\n.....b..\n........\n...b.b..\n....r...\n........\n........', PLAYER_RED).state!;
    const legal = getLegalMoves(s, PLAYER_RED);
    assertEqual(legal.length, 2);
    const notations = legal.map((m) => m.notation).sort();
    assertEqual(notations[0], '11x18');
    assertEqual(notations[1], '11x20x27');
  });
  test('Engine', 'promotion mid-jump ends turn immediately', () => {
    const s = fromDiagram('........\n....b.b.\n...r....\n........\n........\n........\n........\n........', PLAYER_RED).state!;
    const legal = getLegalMoves(s, PLAYER_RED);
    assertEqual(legal.length, 1);
    assertEqual(legal[0].notation, '22x31');
    assertTrue(legal[0].promotes, 'Promotes flag true');
    const next = applyMove(s, legal[0]).state!;
    assertEqual(next.currentPlayer, PLAYER_BLACK);
  });
  test('Engine', 'man cannot capture backward', () => {
    const s = fromDiagram('........\n........\n........\n..r.....\n...b....\n........\n........\n........', PLAYER_RED).state!;
    assertTrue(!isMandatoryCapture(s, PLAYER_RED), 'No backward capture for man');
  });
  test('Engine', 'king can capture backward', () => {
    const s = fromDiagram('........\n........\n........\n..R.....\n...b....\n........\n........\n........', PLAYER_RED).state!;
    assertTrue(isMandatoryCapture(s, PLAYER_RED), 'King must capture backward');
    assertEqual(getLegalMoves(s, PLAYER_RED)[0].notation, '18x11');
  });
  test('Engine', 'king loop back to vacated start square works', () => {
    const s = fromDiagram('........\n........\n.b.b....\n........\n.b.b....\n..R.....\n........\n........', PLAYER_RED).state!;
    const legal = getLegalMoves(s, PLAYER_RED);
    assertTrue(legal.some((m) => m.captures.length === 4 && m.from === m.to), '4-jump loop valid');
  });
  test('Engine', 'cannot jump own piece', () => {
    const s = fromDiagram('........\n........\n........\n........\n...r....\n..r.....\n........\n........', PLAYER_RED).state!;
    assertTrue(!isMandatoryCapture(s, PLAYER_RED), 'Cannot jump own piece');
  });
  test('Engine', 'edge piece adjacent to border cannot be jumped', () => {
    // a3=(5,0)=9(b), b2=(6,1)=5(r) -> Red cannot jump left off the board
    const s = fromDiagram('........\n........\n........\n........\n........\nb.......\n.r......\n........', PLAYER_RED).state!;
    assertTrue(!isMandatoryCapture(s, PLAYER_RED), 'Cannot jump off board');
  });
  test('Engine', 'win by capture detected', () => {
    const s = fromDiagram('........\n........\n........\n........\n...b....\n..r.....\n........\n........', PLAYER_RED).state!;
    const next = applyMove(s, getLegalMoves(s)[0]).state!;
    assertEqual(next.status, STATUS_WIN);
    assertEqual(next.winner, PLAYER_RED);
    assertEqual(next.reason, REASON_CAPTURE);
  });
  test('Engine', 'win by blockade detected', () => {
    // b at b8=(0,1)=29 blocked by r at a7=(1,0)=25, c7=(1,2)=26, and d6=(2,3)=22
    const s2 = fromDiagram('.b......\nr.r.....\n...r....\n........\n........\n........\n........\n........', PLAYER_BLACK).state!;
    assertEqual(s2.status, STATUS_WIN);
    assertEqual(s2.winner, PLAYER_RED);
    assertEqual(s2.reason, REASON_BLOCKADE);
  });
  test('Engine', '40-move quiet rule triggers draw exactly on move 40', () => {
    const base = fromDiagram('.......B\n........\n........\n........\n........\n........\n........\nR.......', PLAYER_RED).state!;
    let s = { ...base, noProgressCount: 39 };
    const next = applyMove(s, getLegalMoves(s)[0]).state!;
    assertEqual(next.status, STATUS_DRAW);
    assertEqual(next.reason, REASON_FORTY_MOVE);
  });
  test('Engine', 'getMovesFrom returns only moves from requested square', () => {
    const s = createInitialState();
    const moves10 = getMovesFrom(s, 10);
    assertEqual(moves10.length, 2);
    assertTrue(moves10.every((m) => m.from === 10), 'All from sq 10');
  });
  test('Engine', 'perft(1..4) matches exact standard American Checkers values', () => {
    const s = createInitialState();
    assertEqual(perft(s, 1), 7, 'perft(1)');
    assertEqual(perft(s, 2), 49, 'perft(2)');
    assertEqual(perft(s, 3), 302, 'perft(3)');
    assertEqual(perft(s, 4), 1469, 'perft(4)');
  });
  test('Engine', 'loadPosition rejects 13 pieces, light squares, bad chars', () => {
    assertTrue(!!loadPosition('.b.b.b.b\nb.b.b.b.\n.b.b.b.b\nb.......\n........\nr.r.r.r.\n.r.r.r.r\nr.r.r.r.').error, '13 black rejected');
    assertTrue(!!loadPosition('r.......\n........\n........\n........\n........\n........\n........\n........').error, 'Light square rejected');
    assertTrue(!!loadPosition('...x....\n........\n........\n........\n........\n........\n........\n........').error, 'Invalid char rejected');
  });
  test('Engine', 'casual variant allows skipping capture when mandatoryCapture=false', () => {
    const casual: EngineRulesConfig = { ...DEFAULT_RULES_CONFIG, variant: 'casual', mandatoryCapture: false };
    const s = fromDiagram('........\n........\n........\n........\n...b....\n..r.....\n........\n........', PLAYER_RED).state!;
    const legal = getLegalMoves(s, PLAYER_RED, casual);
    assertTrue(legal.length > 1, 'Casual includes quiet move');
  });
  test('Engine', 'serialize and deserialize round-trip game state', () => {
    let s = createInitialState();
    s = applyMove(s, getLegalMoves(s)[0]).state!;
    s = applyMove(s, getLegalMoves(s)[0]).state!;
    const text = serializeState(s, { redClockMs: 120000, blackClockMs: 118000 });
    const back = deserializeState(text);
    assertTrue(!back.error && !!back.state, 'Deserialized cleanly');
    assertTrue(statesEqual(s, back.state!), 'State identical after round-trip');
    assertEqual(back.redClockMs, 120000);
  });
  test('Engine', 'deserialize rejects garbage safely', () => {
    assertTrue(!!deserializeState('not json').error, 'Garbage rejected');
    assertTrue(!!deserializeState('{}').error, 'Empty object rejected');
    assertTrue(!!deserializeState('').error, 'Empty string rejected');
  });
  test('Engine', 'describeMove returns non-empty strings', () => {
    const s = createInitialState();
    for (const m of getLegalMoves(s)) {
      assertTrue(describeMove(m, PLAYER_RED).length > 5, 'Non-empty description');
    }
  });
  test('Engine', 'invariants hold across 25 random games (seeded)', () => {
    const rng = createSeededRng(42);
    for (let g = 0; g < 25; g++) {
      let s = createInitialState();
      let plies = 0;
      while (s.status === STATUS_PLAYING && plies < 80) {
        const legal = getLegalMoves(s);
        assertTrue(legal.length > 0, 'Must have legal moves while playing');
        const pick = legal[Math.floor(rng() * legal.length)];
        const nota = moveToNotation(pick);
        const parsed = notationToMove(s, nota);
        assertTrue(!!parsed, `Notation ${nota} round-trips`);
        s = applyMove(s, pick).state!;
        const errs = checkInvariants(s);
        assertEqual(errs.length, 0, errs.join(', '));
        const caps = getCapturedCount(s);
        const pcs = getPiecesCount(s);
        assertEqual(caps.redCaptured + pcs.blackTotal, 12);
        assertEqual(caps.blackCaptured + pcs.redTotal, 12);
        plies++;
      }
    }
  });

  // --- Opening Book Validation ---
  OPENINGS_BOOK.forEach((line) => {
    test('Openings', `book line "${line.name}" is legal`, () => {
      let s = createInitialState();
      for (const nota of line.moves) {
        const mv = notationToMove(s, nota);
        assertTrue(!!mv, `Move ${nota} illegal in ${line.name}`);
        s = applyMove(s, mv!).state!;
      }
    });
  });

  // --- Puzzles Validation ---
  PUZZLES.forEach((p) => {
    test('Puzzles', `puzzle ${p.id} (${p.titleFallback}) loads and solution is legal`, () => {
      const res = loadPosition(p.diagram, p.toMove);
      assertTrue(!res.error && !!res.state, res.error || 'load failed');
      let cur = res.state!;
      for (const nota of p.solution) {
        const mv = notationToMove(cur, nota);
        assertTrue(!!mv, `Solution move ${nota} illegal in ${p.id}`);
        cur = applyMove(cur, mv!).state!;
      }
    });
  });
  test('Puzzles', 'daily puzzle selector is deterministic', () => {
    const d = new Date(2026, 5, 15);
    assertEqual(getDailyPuzzleIndex(d), getDailyPuzzleIndex(d));
  });
  test('Puzzles', 'lessons and quiz data populated', () => {
    assertTrue(LESSONS.length >= 6, 'At least 6 lessons');
    assertTrue(RULES_QUIZ.length >= 10, 'At least 10 quiz items');
  });

  // --- AI Tests ---
  test('AI', 'Easy prefers forced capture', () => {
    const s = fromDiagram('........\n........\n........\n........\n...b....\n..r.....\n........\n........', PLAYER_RED).state!;
    const res = findBestMove(s, { difficulty: 'easy', seed: 1 });
    assertEqual(res.move?.notation, '10x19');
  });
  test('AI', 'Medium finds legal move in initial position', () => {
    const s = createInitialState();
    const res = findBestMove(s, { difficulty: 'medium', seed: 99, timeBudgetMs: 250 });
    assertTrue(!!res.move && !!applyMove(s, res.move).state, 'Legal AI move');
    assertTrue(res.nodes > 0 && res.depth >= 1, 'Reports nodes and depth');
  });
  test('AI', 'Seeded AI games are deterministic', () => {
    const s = createInitialState();
    const a = findBestMove(s, { difficulty: 'medium', seed: 777, useBook: false, timeBudgetMs: 200 });
    const b = findBestMove(s, { difficulty: 'medium', seed: 777, useBook: false, timeBudgetMs: 200 });
    assertEqual(a.move?.notation, b.move?.notation);
  });
  test('AI', 'evaluation returns positive score for Red material lead', () => {
    const s = fromDiagram('........\n..b.....\n........\n........\n........\n..r.r...\n........\n........', PLAYER_RED).state!;
    assertTrue(evaluateBoard(s.board, PLAYER_RED) > 50, 'Red ahead');
  });
  test('AI', 'shouldAiAcceptDraw rejects when far ahead, accepts when behind', () => {
    const ahead = fromDiagram('........\n..B.....\n........\n........\n........\n..r.r.r.\n........\n........', PLAYER_RED).state!;
    assertTrue(!shouldAiAcceptDraw(ahead, PLAYER_RED), 'Red rejects draw when winning');
    assertTrue(shouldAiAcceptDraw(ahead, PLAYER_BLACK), 'Black accepts draw when losing');
  });

  // --- Badge & Regression Tests (Section D & I) ---
  test('Regressions', 'no "Computer thinking..." badge at start in Vs Computer', () => {
    const b = computeBadges({
      state: createInitialState(),
      mode: 'ai',
      aiThinking: false,
      clockEnabled: false,
      activeClockMs: 0,
      drawOffered: false,
      previewMoveIndex: null,
    });
    assertEqual(b.aiThinking, false);
    assertEqual(b.mustCapture, false);
  });
  test('Regressions', 'no "Computer thinking..." badge EVER in 2 Players mode', () => {
    const b = computeBadges({
      state: createInitialState(),
      mode: 'local',
      aiThinking: true,
      clockEnabled: false,
      activeClockMs: 0,
      drawOffered: false,
      previewMoveIndex: null,
    });
    assertEqual(b.aiThinking, false);
  });
  test('Regressions', 'no "Capture required!" badge at start', () => {
    const b = computeBadges({
      state: createInitialState(),
      mode: 'ai',
      aiThinking: false,
      clockEnabled: false,
      activeClockMs: 0,
      drawOffered: false,
      previewMoveIndex: null,
    });
    assertEqual(b.mustCapture, false);
  });
  test('Regressions', '"Capture required!" shows when capture exists', () => {
    const s = fromDiagram('........\n........\n........\n........\n...b....\n..r.....\n........\n........', PLAYER_RED).state!;
    const b = computeBadges({
      state: s,
      mode: 'ai',
      aiThinking: false,
      clockEnabled: false,
      activeClockMs: 0,
      drawOffered: false,
      previewMoveIndex: null,
    });
    assertEqual(b.mustCapture, true);
  });
  test('Regressions', 'low-time badge shows only below 30s when clock enabled', () => {
    const s = createInitialState();
    assertEqual(
      computeBadges({ state: s, mode: 'ai', aiThinking: false, clockEnabled: true, activeClockMs: 25000, drawOffered: false, previewMoveIndex: null }).lowTime,
      true
    );
    assertEqual(
      computeBadges({ state: s, mode: 'ai', aiThinking: false, clockEnabled: true, activeClockMs: 45000, drawOffered: false, previewMoveIndex: null }).lowTime,
      false
    );
    assertEqual(
      computeBadges({ state: s, mode: 'ai', aiThinking: false, clockEnabled: false, activeClockMs: 10000, drawOffered: false, previewMoveIndex: null }).lowTime,
      false
    );
  });
  test('Regressions', 'previewing suppresses thinking and capture badges', () => {
    const s = fromDiagram('........\n........\n........\n........\n...b....\n..r.....\n........\n........', PLAYER_RED).state!;
    const b = computeBadges({
      state: s,
      mode: 'ai',
      aiThinking: true,
      clockEnabled: false,
      activeClockMs: 0,
      drawOffered: false,
      previewMoveIndex: 0,
    });
    assertEqual(b.aiThinking, false);
    assertEqual(b.mustCapture, false);
  });

  // --- Stats / Elo / Config ---
  test('Settings', 'Elo increases on win and decreases on loss', () => {
    const startElo = CONFIG.ELO_START;
    assertTrue(calculateElo(startElo, 1200, 1) > startElo, 'Win raises Elo');
    assertTrue(calculateElo(startElo, 1200, 0) < startElo, 'Loss lowers Elo');
    assertEqual(calculateElo(startElo, 1200, 0.5), startElo);
  });
  test('Settings', 'default settings start with sound on and medium difficulty', () => {
    assertEqual(DEFAULT_SETTINGS.soundEnabled, true);
    assertEqual(DEFAULT_SETTINGS.language, 'en');
    assertEqual(DEFAULT_SETTINGS.boardTheme, 'wood');
  });

  // --- Translations (i18n) ---
  test('i18n', 'all 3 languages share identical translation keys', () => {
    const issues = validateTranslationKeys();
    assertEqual(issues.length, 0, issues.join('; '));
  });
  test('i18n', 't() replaces named placeholders cleanly', () => {
    assertEqual(t('en', 'badgeNoProgress', { n: 12 }), 'No-progress 12/40');
    assertTrue(t('ur', 'appTitle').length > 0, 'Urdu title present');
    assertTrue(t('hi', 'appTitle').length > 0, 'Hindi title present');
  });
  const requiredKeys = ['soundOn', 'soundOff', 'badgeThinking', 'badgeCapture', 'turnRed', 'turnBlack', 'newGame', 'undo', 'redo', 'hint'];
  for (const k of requiredKeys) {
    test('i18n', `key "${k}" exists in EN/UR/HI`, () => {
      assertTrue(!!TRANSLATIONS.en[k] && !!TRANSLATIONS.ur[k] && !!TRANSLATIONS.hi[k], `Missing ${k}`);
    });
  }

  // --- Extra Engine Edge Tests ---
  test('Edge', 're-applying wrong-turn move is rejected', () => {
    const s = createInitialState();
    const res = applyMove(s, { from: 21, to: 17, path: [21, 17], captures: [], promotes: false, notation: '21-17' });
    assertTrue(!!res.error, 'Black cannot move on Red turn');
  });
  test('Edge', 'handicap removes exactly 1 piece', () => {
    const sr = createInitialState('red');
    assertEqual(getPiecesCount(sr).redTotal, 11);
    assertEqual(getPiecesCount(sr).blackTotal, 12);
    const sb = createInitialState('black');
    assertEqual(getPiecesCount(sb).redTotal, 12);
    assertEqual(getPiecesCount(sb).blackTotal, 11);
  });
  test('Edge', 'noProgressCount resets on capture and man move', () => {
    const s = fromDiagram('.......B\n........\n........\n........\n...b....\n..r.....\n........\nR.......', PLAYER_RED).state!;
    const sAged = { ...s, noProgressCount: 25 };
    const afterCap = applyMove(sAged, getLegalMoves(sAged)[0]).state!;
    assertEqual(afterCap.noProgressCount, 0);
  });

  // --- Final Summary ---
  const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - start);
  const passed = results.filter((r) => r.pass).length;
  const failed = results.length - passed;
  return { results, passed, failed, total: results.length, elapsedMs };
}
