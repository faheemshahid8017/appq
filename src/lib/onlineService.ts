/**
 * Real-time Firestore multiplayer room service for playing online with friends.
 * Uses 6-character invite codes, atomic writeBatch for move + room sync,
 * preset friendly emotes, and strict board serialization (64-char string).
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AvatarId, PlayerProfileData, sanitizeDisplayName } from '../game/progression';
import {
  ClockOption,
  GameReason,
  GameState,
  Move,
  PLAYER_BLACK,
  PLAYER_RED,
  Player,
} from '../game/types';
import { OperationType, db, handleFirestoreError } from './firebase';

export const EMOTE_CODES = ['hello', 'good_luck', 'nice_move', 'wow', 'gg', 'rematch'] as const;
export type EmoteCode = (typeof EMOTE_CODES)[number];

export interface OnlineRoomData {
  roomCode: string;
  hostUid: string;
  hostName: string;
  hostAvatar: AvatarId;
  hostLevel: number;
  hostElo: number;
  hostSide: Player;
  guestUid: string;
  guestName: string;
  guestAvatar: AvatarId | '';
  guestLevel: number;
  guestElo: number;
  memberUids: string[];
  status: 'waiting' | 'playing' | 'win' | 'draw' | 'abandoned';
  boardStr: string;
  currentPlayer: Player;
  moveCount: number;
  noProgressCount: number;
  winner: 0 | 1 | 2;
  reason: GameReason | '';
  drawOfferedBy: string;
  clockMinutes: ClockOption;
  incrementSeconds: 0 | 2 | 5;
  redClockMs: number;
  blackClockMs: number;
  lastMoveNotation: string;
  lastMoveFrom: number;
  lastMoveTo: number;
  lastMovePath: number[];
  lastMoveCaptures: number[];
  lastMovePromotes: boolean;
  lastMovePlayer: 0 | 1 | 2;
  rematchRoomCode: string;
  updatedAtMs: number;
}

export interface RoomMoveEntry {
  moveIndex: number;
  player: Player;
  notation: string;
  from: number;
  to: number;
  path: number[];
  captures: number[];
  promotes: boolean;
  boardStr: string;
}

export interface RoomEmoteEntry {
  id: string;
  authorUid: string;
  authorName: string;
  code: EmoteCode;
  createdAtMs: number;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function encodeBoard(board: Uint8Array): string {
  let out = '';
  for (let i = 0; i < 64; i++) {
    out += String(board[i] ?? 0);
  }
  return out;
}

export function decodeBoard(boardStr: string): Uint8Array {
  const arr = new Uint8Array(64);
  if (boardStr.length !== 64) return arr;
  for (let i = 0; i < 64; i++) {
    const n = Number(boardStr[i]);
    arr[i] = n >= 0 && n <= 4 ? n : 0;
  }
  return arr;
}

function parseRoomDoc(data: Record<string, unknown>): OnlineRoomData {
  const updated = data.updatedAt as { toMillis?: () => number } | undefined;
  return {
    roomCode: String(data.roomCode || ''),
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'Host'),
    hostAvatar: (data.hostAvatar as AvatarId) || 'crown',
    hostLevel: Number(data.hostLevel || 1),
    hostElo: Number(data.hostElo || 1200),
    hostSide: data.hostSide === 2 ? PLAYER_BLACK : PLAYER_RED,
    guestUid: String(data.guestUid || ''),
    guestName: String(data.guestName || ''),
    guestAvatar: (data.guestAvatar as AvatarId | '') || '',
    guestLevel: Number(data.guestLevel || 0),
    guestElo: Number(data.guestElo || 0),
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    status: (data.status as OnlineRoomData['status']) || 'waiting',
    boardStr: String(data.boardStr || ''),
    currentPlayer: data.currentPlayer === 2 ? PLAYER_BLACK : PLAYER_RED,
    moveCount: Number(data.moveCount || 0),
    noProgressCount: Number(data.noProgressCount || 0),
    winner: (data.winner === 1 || data.winner === 2 ? data.winner : 0) as 0 | 1 | 2,
    reason: (data.reason as GameReason | '') || '',
    drawOfferedBy: String(data.drawOfferedBy || ''),
    clockMinutes: (data.clockMinutes as ClockOption) || 0,
    incrementSeconds: (data.incrementSeconds as 0 | 2 | 5) || 0,
    redClockMs: Number(data.redClockMs || 0),
    blackClockMs: Number(data.blackClockMs || 0),
    lastMoveNotation: String(data.lastMoveNotation || ''),
    lastMoveFrom: Number(data.lastMoveFrom || 0),
    lastMoveTo: Number(data.lastMoveTo || 0),
    lastMovePath: Array.isArray(data.lastMovePath) ? data.lastMovePath.map(Number) : [],
    lastMoveCaptures: Array.isArray(data.lastMoveCaptures) ? data.lastMoveCaptures.map(Number) : [],
    lastMovePromotes: Boolean(data.lastMovePromotes),
    lastMovePlayer: (data.lastMovePlayer === 1 || data.lastMovePlayer === 2 ? data.lastMovePlayer : 0) as 0 | 1 | 2,
    rematchRoomCode: String(data.rematchRoomCode || ''),
    updatedAtMs: updated && typeof updated.toMillis === 'function' ? updated.toMillis() : Date.now(),
  };
}

export function getMySideInRoom(room: OnlineRoomData, uid: string): Player | null {
  if (uid === room.hostUid) return room.hostSide;
  if (room.guestUid && uid === room.guestUid) {
    return room.hostSide === PLAYER_RED ? PLAYER_BLACK : PLAYER_RED;
  }
  return null;
}

export async function createOnlineRoom(
  profile: PlayerProfileData,
  initialState: GameState,
  opts: { hostSide: Player; clockMinutes: ClockOption; incrementSeconds: 0 | 2 | 5 }
): Promise<OnlineRoomData> {
  const clockMs = opts.clockMinutes * 60_000;
  let code = generateRoomCode();

  // Guarantee uniqueness (retry up to 3 times if collision)
  for (let attempt = 0; attempt < 3; attempt++) {
    const existing = await getDoc(doc(db, 'rooms', code)).catch(() => null);
    if (!existing || !existing.exists()) break;
    code = generateRoomCode();
  }

  const payload = {
    roomCode: code,
    hostUid: profile.uid,
    hostName: sanitizeDisplayName(profile.displayName),
    hostAvatar: profile.avatarId,
    hostLevel: Math.max(1, Math.min(50, Math.floor(profile.level))),
    hostElo: Math.max(100, Math.min(4000, Math.floor(profile.elo))),
    hostSide: opts.hostSide,
    guestUid: '',
    guestName: '',
    guestAvatar: '',
    guestLevel: 0,
    guestElo: 0,
    memberUids: [profile.uid],
    status: 'waiting' as const,
    boardStr: encodeBoard(initialState.board),
    currentPlayer: PLAYER_RED,
    moveCount: 0,
    noProgressCount: 0,
    winner: 0 as const,
    reason: '',
    drawOfferedBy: '',
    clockMinutes: opts.clockMinutes,
    incrementSeconds: opts.incrementSeconds,
    redClockMs: clockMs,
    blackClockMs: clockMs,
    lastMoveNotation: '',
    lastMoveFrom: 0,
    lastMoveTo: 0,
    lastMovePath: [] as number[],
    lastMoveCaptures: [] as number[],
    lastMovePromotes: false,
    lastMovePlayer: 0 as const,
    rematchRoomCode: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `rooms/${code}`;
  try {
    await setDoc(doc(db, 'rooms', code), payload);
    return {
      ...payload,
      guestAvatar: '',
      reason: '',
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinOnlineRoom(
  roomCodeRaw: string,
  profile: PlayerProfileData
): Promise<{ room: OnlineRoomData | null; errorKey?: string }> {
  const code = normalizeRoomCode(roomCodeRaw);
  if (code.length !== 6) return { room: null, errorKey: 'onlineInvalidCode' };

  const path = `rooms/${code}`;
  try {
    const ref = doc(db, 'rooms', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { room: null, errorKey: 'onlineRoomNotFound' };
    }
    const data = parseRoomDoc(snap.data() as Record<string, unknown>);

    // Rejoin if already a member
    if (data.memberUids.includes(profile.uid)) {
      return { room: data };
    }

    if (data.status !== 'waiting' || data.guestUid !== '') {
      return { room: null, errorKey: 'onlineRoomFull' };
    }

    await updateDoc(ref, {
      guestUid: profile.uid,
      guestName: sanitizeDisplayName(profile.displayName),
      guestAvatar: profile.avatarId,
      guestLevel: Math.max(1, Math.min(50, Math.floor(profile.level))),
      guestElo: Math.max(100, Math.min(4000, Math.floor(profile.elo))),
      memberUids: [data.hostUid, profile.uid],
      status: 'playing',
      updatedAt: serverTimestamp(),
    });

    const refreshed = await getDoc(ref);
    return { room: parseRoomDoc(refreshed.data() as Record<string, unknown>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingRoom(roomCode: string): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      status: 'abandoned',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitOnlineMove(
  room: OnlineRoomData,
  uid: string,
  move: Move,
  nextState: GameState,
  clocks: { redClockMs: number; blackClockMs: number }
): Promise<void> {
  const nextMoveIndex = room.moveCount + 1;
  const moveId = `m${String(nextMoveIndex).padStart(4, '0')}`;
  const boardStr = encodeBoard(nextState.board);
  const path = `rooms/${room.roomCode}`;

  const batch = writeBatch(db);
  const roomRef = doc(db, 'rooms', room.roomCode);
  const moveRef = doc(db, 'rooms', room.roomCode, 'moves', moveId);

  batch.update(roomRef, {
    boardStr,
    currentPlayer: nextState.currentPlayer,
    moveCount: nextMoveIndex,
    noProgressCount: Math.min(40, Math.max(0, nextState.noProgressCount)),
    status: nextState.status,
    winner: nextState.winner ?? 0,
    reason: nextState.reason ?? '',
    drawOfferedBy: '',
    redClockMs: Math.max(0, Math.round(clocks.redClockMs)),
    blackClockMs: Math.max(0, Math.round(clocks.blackClockMs)),
    lastMoveNotation: move.notation.slice(0, 48),
    lastMoveFrom: move.from,
    lastMoveTo: move.to,
    lastMovePath: move.path.slice(0, 13),
    lastMoveCaptures: move.captures.slice(0, 12),
    lastMovePromotes: Boolean(move.promotes),
    lastMovePlayer: room.currentPlayer,
    updatedAt: serverTimestamp(),
  });

  batch.set(moveRef, {
    moveIndex: nextMoveIndex,
    player: room.currentPlayer,
    authorUid: uid,
    notation: move.notation.slice(0, 48),
    from: move.from,
    to: move.to,
    path: move.path.slice(0, 13),
    captures: move.captures.slice(0, 12),
    promotes: Boolean(move.promotes),
    boardStr,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function offerOrClearDraw(roomCode: string, offerUid: string): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      drawOfferedBy: offerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function acceptOnlineDraw(roomCode: string): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      status: 'draw',
      winner: 0,
      reason: 'agreement',
      drawOfferedBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resignOnlineRoom(room: OnlineRoomData, mySide: Player): Promise<void> {
  const winner = mySide === PLAYER_RED ? PLAYER_BLACK : PLAYER_RED;
  const path = `rooms/${room.roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', room.roomCode), {
      status: 'win',
      winner,
      reason: 'resign',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimOnlineTimeout(
  roomCode: string,
  winner: Player,
  clocks: { redClockMs: number; blackClockMs: number }
): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      status: 'win',
      winner,
      reason: 'timeout',
      redClockMs: winner === PLAYER_BLACK ? 0 : Math.max(0, Math.round(clocks.redClockMs)),
      blackClockMs: winner === PLAYER_RED ? 0 : Math.max(0, Math.round(clocks.blackClockMs)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkRematchRoom(oldRoomCode: string, newRoomCode: string): Promise<void> {
  const path = `rooms/${oldRoomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', oldRoomCode), {
      rematchRoomCode: newRoomCode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendRoomEmote(
  roomCode: string,
  authorUid: string,
  authorName: string,
  code: EmoteCode
): Promise<void> {
  const path = `rooms/${roomCode}/emotes`;
  const id = `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'rooms', roomCode, 'emotes', id), {
      authorUid,
      authorName: sanitizeDisplayName(authorName),
      code,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToRoom(
  roomCode: string,
  onData: (room: OnlineRoomData | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `rooms/${roomCode}`;
  return onSnapshot(
    doc(db, 'rooms', roomCode),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseRoomDoc(snap.data() as Record<string, unknown>));
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeToRoomMoves(
  roomCode: string,
  onMoves: (moves: RoomMoveEntry[]) => void
): () => void {
  const path = `rooms/${roomCode}/moves`;
  const q = query(collection(db, 'rooms', roomCode, 'moves'), orderBy('moveIndex', 'asc'), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const list: RoomMoveEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          moveIndex: Number(data.moveIndex || 0),
          player: data.player === 2 ? PLAYER_BLACK : PLAYER_RED,
          notation: String(data.notation || ''),
          from: Number(data.from || 0),
          to: Number(data.to || 0),
          path: Array.isArray(data.path) ? data.path.map(Number) : [],
          captures: Array.isArray(data.captures) ? data.captures.map(Number) : [],
          promotes: Boolean(data.promotes),
          boardStr: String(data.boardStr || ''),
        };
      });
      onMoves(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeToRoomEmotes(
  roomCode: string,
  onEmotes: (emotes: RoomEmoteEntry[]) => void
): () => void {
  const path = `rooms/${roomCode}/emotes`;
  const q = query(collection(db, 'rooms', roomCode, 'emotes'), orderBy('createdAt', 'desc'), limit(6));
  return onSnapshot(
    q,
    (snap) => {
      const items: RoomEmoteEntry[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || ''),
          code: (data.code as EmoteCode) || 'hello',
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onEmotes(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function fetchMyActiveRooms(uid: string): Promise<OnlineRoomData[]> {
  const path = 'rooms';
  try {
    const q = query(
      collection(db, 'rooms'),
      where('memberUids', 'array-contains', uid),
      orderBy('updatedAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseRoomDoc(d.data() as Record<string, unknown>));
  } catch (error) {
    // Fallback without orderBy in case composite index is still building
    try {
      const fallbackQ = query(
        collection(db, 'rooms'),
        where('memberUids', 'array-contains', uid),
        limit(10)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => parseRoomDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    } catch {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
}
