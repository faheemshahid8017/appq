/**
 * Accessible Dialogs & Debug Overlay.
 * Every modal closes cleanly on Esc, restores focus, and respects Urdu RTL layout.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { createInitialState } from '../game/engine';
import { t } from '../game/i18n';
import { GLOSSARY } from '../game/trainingData';
import { SelfTestSummary } from '../game/selfTests';
import {
  AnalysisItem,
  AnimSpeed,
  BoardTheme,
  ClockOption,
  ColorMode,
  Difficulty,
  GameConfig,
  GameMode,
  GameState,
  KEYBOARD_SHORTCUTS,
  Language,
  PLAYER_BLACK,
  PLAYER_RED,
  PieceStyle,
  RuleVariant,
  SessionStats,
  Settings,
  UiEventLogEntry,
} from '../game/types';
import { Board } from './Board';
import { CloseIcon, CopyIcon } from './Icons';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  closeLabel: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  onClose,
  children,
  wide = false,
  closeLabel,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[var(--radius-dialog)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-dialog)] focus:outline-none ${
          wide ? 'max-w-3xl' : 'max-w-md'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-[8px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

/* ---------- Confirm Dialog ---------- */
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmText, cancelText, danger, onConfirm, onCancel }) => (
  <Modal open={open} title={title} onClose={onCancel} closeLabel={cancelText}>
    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{message}</p>
    <div className="mt-5 flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-surface-elevated)]"
      >
        {cancelText}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className={`rounded-[10px] px-4 py-2 text-sm font-semibold text-white ${
          danger
            ? 'bg-[var(--accent-danger)] hover:brightness-110'
            : 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]'
        }`}
      >
        {confirmText}
      </button>
    </div>
  </Modal>
);

/* ---------- New Game Dialog ---------- */
export const NewGameDialog: React.FC<{
  open: boolean;
  lang: Language;
  initialConfig: GameConfig;
  onClose: () => void;
  onStart: (cfg: GameConfig) => void;
}> = ({ open, lang, initialConfig, onClose, onStart }) => {
  const [cfg, setCfg] = useState<GameConfig>(initialConfig);

  useEffect(() => {
    if (open) setCfg(initialConfig);
  }, [open, initialConfig]);

  return (
    <Modal open={open} title={t(lang, 'newGame')} onClose={onClose} closeLabel={t(lang, 'close')}>
      <div className="flex flex-col gap-4 text-sm">
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-[var(--text-secondary)]">{t(lang, 'modeLabel')}</span>
          <select
            value={cfg.mode}
            onChange={(e) => setCfg({ ...cfg, mode: e.target.value as GameMode })}
            className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2 text-[var(--text-primary)]"
          >
            <option value="ai">{t(lang, 'modeAi')}</option>
            <option value="local">{t(lang, 'modeLocal')}</option>
            <option value="watch">{t(lang, 'modeWatch')}</option>
            <option value="training">{t(lang, 'modeTraining')}</option>
          </select>
        </label>

        {cfg.mode === 'ai' && (
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">{t(lang, 'yourSide')}</span>
            <div className="grid grid-cols-2 gap-2">
              {([PLAYER_RED, PLAYER_BLACK] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setCfg({ ...cfg, humanSide: side })}
                  className={`rounded-[10px] border px-3 py-2 font-semibold ${
                    cfg.humanSide === side
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface-sunken)]'
                  }`}
                >
                  {t(lang, side === PLAYER_RED ? 'red' : 'black')}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="font-semibold text-[var(--text-secondary)]">
            {t(lang, 'difficultyLabel')}
          </span>
          <select
            disabled={cfg.mode === 'local'}
            value={cfg.difficulty}
            onChange={(e) => setCfg({ ...cfg, difficulty: e.target.value as Difficulty })}
            className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2 text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <option value="easy">{t(lang, 'diffEasy')}</option>
            <option value="medium">{t(lang, 'diffMedium')}</option>
            <option value="hard">{t(lang, 'diffHard')}</option>
            <option value="master">{t(lang, 'diffMaster')}</option>
            <option value="custom">{t(lang, 'diffCustom')}</option>
          </select>
        </label>

        {cfg.mode === 'watch' && (
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t(lang, 'watchBlackDiff')}
            </span>
            <select
              value={cfg.watchBlackDifficulty}
              onChange={(e) =>
                setCfg({ ...cfg, watchBlackDifficulty: e.target.value as Difficulty })
              }
              className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
            >
              <option value="easy">{t(lang, 'diffEasy')}</option>
              <option value="medium">{t(lang, 'diffMedium')}</option>
              <option value="hard">{t(lang, 'diffHard')}</option>
              <option value="master">{t(lang, 'diffMaster')}</option>
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t(lang, 'clockLabel')}
            </span>
            <select
              value={cfg.clockMinutes}
              onChange={(e) =>
                setCfg({ ...cfg, clockMinutes: Number(e.target.value) as ClockOption })
              }
              className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
            >
              <option value={0}>{t(lang, 'clockOff')}</option>
              <option value={3}>{t(lang, 'clockMin', { n: 3 })}</option>
              <option value={5}>{t(lang, 'clockMin', { n: 5 })}</option>
              <option value={10}>{t(lang, 'clockMin', { n: 10 })}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t(lang, 'incrementLabel')}
            </span>
            <select
              disabled={cfg.clockMinutes === 0}
              value={cfg.incrementSeconds}
              onChange={(e) => setCfg({ ...cfg, incrementSeconds: Number(e.target.value) })}
              className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2 disabled:opacity-45"
            >
              <option value={0}>{t(lang, 'clockOff')}</option>
              <option value={2}>{t(lang, 'incrementOpt', { n: 2 })}</option>
              <option value={5}>{t(lang, 'incrementOpt', { n: 5 })}</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t(lang, 'handicapLabel')}
            </span>
            <select
              value={cfg.handicap}
              onChange={(e) =>
                setCfg({ ...cfg, handicap: e.target.value as GameConfig['handicap'] })
              }
              className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
            >
              <option value="none">{t(lang, 'handicapNone')}</option>
              <option value="red">{t(lang, 'handicapRed')}</option>
              <option value="black">{t(lang, 'handicapBlack')}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t(lang, 'variantLabel')}
            </span>
            <select
              value={cfg.variant}
              onChange={(e) => setCfg({ ...cfg, variant: e.target.value as RuleVariant })}
              className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
            >
              <option value="american">{t(lang, 'variantAmerican')}</option>
              <option value="casual">{t(lang, 'variantCasual')}</option>
            </select>
          </label>
        </div>

        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 font-semibold"
          >
            {t(lang, 'cancel')}
          </button>
          <button
            type="button"
            onClick={() => onStart(cfg)}
            className="rounded-[10px] bg-[var(--accent-primary)] px-5 py-2 font-semibold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
          >
            {t(lang, 'play')}
          </button>
        </div>
      </div>
    </Modal>
  );
};

/* ---------- Settings Dialog (5 Tabs + Live Appearance Preview) ---------- */
const ToggleRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <label className="flex cursor-pointer items-start justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] px-3.5 py-2.5">
    <span>
      <span className="block text-sm font-medium text-[var(--text-primary)]">{label}</span>
      {desc && <span className="block text-xs text-[var(--text-muted)]">{desc}</span>}
    </span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-1 h-4 w-4 accent-[var(--accent-primary)]"
    />
  </label>
);

export const SettingsDialog: React.FC<{
  open: boolean;
  settings: Settings;
  onClose: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onRequestReset: () => void;
}> = ({ open, settings, onClose, onChange, onRequestReset }) => {
  const lang = settings.language;
  const [tab, setTab] = useState<'gameplay' | 'appearance' | 'sound' | 'a11y' | 'lang'>('gameplay');
  const previewState = useMemo(() => createInitialState(), []);

  return (
    <Modal open={open} title={t(lang, 'settings')} onClose={onClose} closeLabel={t(lang, 'close')} wide>
      <div className="mb-4 flex flex-wrap gap-1 rounded-[10px] bg-[var(--bg-surface-sunken)] p-1">
        {(
          [
            ['gameplay', 'settingsTabGameplay'],
            ['appearance', 'settingsTabAppearance'],
            ['sound', 'settingsTabSound'],
            ['a11y', 'settingsTabAccessibility'],
            ['lang', 'settingsTabLanguage'],
          ] as const
        ).map(([id, key]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-[8px] px-3 py-1.5 text-xs font-semibold ${
              tab === id
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t(lang, key)}
          </button>
        ))}
      </div>

      {tab === 'gameplay' && (
        <div className="flex flex-col gap-2.5">
          <ToggleRow label={t(lang, 'settingShowLegal')} desc={t(lang, 'settingShowLegalDesc')} checked={settings.showLegalMoves} onChange={(v) => onChange({ showLegalMoves: v })} />
          <ToggleRow label={t(lang, 'settingAutoFlip')} desc={t(lang, 'settingAutoFlipDesc')} checked={settings.autoFlip} onChange={(v) => onChange({ autoFlip: v })} />
          <ToggleRow label={t(lang, 'settingAutoPlayForced')} desc={t(lang, 'settingAutoPlayForcedDesc')} checked={settings.autoPlayForced} onChange={(v) => onChange({ autoPlayForced: v })} />
          <ToggleRow label={t(lang, 'settingCoachMode')} desc={t(lang, 'settingCoachModeDesc')} checked={settings.coachMode} onChange={(v) => onChange({ coachMode: v })} />
          <ToggleRow label={t(lang, 'settingHighlightThreats')} desc={t(lang, 'settingHighlightThreatsDesc')} checked={settings.highlightThreats} onChange={(v) => onChange({ highlightThreats: v })} />
          <ToggleRow label={t(lang, 'settingHintLimit')} desc={t(lang, 'settingHintLimitDesc')} checked={settings.hintLimit > 0} onChange={(v) => onChange({ hintLimit: v ? 3 : 0 })} />
          <ToggleRow label={t(lang, 'settingCasualNonCapture')} desc={t(lang, 'settingCasualNonCaptureDesc')} checked={settings.casualAllowNonCapture} onChange={(v) => onChange({ casualAllowNonCapture: v })} />
          <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] p-3">
            <div className="flex justify-between text-sm font-medium">
              <span>{t(lang, 'settingCustomDepth')}</span>
              <span className="tabular-nums">{settings.customDepth}</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={settings.customDepth}
              onChange={(e) => onChange({ customDepth: Number(e.target.value) })}
              className="mt-2 w-full accent-[var(--accent-primary)]"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              {t(lang, 'settingRedName')}
              <input
                type="text"
                maxLength={24}
                autoComplete="off"
                value={settings.redName}
                onChange={(e) => onChange({ redName: e.target.value })}
                placeholder={t(lang, 'playerRed')}
                className="mt-1 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              {t(lang, 'settingBlackName')}
              <input
                type="text"
                maxLength={24}
                autoComplete="off"
                value={settings.blackName}
                onChange={(e) => onChange({ blackName: e.target.value })}
                placeholder={t(lang, 'playerBlack')}
                className="mt-1 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          </div>
        </div>
      )}

      {tab === 'appearance' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_220px]">
          <div className="flex flex-col gap-2.5">
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t(lang, 'settingColorMode')}
              <select
                value={settings.colorMode}
                onChange={(e) => onChange({ colorMode: e.target.value as ColorMode })}
                className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
              >
                <option value="dark">{t(lang, 'colorDark')}</option>
                <option value="light">{t(lang, 'colorLight')}</option>
                <option value="system">{t(lang, 'colorSystem')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t(lang, 'settingTheme')}
              <select
                value={settings.boardTheme}
                onChange={(e) => onChange({ boardTheme: e.target.value as BoardTheme })}
                className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
              >
                <option value="wood">{t(lang, 'themeWood')}</option>
                <option value="midnight">{t(lang, 'themeMidnight')}</option>
                <option value="emerald">{t(lang, 'themeEmerald')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t(lang, 'settingPieceStyle')}
              <select
                value={settings.pieceStyle}
                onChange={(e) => onChange({ pieceStyle: e.target.value as PieceStyle })}
                className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
              >
                <option value="classic">{t(lang, 'pieceClassic')}</option>
                <option value="flat">{t(lang, 'pieceFlat')}</option>
                <option value="ring">{t(lang, 'pieceRing')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t(lang, 'settingAnimSpeed')}
              <select
                value={settings.animSpeed}
                onChange={(e) => onChange({ animSpeed: e.target.value as AnimSpeed })}
                className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-3 py-2"
              >
                <option value="slow">{t(lang, 'speedSlow')}</option>
                <option value="normal">{t(lang, 'speedNormal')}</option>
                <option value="fast">{t(lang, 'speedFast')}</option>
                <option value="off">{t(lang, 'speedOff')}</option>
              </select>
            </label>
            <ToggleRow label={t(lang, 'settingEvalBar')} checked={settings.showEvalBar} onChange={(v) => onChange({ showEvalBar: v })} />
            <ToggleRow label={t(lang, 'settingCoordinates')} checked={settings.showCoordinates} onChange={(v) => onChange({ showCoordinates: v })} />
            <ToggleRow label={t(lang, 'settingSquareNumbers')} checked={settings.showSquareNumbers} onChange={(v) => onChange({ showSquareNumbers: v })} />
            <ToggleRow label={t(lang, 'settingLargePieces')} checked={settings.largePieces} onChange={(v) => onChange({ largePieces: v })} />
            <ToggleRow label={t(lang, 'settingDimAi')} checked={settings.dimOnAiThink} onChange={(v) => onChange({ dimOnAiThink: v })} />
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {t(lang, 'appearancePreview')}
            </span>
            <div className="w-full max-w-[210px]">
              <Board
                state={previewState}
                settings={settings}
                flipped={false}
                selectedSq={null}
                partialPath={[]}
                legalMovesForSelected={[]}
                capturingSquares={[]}
                threatenedSquares={[]}
                lastMove={null}
                hintMove={null}
                cursorSq={null}
                boardFocused={false}
                dimmed={false}
                shake={false}
                gameOver={false}
                winner={null}
                showConfetti={false}
                activeAnim={null}
                readOnly
                compact
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'sound' && (
        <div className="flex flex-col gap-3">
          <ToggleRow
            label={t(lang, 'settingSound')}
            desc={t(lang, 'settingSoundDesc')}
            checked={settings.soundEnabled}
            onChange={(v) => onChange({ soundEnabled: v })}
          />
          <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] p-3.5">
            <div className="flex justify-between text-sm font-medium">
              <span>{t(lang, 'settingVolume')}</span>
              <span className="tabular-nums">{settings.volume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              disabled={!settings.soundEnabled || !soundEngine.isAvailable()}
              value={settings.volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({ volume: v });
                soundEngine.setVolume(v);
              }}
              className="mt-2 w-full accent-[var(--accent-primary)] disabled:opacity-40"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playTest();
            }}
            className="self-start rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
          >
            {t(lang, 'testSound')}
          </button>
        </div>
      )}

      {tab === 'a11y' && (
        <div className="flex flex-col gap-2.5">
          <ToggleRow label={t(lang, 'settingHighContrast')} desc={t(lang, 'settingHighContrastDesc')} checked={settings.highContrast} onChange={(v) => onChange({ highContrast: v })} />
          <ToggleRow label={t(lang, 'settingHighContrastRings')} desc={t(lang, 'settingHighContrastRingsDesc')} checked={settings.highContrastRings} onChange={(v) => onChange({ highContrastRings: v })} />
          <ToggleRow label={t(lang, 'settingConfirmEveryMove')} desc={t(lang, 'settingConfirmEveryMoveDesc')} checked={settings.confirmEveryMove} onChange={(v) => onChange({ confirmEveryMove: v })} />
          <ToggleRow label={t(lang, 'settingStickySelection')} desc={t(lang, 'settingStickySelectionDesc')} checked={settings.stickySelection} onChange={(v) => onChange({ stickySelection: v })} />
          <ToggleRow label={t(lang, 'settingReduceEffects')} desc={t(lang, 'settingReduceEffectsDesc')} checked={settings.reduceEffects} onChange={(v) => onChange({ reduceEffects: v })} />
          <ToggleRow label={t(lang, 'settingLowPower')} desc={t(lang, 'settingLowPowerDesc')} checked={settings.lowPowerMode} onChange={(v) => onChange({ lowPowerMode: v })} />
          <ToggleRow label={t(lang, 'settingFocusMode')} desc={t(lang, 'settingFocusModeDesc')} checked={settings.focusMode} onChange={(v) => onChange({ focusMode: v })} />
          <ToggleRow label={t(lang, 'settingOneHanded')} desc={t(lang, 'settingOneHandedDesc')} checked={settings.oneHandedLayout} onChange={(v) => onChange({ oneHandedLayout: v })} />
          <ToggleRow label={t(lang, 'settingShowBtnLabels')} desc={t(lang, 'settingShowBtnLabelsDesc')} checked={settings.showButtonLabels} onChange={(v) => onChange({ showButtonLabels: v })} />
          <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] p-3">
            <div className="flex justify-between text-sm font-medium">
              <span>{t(lang, 'settingBoardScale')}</span>
              <span className="tabular-nums">{settings.boardScale}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={100}
              value={settings.boardScale}
              onChange={(e) => onChange({ boardScale: Number(e.target.value) })}
              className="mt-2 w-full accent-[var(--accent-primary)]"
            />
          </div>
        </div>
      )}

      {tab === 'lang' && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-[var(--text-secondary)]">{t(lang, 'settingLanguageDesc')}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                ['en', 'English'],
                ['ur', 'اردو'],
                ['hi', 'हिन्दी'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => onChange({ language: code })}
                className={`rounded-[12px] border px-4 py-3 text-base font-semibold transition-colors ${
                  settings.language === code
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-between border-t border-[var(--border-subtle)] pt-3">
        <button
          type="button"
          onClick={onRequestReset}
          className="rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--accent-danger)] hover:bg-[var(--bg-surface-elevated)]"
        >
          {t(lang, 'resetDefaults')}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-[10px] bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
        >
          {t(lang, 'close')}
        </button>
      </div>
    </Modal>
  );
};

/* ---------- Stats Dialog (with Inline SVG Bar Chart) ---------- */
export const StatsDialog: React.FC<{
  open: boolean;
  lang: Language;
  stats: SessionStats;
  onClose: () => void;
  onRequestReset: () => void;
}> = ({ open, lang, stats, onClose, onRequestReset }) => {
  const levels: Difficulty[] = ['easy', 'medium', 'hard', 'master'];
  const maxVal = Math.max(
    1,
    ...levels.map((l) => stats.byDifficulty[l].wins + stats.byDifficulty[l].losses + stats.byDifficulty[l].draws)
  );
  return (
    <Modal open={open} title={t(lang, 'stats')} onClose={onClose} closeLabel={t(lang, 'close')}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[10px] bg-[var(--bg-surface-sunken)] p-3 text-center">
          <div className="text-xl font-bold tabular-nums">{stats.elo}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsRating')}</div>
        </div>
        <div className="rounded-[10px] bg-[var(--bg-surface-sunken)] p-3 text-center">
          <div className="text-xl font-bold tabular-nums">{stats.gamesPlayed}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsGamesPlayed')}</div>
        </div>
        <div className="rounded-[10px] bg-[var(--bg-surface-sunken)] p-3 text-center">
          <div className="text-xl font-bold tabular-nums">{stats.currentStreak}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsStreak')}</div>
        </div>
        <div className="rounded-[10px] bg-[var(--bg-surface-sunken)] p-3 text-center">
          <div className="text-xl font-bold tabular-nums">{stats.longestStreak}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsBestStreak')}</div>
        </div>
      </div>

      {/* Inline SVG Bar Chart by difficulty */}
      <div className="mt-4 rounded-[12px] bg-[var(--bg-surface-sunken)] p-3">
        <svg viewBox="0 0 320 120" className="w-full" role="img" aria-label={t(lang, 'stats')}>
          {levels.map((lvl, idx) => {
            const e = stats.byDifficulty[lvl];
            const x = 22 + idx * 74;
            const wh = Math.round((e.wins / maxVal) * 70);
            const dh = Math.round((e.draws / maxVal) * 70);
            const lh = Math.round((e.losses / maxVal) * 70);
            return (
              <g key={lvl}>
                <rect x={x} y={90 - wh} width={14} height={Math.max(2, wh)} fill="#2fa366" rx={2} />
                <rect x={x + 17} y={90 - dh} width={14} height={Math.max(2, dh)} fill="#d99b26" rx={2} />
                <rect x={x + 34} y={90 - lh} width={14} height={Math.max(2, lh)} fill="#d94646" rx={2} />
                <text x={x + 24} y={108} textAnchor="middle" fill="currentColor" fontSize="10" opacity="0.75">
                  {lvl}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="mt-1 flex justify-center gap-4 text-[11px] text-[var(--text-secondary)]">
          <span>■ {t(lang, 'statsWins')}</span>
          <span className="text-amber-700 dark:text-amber-400">■ {t(lang, 'statsDraws')}</span>
          <span className="text-rose-700 dark:text-rose-400">■ {t(lang, 'statsLosses')}</span>
        </div>
      </div>

      <div className="mt-4 flex justify-between">
        <button
          type="button"
          onClick={onRequestReset}
          className="rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--accent-danger)]"
        >
          {t(lang, 'statsReset')}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
        >
          {t(lang, 'close')}
        </button>
      </div>
    </Modal>
  );
};

/* ---------- Analysis Dialog ---------- */
export const AnalysisDialog: React.FC<{
  open: boolean;
  lang: Language;
  progress: number;
  running: boolean;
  items: AnalysisItem[];
  onClose: () => void;
}> = ({ open, lang, progress, running, items, onClose }) => (
  <Modal open={open} title={t(lang, 'analysisTitle')} onClose={onClose} closeLabel={t(lang, 'close')}>
    {running ? (
      <div className="py-4">
        <div className="mb-2 text-sm">{t(lang, 'analysisProgress', { n: progress })}</div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-sunken)]">
          <div className="h-full bg-[var(--accent-primary)] transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
    ) : items.length === 0 ? (
      <p className="py-4 text-sm text-[var(--text-secondary)]">{t(lang, 'analysisEmpty')}</p>
    ) : (
      <div className="flex flex-col gap-2">
        {items.map((it) => (
          <div
            key={it.moveIndex}
            className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] px-3 py-2.5 text-sm"
          >
            <div>
              <span className="font-semibold tabular-nums">#{it.moveIndex + 1} {it.played}</span>
              <span className="block text-xs text-[var(--text-muted)]">
                {t(lang, 'analysisBestWas', { best: it.best, loss: it.loss })}
              </span>
            </div>
            <span
              className={`rounded-[6px] px-2 py-0.5 text-xs font-semibold ${
                it.label === 'blunder'
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                  : it.label === 'mistake'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300'
              }`}
            >
              {t(
                lang,
                it.label === 'blunder'
                  ? 'analysisBlunder'
                  : it.label === 'mistake'
                  ? 'analysisMistake'
                  : 'analysisInaccuracy'
              )}
            </span>
          </div>
        ))}
      </div>
    )}
  </Modal>
);

/* ---------- Export / Import Dialog ---------- */
export const ExportImportDialog: React.FC<{
  open: boolean;
  mode: 'export' | 'import';
  lang: Language;
  exportText: string;
  onClose: () => void;
  onImport: (text: string) => void;
  onCopy: (text: string) => void;
}> = ({ open, mode, lang, exportText, onClose, onImport, onCopy }) => {
  const [input, setInput] = useState('');
  useEffect(() => {
    if (open) setInput('');
  }, [open]);

  return (
    <Modal
      open={open}
      title={t(lang, mode === 'export' ? 'exportTitle' : 'importTitle')}
      onClose={onClose}
      closeLabel={t(lang, 'close')}
    >
      <textarea
        rows={6}
        readOnly={mode === 'export'}
        value={mode === 'export' ? exportText : input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={mode === 'import' ? t(lang, 'importPlaceholder') : undefined}
        className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] p-3 font-mono text-xs text-[var(--text-primary)]"
      />
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
        >
          {t(lang, 'close')}
        </button>
        {mode === 'export' ? (
          <button
            type="button"
            onClick={() => onCopy(exportText)}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
          >
            <CopyIcon size={14} /> {t(lang, 'copyResult')}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onImport(input)}
            className="rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
          >
            {t(lang, 'importAction')}
          </button>
        )}
      </div>
    </Modal>
  );
};

/* ---------- Help / About / Report Dialog ---------- */
export const HelpDialog: React.FC<{
  open: boolean;
  lang: Language;
  onClose: () => void;
  onReplayTutorial: () => void;
  onOpenReport: () => void;
}> = ({ open, lang, onClose, onReplayTutorial, onOpenReport }) => (
  <Modal open={open} title={t(lang, 'help')} onClose={onClose} closeLabel={t(lang, 'close')} wide>
    <div className="flex flex-col gap-5 text-sm">
      <div>
        <h3 className="text-base font-semibold text-[var(--accent-primary)]">{t(lang, 'helpRulesTitle')}</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[var(--text-secondary)]">
          <li>{t(lang, 'helpRule1')}</li>
          <li>{t(lang, 'helpRule2')}</li>
          <li>{t(lang, 'helpRule3')}</li>
          <li>{t(lang, 'helpRule4')}</li>
          <li>{t(lang, 'helpRule5')}</li>
          <li>{t(lang, 'helpRule6')}</li>
        </ul>
      </div>
      <div>
        <h3 className="text-base font-semibold text-[var(--accent-primary)]">{t(lang, 'helpShortcutsTitle')}</h3>
        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {KEYBOARD_SHORTCUTS.map((sc) => (
            <div
              key={sc.key}
              className="flex items-center justify-between rounded-[8px] bg-[var(--bg-surface-sunken)] px-3 py-1.5 text-xs"
            >
              <span className="text-[var(--text-secondary)]">{t(lang, sc.descKey)}</span>
              <kbd className="rounded bg-[var(--bg-surface-elevated)] px-2 py-0.5 font-mono font-semibold text-[var(--text-primary)]">
                {sc.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-[10px] bg-[var(--bg-surface-sunken)] p-3 text-xs text-[var(--text-secondary)]">
        <strong className="block text-sm text-[var(--text-primary)]">{t(lang, 'aboutChangelog')}</strong>
        <p className="mt-1">{t(lang, 'aboutChangelogText')}</p>
        <strong className="mt-2 block text-[var(--text-primary)]">{t(lang, 'aboutCredits')}</strong>
        <p className="mt-0.5">{t(lang, 'aboutCreditsText')}</p>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onReplayTutorial();
            }}
            className="rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold"
          >
            {t(lang, 'tutorialReplay')}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReport();
            }}
            className="rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold"
          >
            {t(lang, 'reportProblem')}
          </button>
        </div>
        <div className="text-xs text-[var(--text-muted)]">
          {GLOSSARY.length} glossary terms · v2.0
        </div>
      </div>
    </div>
  </Modal>
);

/* ---------- Report a Problem Dialog ---------- */
export const ReportDialog: React.FC<{
  open: boolean;
  lang: Language;
  diagnosticsText: string;
  onClose: () => void;
  onCopy: (text: string) => void;
}> = ({ open, lang, diagnosticsText, onClose, onCopy }) => (
  <Modal open={open} title={t(lang, 'reportTitle')} onClose={onClose} closeLabel={t(lang, 'close')}>
    <p className="mb-3 text-xs text-[var(--text-secondary)]">{t(lang, 'reportDesc')}</p>
    <textarea
      readOnly
      rows={8}
      value={diagnosticsText}
      className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] p-3 font-mono text-[11px]"
    />
    <div className="mt-3 flex justify-end gap-2">
      <button type="button" onClick={onClose} className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold">
        {t(lang, 'close')}
      </button>
      <button
        type="button"
        onClick={() => onCopy(diagnosticsText)}
        className="rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
      >
        {t(lang, 'copyDiagnostics')}
      </button>
    </div>
  </Modal>
);

/* ---------- Debug Overlay (Ctrl+Shift+D) ---------- */
export const DebugOverlay: React.FC<{
  open: boolean;
  lang: Language;
  gameState: GameState;
  mode: GameMode;
  legalMoves: string[];
  aiLog: string[];
  eventLog: UiEventLogEntry[];
  testSummary: SelfTestSummary | null;
  onRunTests: () => void;
  onClose: () => void;
}> = ({
  open,
  lang,
  gameState,
  mode,
  legalMoves,
  aiLog,
  eventLog,
  testSummary,
  onRunTests,
  onClose,
}) => {
  if (!open) return null;
  return (
    <aside
      aria-label={t(lang, 'debugTitle')}
      className="fixed bottom-3 right-3 z-50 flex max-h-[82vh] w-[min(94vw,440px)] flex-col overflow-hidden rounded-[14px] border border-amber-400/50 bg-[#120e0b]/95 text-xs text-amber-50 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-amber-400/25 px-3 py-2">
        <strong className="text-amber-300">{t(lang, 'debugTitle')}</strong>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRunTests}
            className="rounded bg-amber-400 px-2.5 py-1 font-semibold text-black hover:bg-amber-300"
          >
            {t(lang, 'runSelfTests')}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="rounded p-1 hover:bg-white/10"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      </div>

      <div className="space-y-3 overflow-y-auto p-3 font-mono text-[11px]">
        <div>
          <div className="text-amber-300">STATE</div>
          <div>mode={mode} · turn={gameState.currentPlayer === 1 ? 'RED' : 'BLACK'} · status={gameState.status} · noProg={gameState.noProgressCount}/40 · mustCap={String(gameState.mandatoryCapture)}</div>
          <div>hash=0x{gameState.hash.toString(16)} · moves={gameState.moveHistory.length}</div>
        </div>
        <div>
          <div className="text-amber-300">LEGAL MOVES ({legalMoves.length})</div>
          <div className="break-words text-neutral-300">{legalMoves.join(', ') || 'none'}</div>
        </div>
        {testSummary && (
          <div>
            <div className={testSummary.failed === 0 ? 'text-emerald-400' : 'text-rose-400'}>
              SELF-TESTS: {t(lang, 'selfTestSummary', { pass: testSummary.passed, total: testSummary.total, fail: testSummary.failed })} ({testSummary.elapsedMs}ms)
            </div>
            <div className="mt-1 max-h-36 overflow-y-auto rounded bg-black/40 p-2">
              {testSummary.results.map((r, i) => (
                <div key={i} className={r.pass ? 'text-emerald-300' : 'text-rose-300'}>
                  {r.pass ? 'PASS' : 'FAIL'} [{r.group}] {r.name} {r.error ? `- ${r.error}` : ''}
                </div>
              ))}
            </div>
          </div>
        )}
        <div>
          <div className="text-amber-300">AI LOG ({aiLog.length})</div>
          <div className="max-h-24 overflow-y-auto text-neutral-300">
            {aiLog.length === 0 ? 'No AI moves yet.' : aiLog.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </div>
        <div>
          <div className="text-amber-300">UI EVENTS (last {eventLog.length})</div>
          <div className="max-h-28 overflow-y-auto text-neutral-400">
            {eventLog.map((ev) => (
              <div key={ev.id}>
                [{ev.time}] {ev.action} {ev.detail || ''}
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
