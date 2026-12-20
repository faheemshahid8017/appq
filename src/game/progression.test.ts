import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACHIEVEMENTS,
  MAX_LEVEL,
  calculateMatchXp,
  computeLevelFromXp,
  createGuestProfile,
  getLevelProgress,
  getRankForLevel,
  sanitizeBio,
  sanitizeDisplayName,
  totalXpForLevel,
  xpForNextLevel,
} from './progression';
import { validateTranslationKeys } from './i18n';
import { createInitialState } from './engine';
import { decodeBoard, encodeBoard, generateRoomCode, normalizeRoomCode } from '../lib/onlineService';

test('XP & level curve is strictly monotonic and capped at MAX_LEVEL', () => {
  let prev = 0;
  for (let lv = 1; lv < MAX_LEVEL; lv++) {
    const need = xpForNextLevel(lv);
    assert.ok(need > 0, `Level ${lv} must require positive XP`);
    const total = totalXpForLevel(lv + 1);
    assert.equal(total, prev + need);
    assert.equal(computeLevelFromXp(total), lv + 1);
    assert.equal(computeLevelFromXp(total - 1), lv);
    prev = total;
  }
  const overMax = getLevelProgress(prev + 999999);
  assert.equal(overMax.level, MAX_LEVEL);
  assert.equal(overMax.isMaxLevel, true);
  assert.equal(overMax.progressPct, 100);
});

test('rank tiers cover levels 1..MAX_LEVEL continuously', () => {
  assert.equal(getRankForLevel(1).id, 'novice');
  assert.equal(getRankForLevel(5).id, 'apprentice');
  assert.equal(getRankForLevel(10).id, 'tactician');
  assert.equal(getRankForLevel(17).id, 'strategist');
  assert.equal(getRankForLevel(25).id, 'master');
  assert.equal(getRankForLevel(35).id, 'grandmaster');
  assert.equal(getRankForLevel(50).id, 'champion');
});

test('match XP rewards match difficulty and online modes', () => {
  assert.equal(calculateMatchXp({ mode: 'ai', result: 'win', difficulty: 'easy' }), 40);
  assert.equal(calculateMatchXp({ mode: 'ai', result: 'win', difficulty: 'master' }), 200);
  assert.equal(calculateMatchXp({ mode: 'ai', result: 'draw', difficulty: 'medium' }), 38);
  assert.equal(calculateMatchXp({ mode: 'online', result: 'win' }), 140);
  assert.equal(calculateMatchXp({ mode: 'online', result: 'draw' }), 65);
  assert.equal(calculateMatchXp({ mode: 'puzzle', result: 'win' }), 30);
});

test('sanitization & achievements unlock properly', () => {
  assert.equal(sanitizeDisplayName('   '), 'Player');
  assert.equal(sanitizeDisplayName('A'.repeat(50)).length, 32);
  assert.equal(sanitizeBio('B'.repeat(200)).length, 120);

  const g = createGuestProfile();
  assert.equal(ACHIEVEMENTS.filter((a) => a.unlocked(g)).length, 0);
  const leveled = {
    ...g,
    wins: 3,
    longestStreak: 3,
    onlineWins: 1,
    level: 5,
    beatExpert: true,
    multiJumpWin: true,
    puzzlesSolved: 3,
    gamesPlayed: 25,
  };
  assert.equal(ACHIEVEMENTS.filter((a) => a.unlocked(leveled)).length, ACHIEVEMENTS.length);
});

test('online room code and 64-char board encoding round-trip', () => {
  for (let i = 0; i < 20; i++) {
    const code = generateRoomCode();
    assert.match(code, /^[A-Z0-9]{6}$/);
  }
  assert.equal(normalizeRoomCode('ab-c 123!'), 'ABC123');

  const init = createInitialState('none');
  const encoded = encodeBoard(init.board);
  assert.equal(encoded.length, 64);
  assert.match(encoded, /^[0-4]{64}$/);
  const decoded = decodeBoard(encoded);
  assert.deepEqual(Array.from(decoded), Array.from(init.board));
});

test('i18n translation packs have exact key parity across en, ur, hi', () => {
  const issues = validateTranslationKeys();
  assert.deepEqual(issues, []);
});
