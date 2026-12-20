/**
 * Player Profile Modal: Identity editing, XP/Level progression bar, Rank Tiers,
 * Online & Overall stats, Unlockable Achievements, Match History, and Google Sign-In.
 */

import React, { useEffect, useState } from 'react';
import { t } from '../game/i18n';
import {
  ACHIEVEMENTS,
  AVATAR_IDS,
  AvatarId,
  PlayerProfileData,
  RANK_TIERS,
  getLevelProgress,
  sanitizeBio,
  sanitizeDisplayName,
} from '../game/progression';
import { Language } from '../game/types';
import { MatchHistoryItem } from '../lib/profileService';
import { DriveSavedFile } from '../lib/googleDriveService';
import { AvatarBadge } from './AvatarBadge';
import { Modal } from './Dialogs';
import {
  CheckIcon,
  CloudUploadIcon,
  ExternalLinkIcon,
  LogoutIcon,
  TrashIcon,
  TrophyIcon,
} from './Icons';

export type ProfileTabId = 'overview' | 'edit' | 'achievements' | 'history' | 'drive';

interface ProfileModalProps {
  open: boolean;
  lang: Language;
  signedIn: boolean;
  authBusy: boolean;
  userEmail?: string | null;
  profile: PlayerProfileData;
  matchHistory: MatchHistoryItem[];
  initialTab?: ProfileTabId;
  driveConnected: boolean;
  driveBusy: boolean;
  driveLoading: boolean;
  driveError: string | null;
  driveFiles: DriveSavedFile[];
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (patch: { displayName: string; avatarId: AvatarId; bio: string }) => Promise<void>;
  onConnectDrive: () => Promise<void>;
  onRefreshDriveFiles: () => Promise<void>;
  onSaveDriveShortcut: () => Promise<void>;
  onSaveDriveBackup: () => Promise<void>;
  onDeleteDriveFile: (file: DriveSavedFile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  lang,
  signedIn,
  authBusy,
  userEmail,
  profile,
  matchHistory,
  initialTab = 'overview',
  driveConnected,
  driveBusy,
  driveLoading,
  driveError,
  driveFiles,
  onClose,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onConnectDrive,
  onRefreshDriveFiles,
  onSaveDriveShortcut,
  onSaveDriveBackup,
  onDeleteDriveFile,
}) => {
  const [tab, setTab] = useState<ProfileTabId>(initialTab);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftAvatar, setDraftAvatar] = useState<AvatarId>(profile.avatarId);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDraftName(profile.displayName);
      setDraftBio(profile.bio);
      setDraftAvatar(profile.avatarId);
    }
  }, [open, initialTab, profile.displayName, profile.bio, profile.avatarId]);

  useEffect(() => {
    if (open && tab === 'drive' && driveConnected) {
      onRefreshDriveFiles().catch(() => undefined);
    }
  }, [open, tab, driveConnected, onRefreshDriveFiles]);

  const progress = getLevelProgress(profile.xp);
  const winRate =
    profile.gamesPlayed > 0 ? Math.round((profile.wins / profile.gamesPlayed) * 100) : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: sanitizeDisplayName(draftName),
        avatarId: draftAvatar,
        bio: sanitizeBio(draftBio),
      });
      setTab('overview');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      wide
      title={t(lang, 'profileTitle')}
      onClose={onClose}
      closeLabel={t(lang, 'close')}
    >
      <div className="space-y-5">
        {/* Hero Identity Banner */}
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <AvatarBadge avatarId={profile.avatarId} level={progress.level} size={64} showLevel />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="truncate text-xl font-bold text-[var(--text-primary)]">
                  {profile.displayName}
                </h3>
                <span
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: progress.rank.color }}
                >
                  {t(lang, `rank_${progress.rank.id}`)}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                <span>{t(lang, 'levelLabel')} {progress.level}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.elo} Elo</span>
                {signedIn && userEmail && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[200px]">{userEmail}</span>
                  </>
                )}
              </div>
              {profile.bio && (
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{profile.bio}</p>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {signedIn ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignOut}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[var(--border-strong)] px-4 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)] disabled:opacity-50"
              >
                <LogoutIcon size={15} /> {t(lang, 'signOut')}
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignIn}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[var(--accent-primary)] px-4 text-xs font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                {authBusy ? t(lang, 'signingIn') : t(lang, 'signInGoogle')}
              </button>
            )}
          </div>
        </div>

        {/* XP Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-[var(--text-secondary)]">
              {progress.isMaxLevel
                ? t(lang, 'maxLevelReached')
                : t(lang, 'xpProgressLabel', {
                    cur: progress.xpIntoLevel,
                    next: progress.xpNeededForNext,
                    nextLv: progress.level + 1,
                  })}
            </span>
            <span className="font-mono text-[var(--text-muted)]">
              {progress.totalXp.toLocaleString()} XP
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-sunken)]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progress.progressPct}%`,
                background: `linear-gradient(90deg, ${progress.rank.color}, #f5c25b)`,
              }}
            />
          </div>
          {!signedIn && (
            <p className="text-[11px] text-[var(--text-muted)]">
              {t(lang, 'guestProfileNotice')}
            </p>
          )}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] pb-2">
          {(['overview', 'edit', 'achievements', 'history', 'drive'] as const).map((key) => (
            <button
              key={key}
              type="button"
              data-testid={`profile-tab-${key}`}
              onClick={() => setTab(key)}
              className={`rounded-[8px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              {t(lang, `profileTab_${key}`)}
            </button>
          ))}
        </div>

        {/* Tab: Overview */}
        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center tabular-nums">
              <div className="rounded-[12px] bg-[var(--bg-surface-sunken)] p-3.5">
                <div className="text-2xl font-bold text-[var(--text-primary)]">{profile.gamesPlayed}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsGamesPlayed')}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-surface-sunken)] p-3.5">
                <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{winRate}%</div>
                <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'winRateLabel')}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-surface-sunken)] p-3.5">
                <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">{profile.longestStreak}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsBestStreak')}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-surface-sunken)] p-3.5">
                <div className="text-2xl font-bold text-sky-700 dark:text-sky-400">
                  {profile.onlineWins}/{profile.onlineLosses}/{profile.onlineDraws}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'onlineRecordLabel')}</div>
              </div>
            </div>

            {/* Rank Tier Ladder */}
            <div>
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t(lang, 'rankLadderTitle')}
              </h4>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RANK_TIERS.map((tier) => {
                  const active = progress.rank.id === tier.id;
                  const unlocked = progress.level >= tier.minLevel;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-[10px] border px-3 py-2 text-xs transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-elevated)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/70'
                      } ${unlocked ? '' : 'opacity-85'}`}
                    >
                      <div className="font-semibold" style={{ color: tier.color }}>
                        {t(lang, `rank_${tier.id}`)}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Lv. {tier.minLevel}–{tier.maxLevel}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Edit Profile */}
        {tab === 'edit' && (
          <form onSubmit={handleSave} className="space-y-4">
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <span>{t(lang, 'displayNameLabel')}</span>
              <input
                type="text"
                maxLength={32}
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <span>{t(lang, 'bioLabel')}</span>
              <input
                type="text"
                maxLength={120}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder={t(lang, 'bioPlaceholder')}
                className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </label>

            <div>
              <div className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                {t(lang, 'chooseAvatarLabel')}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {AVATAR_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraftAvatar(id)}
                    aria-label={id}
                    className={`rounded-full p-1 transition-transform hover:scale-105 ${
                      draftAvatar === id
                        ? 'ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <AvatarBadge avatarId={id} level={progress.level} size={46} />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTab('overview')}
                className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent-primary)] px-5 py-2 text-xs font-bold text-[var(--accent-primary-ink)] disabled:opacity-50"
              >
                <CheckIcon size={14} /> {saving ? t(lang, 'saving') : t(lang, 'saveProfile')}
              </button>
            </div>
          </form>
        )}

        {/* Tab: Achievements */}
        {tab === 'achievements' && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = ach.unlocked(profile);
              return (
                <div
                  key={ach.id}
                  className={`flex items-start gap-3 rounded-[12px] border p-3 ${
                    unlocked
                      ? 'border-amber-400/40 bg-amber-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/60 opacity-60'
                  }`}
                >
                  <div
                    className={`mt-0.5 rounded-[8px] p-2 ${
                      unlocked
                        ? 'bg-amber-200/70 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'
                        : 'bg-black/5 dark:bg-white/5 text-[var(--text-muted)]'
                    }`}
                  >
                    <TrophyIcon size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {t(lang, ach.labelKey)}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {t(lang, ach.descKey)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab: Match History */}
        {tab === 'history' && (
          <div className="space-y-2">
            {matchHistory.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                {t(lang, 'noMatchHistory')}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/50">
                {matchHistory.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs tabular-nums"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold uppercase ${
                            m.result === 'win'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : m.result === 'loss'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {t(lang, `matchRes_${m.result}`)}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          vs {m.opponentName}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {m.mode.toUpperCase()} · {m.movesCount} {t(lang, 'movesCount')}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="font-bold text-amber-700 dark:text-amber-300">+{m.xpEarned} XP</div>
                      {m.eloDelta !== 0 && (
                        <div className={m.eloDelta > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                          {m.eloDelta > 0 ? `+${m.eloDelta}` : m.eloDelta} Elo
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Google Drive */}
        {tab === 'drive' && (
          <div className="space-y-4">
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] p-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                  <CloudUploadIcon size={20} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {t(lang, 'driveConnectTitle')}
                  </h4>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t(lang, 'driveConnectDesc')}
                  </p>
                </div>
              </div>

              {driveError && (
                <div className="mt-3 rounded-[10px] border border-rose-400/50 bg-rose-100/80 px-3 py-2 text-xs font-medium text-rose-800 dark:bg-rose-500/15 dark:text-rose-200">
                  {driveError}
                </div>
              )}

              {!driveConnected ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="btn-connect-drive"
                    disabled={driveBusy || authBusy}
                    onClick={onConnectDrive}
                    className="inline-flex h-11 items-center gap-2.5 rounded-[10px] border border-[#747775]/40 bg-white px-4 text-sm font-semibold text-[#1f1f1f] shadow-sm transition-colors hover:bg-[#f8f9fa] disabled:opacity-50"
                  >
                    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                    <span>
                      {driveBusy || authBusy
                        ? t(lang, 'signingIn')
                        : signedIn
                        ? t(lang, 'driveReconnectBtn')
                        : t(lang, 'signInGoogle')}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    data-testid="btn-drive-save-shortcut"
                    disabled={driveBusy}
                    onClick={onSaveDriveShortcut}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[var(--accent-primary)] px-4 text-xs font-bold text-[var(--accent-primary-ink)] shadow-sm transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                  >
                    <CloudUploadIcon size={15} /> {t(lang, 'driveSaveShortcutBtn')}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-drive-save-backup"
                    disabled={driveBusy}
                    onClick={onSaveDriveBackup}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--text-primary)] shadow-sm transition-colors hover:bg-[var(--bg-surface-elevated)] disabled:opacity-50"
                  >
                    <CloudUploadIcon size={15} /> {t(lang, 'driveSaveBackupBtn')}
                  </button>
                </div>
              )}
            </div>

            {driveConnected && (
              <div className="space-y-2">
                <h5 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'driveSavedFilesTitle')}
                </h5>
                {driveLoading ? (
                  <p className="py-5 text-center text-xs text-[var(--text-muted)]">
                    {t(lang, 'driveLoading')}
                  </p>
                ) : driveFiles.length === 0 ? (
                  <p className="rounded-[12px] border border-dashed border-[var(--border-strong)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                    {t(lang, 'driveNoFiles')}
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)]/60">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-[var(--text-primary)]">
                            {file.name}
                          </div>
                          {file.modifiedTime && (
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {new Date(file.modifiedTime).toLocaleString()}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                            >
                              <ExternalLinkIcon size={12} /> {t(lang, 'driveOpenFile')}
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={driveBusy}
                            onClick={() => onDeleteDriveFile(file)}
                            aria-label={`${t(lang, 'driveDeleteFile')} ${file.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-rose-400/40 px-2.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-500/10 dark:text-rose-300 disabled:opacity-50"
                          >
                            <TrashIcon size={12} /> {t(lang, 'driveDeleteFile')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
