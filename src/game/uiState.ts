/**
 * Pure badge visibility logic (single source of truth for UI badges).
 * Guarantees "Computer thinking..." and "Capture required!" never appear spuriously.
 */

import { countPositionOccurrences } from './engine';
import { GameMode, GameState, STATUS_PLAYING, UiBadgeState } from './types';

export interface BadgeInputs {
  state: GameState;
  mode: GameMode;
  aiThinking: boolean;
  clockEnabled: boolean;
  activeClockMs: number;
  drawOffered: boolean;
  previewMoveIndex: number | null;
}

export function computeBadges(input: BadgeInputs): UiBadgeState {
  const { state, mode, aiThinking, clockEnabled, activeClockMs, drawOffered, previewMoveIndex } = input;
  const isPlaying = state.status === STATUS_PLAYING;
  const isPreviewing = previewMoveIndex !== null;

  // Rule 91/95: "Computer thinking..." can NEVER appear in 2 Players or Training mode or when not actually calculating.
  const showThinking = isPlaying && !isPreviewing && (mode === 'ai' || mode === 'watch') && aiThinking;

  // Rule 92/93: "Capture required!" only when a legal mandatory capture exists right now.
  const showCapture = isPlaying && !isPreviewing && !showThinking && state.mandatoryCapture;

  const lowTime = isPlaying && !isPreviewing && clockEnabled && activeClockMs > 0 && activeClockMs < 30_000;
  const canClaimRepetition = isPlaying && countPositionOccurrences(state) >= 2;

  return {
    aiThinking: showThinking,
    mustCapture: showCapture,
    noProgress: state.noProgressCount,
    noProgressLimit: 40,
    lowTime,
    drawOffered: isPlaying && drawOffered,
    previewMoveIndex,
    trainingMode: mode === 'training',
    canClaimRepetition,
  };
}

/**
 * Compute new Elo rating (K=24) for session statistics.
 */
export function calculateElo(
  currentRating: number,
  opponentRating: number,
  score: 1 | 0.5 | 0,
  k = 24
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - currentRating) / 400));
  return Math.round(currentRating + k * (score - expected));
}
