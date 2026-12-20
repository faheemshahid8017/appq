/**
 * Dedicated module Web Worker entry point for Classic Checkers AI search.
 */

import { findBestMove } from './ai';
import { computeHash, finalizeStatus } from './engine';
import { GameState, STATUS_PLAYING } from './types';

self.onmessage = (event: MessageEvent) => {
  const data = event.data;
  if (!data || typeof data.id !== 'number') return;

  try {
    const board = new Uint8Array(data.board);
    const currentPlayer = data.currentPlayer;
    const rules = data.options.rules;
    const rawState: GameState = {
      board,
      currentPlayer,
      moveHistory: (data.moveNotations || []).map((n: string) => ({
        move: { from: 0, to: 0, path: [], captures: [], promotes: false, notation: n },
        player: currentPlayer,
        timestamp: 0,
      })),
      noProgressCount: data.noProgressCount || 0,
      positionHistory: Array.isArray(data.positionHistory) ? data.positionHistory : [],
      status: STATUS_PLAYING,
      winner: null,
      reason: null,
      hash: computeHash(board, currentPlayer),
      mandatoryCapture: false,
    };

    const state = finalizeStatus(rawState, rules);
    const result = findBestMove(state, {
      difficulty: data.options.difficulty,
      customDepth: data.options.customDepth,
      timeBudgetMs: data.options.timeBudgetMs,
      rules,
      lowPowerMode: data.options.lowPowerMode,
      useBook: data.options.useBook,
    });

    self.postMessage({ id: data.id, result });
  } catch (err) {
    self.postMessage({
      id: data.id,
      error: err instanceof Error ? err.message : 'Worker search error',
    });
  }
};
