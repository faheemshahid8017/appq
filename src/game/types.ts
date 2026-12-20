/**
 * Core types, constants, and single CONFIG object for Classic Checkers (Draughts).
 * All magic strings, rule parameters, and theme definitions live here.
 */

export const BOARD_SIZE = 8;

export const PLAYER_RED = 1 as const;
export const PLAYER_BLACK = 2 as const;
export type Player = typeof PLAYER_RED | typeof PLAYER_BLACK;

export const PIECE_EMPTY = 0 as const;
export const PIECE_RED_MAN = 1 as const;
export const PIECE_RED_KING = 2 as const;
export const PIECE_BLACK_MAN = 3 as const;
export const PIECE_BLACK_KING = 4 as const;
export type PieceCode =
  | typeof PIECE_EMPTY
  | typeof PIECE_RED_MAN
  | typeof PIECE_RED_KING
  | typeof PIECE_BLACK_MAN
  | typeof PIECE_BLACK_KING;

export const STATUS_PLAYING = 'playing' as const;
export const STATUS_WIN = 'win' as const;
export const STATUS_DRAW = 'draw' as const;
export type GameStatus = typeof STATUS_PLAYING | typeof STATUS_WIN | typeof STATUS_DRAW;

export const REASON_CAPTURE = 'capture' as const;
export const REASON_BLOCKADE = 'blockade' as const;
export const REASON_TIMEOUT = 'timeout' as const;
export const REASON_RESIGN = 'resign' as const;
export const REASON_AGREEMENT = 'agreement' as const;
export const REASON_REPETITION = 'repetition' as const;
export const REASON_FORTY_MOVE = 'forty_move' as const;
export type GameReason =
  | typeof REASON_CAPTURE
  | typeof REASON_BLOCKADE
  | typeof REASON_TIMEOUT
  | typeof REASON_RESIGN
  | typeof REASON_AGREEMENT
  | typeof REASON_REPETITION
  | typeof REASON_FORTY_MOVE;

export type GameMode = 'ai' | 'local' | 'online' | 'training' | 'watch' | 'games';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'master' | 'custom';
export type Language = 'en' | 'ur' | 'hi';
export type BoardTheme = 'wood' | 'midnight' | 'emerald';
export type PieceStyle = 'classic' | 'flat' | 'ring';
export type ColorMode = 'dark' | 'light' | 'system';
export type AnimSpeed = 'slow' | 'normal' | 'fast' | 'off';
export type RuleVariant = 'american' | 'casual';
export type ClockOption = 0 | 3 | 5 | 10; // minutes per side, 0 = Off
export type FsmState =
  | 'idle'
  | 'selecting'
  | 'animating'
  | 'aiThinking'
  | 'previewing'
  | 'gameOver'
  | 'dialog';

export interface Coord {
  r: number;
  c: number;
}

export interface Move {
  from: number; // standard square number 1..32
  to: number;   // standard square number 1..32
  path: number[]; // sequence of square numbers including from and to
  captures: number[]; // square numbers captured in order
  promotes: boolean;
  notation: string;
}

export interface MoveRecord {
  move: Move;
  player: Player;
  timestamp: number;
  evalAfter?: number;
}

export interface GameState {
  board: Uint8Array; // length 64, indexed r * 8 + c
  currentPlayer: Player;
  moveHistory: MoveRecord[];
  noProgressCount: number; // quiet king moves toward 40-move rule
  positionHistory: number[]; // Zobrist-like 32-bit position hashes since last capture/man move
  status: GameStatus;
  winner: Player | null;
  reason: GameReason | null;
  hash: number;
  mandatoryCapture: boolean;
}

export interface EngineRulesConfig {
  variant: RuleVariant;
  mandatoryCapture: boolean;
  maxChainLength: number;
  noProgressDrawLimit: number;
  repetitionDrawCount: number;
}

export interface Settings {
  language: Language;
  colorMode: ColorMode;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyle;
  animSpeed: AnimSpeed;
  soundEnabled: boolean;
  volume: number; // 0..100
  showLegalMoves: boolean;
  autoFlip: boolean;
  highContrast: boolean;
  showEvalBar: boolean;
  showCoordinates: boolean;
  showSquareNumbers: boolean;
  coachMode: boolean;
  highlightThreats: boolean;
  confirmEveryMove: boolean;
  largePieces: boolean;
  stickySelection: boolean;
  dimOnAiThink: boolean;
  reduceEffects: boolean;
  lowPowerMode: boolean;
  autoPlayForced: boolean;
  hintLimit: number; // 0 = unlimited, 3 = challenge limit
  boardScale: number; // 70..100
  customDepth: number; // 1..10
  oneHandedLayout: boolean;
  leftHandedLayout: boolean;
  focusMode: boolean;
  highContrastRings: boolean;
  showButtonLabels: boolean;
  timeFormatLong: boolean;
  casualAllowNonCapture: boolean;
  redName: string;
  blackName: string;
}

export interface GameConfig {
  mode: GameMode;
  humanSide: Player;
  difficulty: Difficulty;
  watchBlackDifficulty: Difficulty;
  clockMinutes: ClockOption;
  incrementSeconds: number;
  handicap: 'none' | 'red' | 'black';
  variant: RuleVariant;
}

export interface StatsEntry {
  wins: number;
  losses: number;
  draws: number;
}

export interface SessionStats {
  byDifficulty: Record<Difficulty, StatsEntry>;
  localGames: number;
  gamesPlayed: number;
  elo: number;
  currentStreak: number;
  longestStreak: number;
  lastGame: {
    moves: number;
    durationSec: number;
    result: string;
  } | null;
}

export interface PuzzleDef {
  id: string;
  titleKey: string;
  titleFallback: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  diagram: string;
  toMove: Player;
  solution: string[]; // notation steps (player, reply, player...)
  objectiveKey: string;
  objectiveFallback: string;
  explanationKey: string;
  explanationFallback: string;
  category: 'tactics' | 'capture' | 'multijump' | 'endgame' | 'race';
}

export interface AiSearchResult {
  move: Move | null;
  score: number;
  depth: number;
  nodes: number;
  elapsedMs: number;
  pv: string[];
  source: 'book' | 'search' | 'random' | 'forced' | 'fallback';
}

export interface AnalysisItem {
  moveIndex: number;
  player: Player;
  played: string;
  best: string;
  loss: number;
  label: 'inaccuracy' | 'mistake' | 'blunder';
  evalBefore: number;
  evalAfter: number;
}

export interface UiBadgeState {
  aiThinking: boolean;
  mustCapture: boolean;
  noProgress: number;
  noProgressLimit: number;
  lowTime: boolean;
  drawOffered: boolean;
  previewMoveIndex: number | null;
  trainingMode: boolean;
  canClaimRepetition: boolean;
}

export interface UiEventLogEntry {
  id: number;
  time: string;
  action: string;
  detail?: string;
}

export const CONFIG = Object.freeze({
  VERSION: 'v2.0',
  MAX_CHAIN_LENGTH: 12,
  NO_PROGRESS_LIMIT: 40,
  REPETITION_LIMIT: 3,
  MAX_HISTORY_LENGTH: 1000,
  MAX_UI_LOG: 50,
  AI_DELAY_MIN_MS: 400,
  AI_DELAY_MAX_MS: 700,
  LOW_TIME_THRESHOLD_SEC: 30,
  MAX_PAUSES: 3,
  MAX_PAUSE_SECONDS: 60,
  ELO_START: 1200,
  ELO_K: 24,
  ELO_RATINGS: Object.freeze({
    easy: 800,
    medium: 1200,
    hard: 1600,
    master: 2000,
    custom: 1400,
  }),
  DEPTHS: Object.freeze({
    easy: 1,
    medium: 4,
    hard: 8,
    master: 12,
  }),
  TIME_BUDGETS_MS: Object.freeze({
    easy: 150,
    medium: 600,
    hard: 1500,
    master: 3000,
    custom: 1800,
  }),
  ANIM_DURATION_MS: Object.freeze({
    slow: 400,
    normal: 250,
    fast: 120,
    off: 0,
  }),
  EVAL_MAN: 100,
  EVAL_KING: 160,
  ANALYSIS_THRESHOLDS: Object.freeze({
    inaccuracy: 40,
    mistake: 80,
    blunder: 150,
  }),
});

export const DEFAULT_SETTINGS: Settings = {
  language: 'en',
  colorMode: 'light',
  boardTheme: 'wood',
  pieceStyle: 'classic',
  animSpeed: 'normal',
  soundEnabled: true,
  volume: 80,
  showLegalMoves: true,
  autoFlip: false,
  highContrast: false,
  showEvalBar: false,
  showCoordinates: true,
  showSquareNumbers: false,
  coachMode: true,
  highlightThreats: false,
  confirmEveryMove: false,
  largePieces: true,
  stickySelection: false,
  dimOnAiThink: false,
  reduceEffects: false,
  lowPowerMode: false,
  autoPlayForced: false,
  hintLimit: 0,
  boardScale: 100,
  customDepth: 6,
  oneHandedLayout: false,
  leftHandedLayout: false,
  focusMode: false,
  highContrastRings: true,
  showButtonLabels: true,
  timeFormatLong: false,
  casualAllowNonCapture: false,
  redName: '',
  blackName: '',
};

export const DEFAULT_GAME_CONFIG: GameConfig = {
  mode: 'ai',
  humanSide: PLAYER_RED,
  difficulty: 'easy',
  watchBlackDifficulty: 'easy',
  clockMinutes: 0,
  incrementSeconds: 0,
  handicap: 'none',
  variant: 'american',
};

export const KEYBOARD_SHORTCUTS = Object.freeze([
  { key: 'U', labelKey: 'shortcutUndo', descKey: 'shortcutUndoDesc' },
  { key: 'R', labelKey: 'shortcutRedo', descKey: 'shortcutRedoDesc' },
  { key: 'H', labelKey: 'shortcutHint', descKey: 'shortcutHintDesc' },
  { key: 'N', labelKey: 'shortcutNewGame', descKey: 'shortcutNewGameDesc' },
  { key: 'F', labelKey: 'shortcutFlip', descKey: 'shortcutFlipDesc' },
  { key: 'M', labelKey: 'shortcutMute', descKey: 'shortcutMuteDesc' },
  { key: 'S', labelKey: 'shortcutSettings', descKey: 'shortcutSettingsDesc' },
  { key: '?', labelKey: 'shortcutHelp', descKey: 'shortcutHelpDesc' },
  { key: 'Arrows', labelKey: 'shortcutArrows', descKey: 'shortcutArrowsDesc' },
  { key: 'Enter / Space', labelKey: 'shortcutSelect', descKey: 'shortcutSelectDesc' },
  { key: 'Esc', labelKey: 'shortcutEsc', descKey: 'shortcutEscDesc' },
]);
