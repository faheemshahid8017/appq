/**
 * Pure XP, Level Curve, Rank Tiers, Avatars, and Achievements system.
 * Zero DOM or Firebase dependencies so it is fully unit-testable.
 */

import { Difficulty } from './types';

export const AVATAR_IDS = [
  'crown',
  'shield',
  'knight',
  'diamond',
  'flame',
  'owl',
  'star',
  'fox',
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export const MAX_LEVEL = 50;

export type RankTierId =
  | 'novice'
  | 'apprentice'
  | 'tactician'
  | 'strategist'
  | 'master'
  | 'grandmaster'
  | 'champion';

export interface RankTierInfo {
  id: RankTierId;
  minLevel: number;
  maxLevel: number;
  color: string;
  accentBg: string;
}

export const RANK_TIERS: readonly RankTierInfo[] = Object.freeze([
  { id: 'novice', minLevel: 1, maxLevel: 4, color: '#64748b', accentBg: 'rgba(100,116,139,0.14)' },
  { id: 'apprentice', minLevel: 5, maxLevel: 9, color: '#0284c7', accentBg: 'rgba(2,132,199,0.14)' },
  { id: 'tactician', minLevel: 10, maxLevel: 16, color: '#059669', accentBg: 'rgba(5,150,105,0.14)' },
  { id: 'strategist', minLevel: 17, maxLevel: 24, color: '#6366f1', accentBg: 'rgba(99,102,241,0.14)' },
  { id: 'master', minLevel: 25, maxLevel: 34, color: '#d97706', accentBg: 'rgba(217,119,6,0.16)' },
  { id: 'grandmaster', minLevel: 35, maxLevel: 44, color: '#e11d48', accentBg: 'rgba(225,29,72,0.15)' },
  { id: 'champion', minLevel: 45, maxLevel: 50, color: '#ea580c', accentBg: 'rgba(234,88,12,0.18)' },
]);

export interface PlayerProfileData {
  uid: string;
  displayName: string;
  avatarId: AvatarId;
  bio: string;
  xp: number;
  level: number;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  onlineWins: number;
  onlineLosses: number;
  onlineDraws: number;
  currentStreak: number;
  longestStreak: number;
  puzzlesSolved: number;
  beatExpert: boolean;
  multiJumpWin: boolean;
}

export interface LevelProgress {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPct: number; // 0..100
  isMaxLevel: boolean;
  rank: RankTierInfo;
}

export interface AchievementDef {
  id: string;
  labelKey: string;
  descKey: string;
  unlocked: (p: PlayerProfileData) => boolean;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = Object.freeze([
  {
    id: 'first_win',
    labelKey: 'achFirstWin',
    descKey: 'achFirstWinDesc',
    unlocked: (p) => p.wins >= 1,
  },
  {
    id: 'streak_3',
    labelKey: 'achStreak3',
    descKey: 'achStreak3Desc',
    unlocked: (p) => p.longestStreak >= 3,
  },
  {
    id: 'online_player',
    labelKey: 'achOnline',
    descKey: 'achOnlineDesc',
    unlocked: (p) => p.onlineWins + p.onlineLosses + p.onlineDraws >= 1,
  },
  {
    id: 'online_winner',
    labelKey: 'achOnlineWin',
    descKey: 'achOnlineWinDesc',
    unlocked: (p) => p.onlineWins >= 1,
  },
  {
    id: 'giant_slayer',
    labelKey: 'achGiantSlayer',
    descKey: 'achGiantSlayerDesc',
    unlocked: (p) => p.beatExpert,
  },
  {
    id: 'multi_jump',
    labelKey: 'achMultiJump',
    descKey: 'achMultiJumpDesc',
    unlocked: (p) => p.multiJumpWin,
  },
  {
    id: 'puzzle_solver',
    labelKey: 'achPuzzles',
    descKey: 'achPuzzlesDesc',
    unlocked: (p) => p.puzzlesSolved >= 3,
  },
  {
    id: 'level_5',
    labelKey: 'achLevel5',
    descKey: 'achLevel5Desc',
    unlocked: (p) => p.level >= 5,
  },
  {
    id: 'veteran',
    labelKey: 'achVeteran',
    descKey: 'achVeteranDesc',
    unlocked: (p) => p.gamesPlayed >= 25,
  },
]);

/** XP needed to advance from `level` to `level + 1`. */
export function xpForNextLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  if (lv >= MAX_LEVEL) return 0;
  return Math.round(120 + (lv - 1) * 75 + Math.pow(lv - 1, 1.32) * 16);
}

/** Cumulative XP required to reach `level`. */
export function totalXpForLevel(level: number): number {
  const target = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  let total = 0;
  for (let l = 1; l < target; l++) {
    total += xpForNextLevel(l);
  }
  return total;
}

export function getRankForLevel(level: number): RankTierInfo {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return RANK_TIERS.find((t) => lv >= t.minLevel && lv <= t.maxLevel) || RANK_TIERS[0];
}

export function computeLevelFromXp(xp: number): number {
  let remaining = Math.max(0, Math.floor(xp));
  let level = 1;
  while (level < MAX_LEVEL) {
    const needed = xpForNextLevel(level);
    if (remaining < needed) break;
    remaining -= needed;
    level += 1;
  }
  return level;
}

export function getLevelProgress(xp: number): LevelProgress {
  const totalXp = Math.max(0, Math.floor(xp));
  const level = computeLevelFromXp(totalXp);
  const floorXp = totalXpForLevel(level);
  const isMaxLevel = level >= MAX_LEVEL;
  const xpIntoLevel = isMaxLevel ? 0 : totalXp - floorXp;
  const xpNeededForNext = isMaxLevel ? 0 : xpForNextLevel(level);
  const progressPct = isMaxLevel
    ? 100
    : xpNeededForNext > 0
    ? Math.max(0, Math.min(100, Math.round((xpIntoLevel / xpNeededForNext) * 100)))
    : 100;

  return {
    level,
    totalXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPct,
    isMaxLevel,
    rank: getRankForLevel(level),
  };
}

export interface XpAwardInput {
  mode: 'ai' | 'local' | 'online' | 'puzzle';
  result: 'win' | 'loss' | 'draw';
  difficulty?: Difficulty;
  movesCount?: number;
}

export function calculateMatchXp(input: XpAwardInput): number {
  if (input.mode === 'puzzle') return 30;
  if (input.mode === 'local') return 20;

  if (input.mode === 'online') {
    if (input.result === 'win') return 140;
    if (input.result === 'draw') return 65;
    return (input.movesCount ?? 0) >= 6 ? 25 : 10;
  }

  // AI match
  const baseByDiff: Record<Difficulty, number> = {
    easy: 40,
    medium: 75,
    hard: 125,
    master: 200,
    custom: 90,
  };
  const winXp = baseByDiff[input.difficulty ?? 'medium'];
  if (input.result === 'win') return winXp;
  if (input.result === 'draw') return Math.round(winXp * 0.5);
  return (input.movesCount ?? 0) >= 8 ? 15 : 5;
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned || 'Player';
}

export function sanitizeBio(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 120);
}

export function createGuestProfile(): PlayerProfileData {
  return {
    uid: 'guest',
    displayName: 'Guest Player',
    avatarId: 'crown',
    bio: '',
    xp: 0,
    level: 1,
    elo: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    gamesPlayed: 0,
    onlineWins: 0,
    onlineLosses: 0,
    onlineDraws: 0,
    currentStreak: 0,
    longestStreak: 0,
    puzzlesSolved: 0,
    beatExpert: false,
    multiJumpWin: false,
  };
}
