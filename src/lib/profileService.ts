/**
 * Firestore service for private user PII record, public player profile,
 * XP/level progression, and immutable match history subcollection.
 */

import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AVATAR_IDS,
  AvatarId,
  PlayerProfileData,
  computeLevelFromXp,
  sanitizeBio,
  sanitizeDisplayName,
} from '../game/progression';
import { OperationType, db, handleFirestoreError } from './firebase';

export interface MatchHistoryItem {
  id: string;
  mode: 'ai' | 'local' | 'online';
  result: 'win' | 'loss' | 'draw';
  opponentName: string;
  movesCount: number;
  xpEarned: number;
  eloDelta: number;
  createdAtMs: number;
}

function isAvatarId(v: unknown): v is AvatarId {
  return typeof v === 'string' && (AVATAR_IDS as readonly string[]).includes(v);
}

function parseProfileDoc(data: Record<string, unknown>, fallbackUid: string): PlayerProfileData {
  return {
    uid: typeof data.uid === 'string' ? data.uid : fallbackUid,
    displayName: sanitizeDisplayName(String(data.displayName || 'Player')),
    avatarId: isAvatarId(data.avatarId) ? data.avatarId : 'crown',
    bio: sanitizeBio(String(data.bio || '')),
    xp: typeof data.xp === 'number' ? Math.max(0, Math.floor(data.xp)) : 0,
    level: typeof data.level === 'number' ? Math.max(1, Math.min(50, Math.floor(data.level))) : 1,
    elo: typeof data.elo === 'number' ? Math.max(100, Math.min(4000, Math.floor(data.elo))) : 1200,
    wins: typeof data.wins === 'number' ? Math.max(0, Math.floor(data.wins)) : 0,
    losses: typeof data.losses === 'number' ? Math.max(0, Math.floor(data.losses)) : 0,
    draws: typeof data.draws === 'number' ? Math.max(0, Math.floor(data.draws)) : 0,
    gamesPlayed: typeof data.gamesPlayed === 'number' ? Math.max(0, Math.floor(data.gamesPlayed)) : 0,
    onlineWins: typeof data.onlineWins === 'number' ? Math.max(0, Math.floor(data.onlineWins)) : 0,
    onlineLosses: typeof data.onlineLosses === 'number' ? Math.max(0, Math.floor(data.onlineLosses)) : 0,
    onlineDraws: typeof data.onlineDraws === 'number' ? Math.max(0, Math.floor(data.onlineDraws)) : 0,
    currentStreak: typeof data.currentStreak === 'number' ? Math.max(0, Math.floor(data.currentStreak)) : 0,
    longestStreak: typeof data.longestStreak === 'number' ? Math.max(0, Math.floor(data.longestStreak)) : 0,
    puzzlesSolved: typeof data.puzzlesSolved === 'number' ? Math.max(0, Math.floor(data.puzzlesSolved)) : 0,
    beatExpert: Boolean(data.beatExpert),
    multiJumpWin: Boolean(data.multiJumpWin),
  };
}

export async function ensureUserAndProfile(user: User): Promise<PlayerProfileData> {
  const uid = user.uid;
  const email = (user.email || `${uid}@player.local`).slice(0, 200);

  // 1. Private user doc (PII isolated to owner)
  const userPath = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (userSnap.data().email !== email) {
      await updateDoc(userRef, {
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // 2. Public non-PII profile doc
  const profilePath = `profiles/${uid}`;
  try {
    const profileRef = doc(db, 'profiles', uid);
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      return parseProfileDoc(snap.data() as Record<string, unknown>, uid);
    }

    const displayName = sanitizeDisplayName(user.displayName || email.split('@')[0] || 'Player');
    const fresh: PlayerProfileData = {
      uid,
      displayName,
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

    await setDoc(profileRef, {
      ...fresh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function updateProfileIdentity(
  uid: string,
  patch: { displayName: string; avatarId: AvatarId; bio: string }
): Promise<{ displayName: string; avatarId: AvatarId; bio: string }> {
  const clean = {
    displayName: sanitizeDisplayName(patch.displayName),
    avatarId: isAvatarId(patch.avatarId) ? patch.avatarId : 'crown',
    bio: sanitizeBio(patch.bio),
  };
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: clean.displayName,
      avatarId: clean.avatarId,
      bio: clean.bio,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveProfileProgress(
  uid: string,
  next: PlayerProfileData
): Promise<void> {
  const path = `profiles/${uid}`;
  const clampedXp = Math.max(0, Math.min(10000000, Math.floor(next.xp)));
  const clampedLevel = computeLevelFromXp(clampedXp);
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      xp: clampedXp,
      level: clampedLevel,
      elo: Math.max(100, Math.min(4000, Math.floor(next.elo))),
      wins: Math.max(0, Math.floor(next.wins)),
      losses: Math.max(0, Math.floor(next.losses)),
      draws: Math.max(0, Math.floor(next.draws)),
      gamesPlayed: Math.max(0, Math.floor(next.gamesPlayed)),
      onlineWins: Math.max(0, Math.floor(next.onlineWins)),
      onlineLosses: Math.max(0, Math.floor(next.onlineLosses)),
      onlineDraws: Math.max(0, Math.floor(next.onlineDraws)),
      currentStreak: Math.max(0, Math.floor(next.currentStreak)),
      longestStreak: Math.max(0, Math.floor(next.longestStreak)),
      puzzlesSolved: Math.max(0, Math.floor(next.puzzlesSolved)),
      beatExpert: Boolean(next.beatExpert),
      multiJumpWin: Boolean(next.multiJumpWin),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchHistory(
  uid: string,
  entry: Omit<MatchHistoryItem, 'id' | 'createdAtMs'>
): Promise<void> {
  const path = `profiles/${uid}/matches`;
  try {
    await addDoc(collection(db, 'profiles', uid, 'matches'), {
      ownerId: uid,
      mode: entry.mode,
      result: entry.result,
      opponentName: entry.opponentName.trim().slice(0, 40) || 'Opponent',
      movesCount: Math.max(0, Math.min(1000, Math.floor(entry.movesCount))),
      xpEarned: Math.max(0, Math.min(500, Math.floor(entry.xpEarned))),
      eloDelta: Math.max(-100, Math.min(100, Math.floor(entry.eloDelta))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRecentMatches(uid: string): Promise<MatchHistoryItem[]> {
  const path = `profiles/${uid}/matches`;
  try {
    const q = query(
      collection(db, 'profiles', uid, 'matches'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt;
      const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
      return {
        id: d.id,
        mode: data.mode as 'ai' | 'local' | 'online',
        result: data.result as 'win' | 'loss' | 'draw',
        opponentName: String(data.opponentName || 'Opponent'),
        movesCount: Number(data.movesCount || 0),
        xpEarned: Number(data.xpEarned || 0),
        eloDelta: Number(data.eloDelta || 0),
        createdAtMs: ms,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
