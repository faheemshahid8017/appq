/**
 * Online Friend Multiplayer Lobby Modal:
 * - Requires Google sign-in for verified real-time Firestore rooms.
 * - Create a room (choose color, clock, Fischer increment).
 * - Join a friend's room by 6-character code or shared invite link.
 * - Resume active/waiting rooms and share invite link while waiting.
 */

import React, { useEffect, useState } from 'react';
import { t } from '../game/i18n';
import { PlayerProfileData } from '../game/progression';
import { ClockOption, Language, PLAYER_BLACK, PLAYER_RED, Player } from '../game/types';
import { OnlineRoomData, normalizeRoomCode } from '../lib/onlineService';
import { AvatarBadge } from './AvatarBadge';
import { Modal } from './Dialogs';
import { CopyIcon, GlobeIcon, LinkIcon, PlayIcon } from './Icons';

interface OnlineLobbyModalProps {
  open: boolean;
  lang: Language;
  signedIn: boolean;
  authBusy: boolean;
  profile: PlayerProfileData;
  activeRoom: OnlineRoomData | null;
  myRooms: OnlineRoomData[];
  initialJoinCode?: string;
  busy: boolean;
  errorText: string | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onCreateRoom: (opts: {
    hostSide: Player;
    clockMinutes: ClockOption;
    incrementSeconds: 0 | 2 | 5;
  }) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onOpenRoom: (room: OnlineRoomData) => void;
  onCancelWaitingRoom: (roomCode: string) => Promise<void>;
  onCopy: (text: string) => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  open,
  lang,
  signedIn,
  authBusy,
  profile,
  activeRoom,
  myRooms,
  initialJoinCode = '',
  busy,
  errorText,
  onClose,
  onSignIn,
  onCreateRoom,
  onJoinRoom,
  onOpenRoom,
  onCancelWaitingRoom,
  onCopy,
}) => {
  const [hostSide, setHostSide] = useState<Player>(PLAYER_RED);
  const [clockMinutes, setClockMinutes] = useState<ClockOption>(5);
  const [incrementSeconds, setIncrementSeconds] = useState<0 | 2 | 5>(2);
  const [joinCode, setJoinCode] = useState(initialJoinCode);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(normalizeRoomCode(initialJoinCode));
    }
  }, [initialJoinCode]);

  const inviteLink = (code: string) => {
    if (typeof window === 'undefined') return code;
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    return url.toString();
  };

  return (
    <Modal
      open={open}
      wide
      title={t(lang, 'onlineTitle')}
      onClose={onClose}
      closeLabel={t(lang, 'close')}
    >
      <div className="space-y-5">
        {!signedIn ? (
          <div className="rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <GlobeIcon size={24} />
            </div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t(lang, 'onlineSignInTitle')}
            </h3>
            <p className="mx-auto mt-1.5 max-w-sm text-xs text-[var(--text-muted)]">
              {t(lang, 'onlineSignInDesc')}
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] px-6 text-sm font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {authBusy ? t(lang, 'signingIn') : t(lang, 'signInGoogle')}
            </button>
          </div>
        ) : activeRoom && activeRoom.status === 'waiting' ? (
          <div className="rounded-[16px] border border-amber-400/50 bg-amber-100/70 dark:bg-amber-500/12 p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              {t(lang, 'onlineWaitingFriend')}
            </p>
            <div className="mt-3 font-mono text-4xl font-bold tracking-[0.22em] text-[var(--text-primary)]">
              {activeRoom.roomCode}
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {t(lang, 'onlineShareHint')}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onCopy(activeRoom.roomCode)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[var(--accent-primary)] px-4 text-xs font-bold text-[var(--accent-primary-ink)]"
              >
                <CopyIcon size={14} /> {t(lang, 'copyCode')}
              </button>
              <button
                type="button"
                onClick={() => onCopy(inviteLink(activeRoom.roomCode))}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold"
              >
                <LinkIcon size={14} /> {t(lang, 'copyInviteLink')}
              </button>
              <button
                type="button"
                onClick={() => onCancelWaitingRoom(activeRoom.roomCode)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-rose-500/45 px-4 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
              >
                {t(lang, 'cancelRoom')}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Create Room */}
            <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/80 p-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t(lang, 'createRoomTitle')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(lang, 'createRoomDesc')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHostSide(PLAYER_RED)}
                  className={`flex items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-xs font-semibold ${
                    hostSide === PLAYER_RED
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full piece-classic-red" aria-hidden="true" />
                  {t(lang, 'red')}
                </button>
                <button
                  type="button"
                  onClick={() => setHostSide(PLAYER_BLACK)}
                  className={`flex items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-xs font-semibold ${
                    hostSide === PLAYER_BLACK
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full piece-classic-black" aria-hidden="true" />
                  {t(lang, 'black')}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex flex-col gap-1 text-[var(--text-secondary)]">
                  <span>{t(lang, 'clockLabel')}</span>
                  <select
                    value={clockMinutes}
                    onChange={(e) => setClockMinutes(Number(e.target.value) as ClockOption)}
                    className="rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-[var(--text-primary)]"
                  >
                    <option value={0}>{t(lang, 'clockOff')}</option>
                    <option value={3}>{t(lang, 'clockMin', { n: 3 })}</option>
                    <option value={5}>{t(lang, 'clockMin', { n: 5 })}</option>
                    <option value={10}>{t(lang, 'clockMin', { n: 10 })}</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[var(--text-secondary)]">
                  <span>{t(lang, 'incrementLabel')}</span>
                  <select
                    value={incrementSeconds}
                    onChange={(e) => setIncrementSeconds(Number(e.target.value) as 0 | 2 | 5)}
                    className="rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-[var(--text-primary)]"
                  >
                    <option value={0}>{t(lang, 'incrementOpt', { n: 0 })}</option>
                    <option value={2}>{t(lang, 'incrementOpt', { n: 2 })}</option>
                    <option value={5}>{t(lang, 'incrementOpt', { n: 5 })}</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => onCreateRoom({ hostSide, clockMinutes, incrementSeconds })}
                className="mt-auto inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--accent-primary)] px-4 text-xs font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                {busy ? t(lang, 'creatingRoom') : t(lang, 'createRoomBtn')}
              </button>
            </div>

            {/* Join Room */}
            <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/80 p-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t(lang, 'joinRoomTitle')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(lang, 'joinRoomDesc')}
                </p>
              </div>

              <input
                type="text"
                inputMode="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                placeholder="ABC123"
                aria-label={t(lang, 'roomCodeLabel')}
                className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-3 text-center font-mono text-2xl font-bold tracking-[0.24em] text-[var(--text-primary)] placeholder:opacity-35"
              />

              {errorText && (
                <p className="text-center text-xs font-semibold text-rose-700 dark:text-rose-400">{errorText}</p>
              )}

              <button
                type="button"
                disabled={busy || joinCode.length !== 6}
                onClick={() => onJoinRoom(joinCode)}
                className="mt-auto inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 px-4 text-xs font-bold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <PlayIcon size={14} /> {t(lang, 'joinRoomBtn')}
              </button>
            </div>
          </div>
        )}

        {/* My Recent / Active Rooms */}
        {signedIn && myRooms.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t(lang, 'myRoomsTitle')}
            </h4>
            <div className="divide-y divide-[var(--border-subtle)] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/50">
              {myRooms.slice(0, 5).map((r) => {
                const isHost = r.hostUid === profile.uid;
                const oppName = isHost ? r.guestName || t(lang, 'waitingOpponent') : r.hostName;
                const oppAvatar = isHost ? r.guestAvatar || 'shield' : r.hostAvatar;
                const oppLevel = isHost ? r.guestLevel || 1 : r.hostLevel;
                return (
                  <div
                    key={r.roomCode}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AvatarBadge avatarId={oppAvatar} level={oppLevel} size={32} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[var(--accent-primary)]">
                            {r.roomCode}
                          </span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {oppName}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {t(lang, `roomStatus_${r.status}`)} · {r.moveCount} {t(lang, 'movesCount')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenRoom(r)}
                      className="shrink-0 rounded-[8px] border border-[var(--border-strong)] px-3 py-1.5 text-[11px] font-semibold hover:bg-[var(--bg-surface-elevated)]"
                    >
                      {t(lang, 'openRoom')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
