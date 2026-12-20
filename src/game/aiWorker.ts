/**
 * Non-blocking AI Runner.
 * Runs AI search inside a dedicated module Web Worker when available,
 * and falls back gracefully to time-sliced main-thread execution on any failure.
 * Strict request-ID cancellation guarantees stale moves are never applied.
 */

import { findBestMove, SearchOptions } from './ai';
import { deserializeState, fromDiagram } from './engine';
import { AiSearchResult, Difficulty, EngineRulesConfig, GameState, Player } from './types';

export interface AiRequestOptions {
  difficulty: Difficulty;
  customDepth?: number;
  timeBudgetMs?: number;
  rules: EngineRulesConfig;
  lowPowerMode?: boolean;
  useBook?: boolean;
}

class AiRunner {
  private activeRequestId = 0;
  private worker: Worker | null = null;
  private workerFailed = false;
  private pendingTimer: number | null = null;
  private pendingCallbacks = new Map<
    number,
    { resolve: (res: AiSearchResult | null) => void; reject: (err: Error) => void }
  >();

  private ensureWorker(): Worker | null {
    if (this.workerFailed || typeof Worker === 'undefined') return null;
    if (this.worker) return this.worker;
    try {
      // Vite supports bundling TypeScript module workers directly with zero CDN/external deps.
      const w = new Worker(new URL('./aiWorkerEntry.ts', import.meta.url), { type: 'module' });
      w.onmessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data || typeof data.id !== 'number') return;
        const cb = this.pendingCallbacks.get(data.id);
        if (!cb) return;
        this.pendingCallbacks.delete(data.id);
        if (data.id !== this.activeRequestId) {
          cb.resolve(null);
          return;
        }
        if (data.error) {
          cb.reject(new Error(String(data.error)));
        } else {
          cb.resolve(data.result as AiSearchResult);
        }
      };
      w.onerror = () => {
        this.workerFailed = true;
        this.terminateWorker();
      };
      this.worker = w;
      return w;
    } catch {
      this.workerFailed = true;
      return null;
    }
  }

  private terminateWorker(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
  }

  cancel(): void {
    this.activeRequestId++;
    if (this.pendingTimer !== null) {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    for (const [, cb] of this.pendingCallbacks) {
      cb.resolve(null);
    }
    this.pendingCallbacks.clear();
    // Terminate worker so heavy search stops immediately (<50ms)
    this.terminateWorker();
  }

  dispose(): void {
    this.cancel();
    this.terminateWorker();
  }

  requestMove(state: GameState, options: AiRequestOptions): Promise<AiSearchResult | null> {
    this.cancel();
    const requestId = ++this.activeRequestId;

    const runFallback = (): Promise<AiSearchResult | null> =>
      new Promise((resolve) => {
        this.pendingTimer = window.setTimeout(() => {
          this.pendingTimer = null;
          if (requestId !== this.activeRequestId) {
            resolve(null);
            return;
          }
          try {
            const opts: SearchOptions = {
              difficulty: options.difficulty,
              customDepth: options.customDepth,
              timeBudgetMs: options.timeBudgetMs,
              rules: options.rules,
              lowPowerMode: options.lowPowerMode,
              useBook: options.useBook,
            };
            const res = findBestMove(state, opts);
            resolve(requestId === this.activeRequestId ? res : null);
          } catch {
            resolve(null);
          }
        }, 16);
      });

    const worker = this.ensureWorker();
    if (!worker) {
      return runFallback();
    }

    return new Promise((resolve) => {
      this.pendingCallbacks.set(requestId, {
        resolve,
        reject: () => {
          // Graceful fallback if worker throws internally
          this.workerFailed = true;
          this.terminateWorker();
          if (requestId === this.activeRequestId) {
            runFallback().then(resolve);
          } else {
            resolve(null);
          }
        },
      });

      try {
        worker.postMessage({
          id: requestId,
          board: Array.from(state.board),
          currentPlayer: state.currentPlayer,
          moveNotations: state.moveHistory.map((m) => m.move.notation),
          noProgressCount: state.noProgressCount,
          positionHistory: state.positionHistory,
          hash: state.hash,
          options,
        });
      } catch {
        this.pendingCallbacks.delete(requestId);
        this.workerFailed = true;
        this.terminateWorker();
        runFallback().then(resolve);
      }
    });
  }
}

export const aiRunner = new AiRunner();

// Re-export helpers for completeness in self-tests
export { deserializeState, fromDiagram };
export type { Player };
