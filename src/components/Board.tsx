/**
 * Interactive 8x8 Classic Checkers Board Component.
 * - Strict square aspect-ratio, wood-grain CSS gradients, flipping coordinates (a-h, 1-8).
 * - Smooth hop-by-hop CSS transform animations for moving pieces & fade-shrink for captures.
 * - Inline SVG gold crown with promotion pop, hint arrow SVG overlay, hover capture path preview.
 * - Full keyboard navigation (role="grid" / row / gridcell), screen-reader labels, touch-friendly.
 * - Supports readOnly mode for lessons and live appearance previews.
 */

import React, { useMemo, useState } from 'react';
import {
  isDarkSquare,
  isKing,
  pieceOwner,
  rcToAlg,
  rcToIndex,
  rcToSq,
  sqToRc,
} from '../game/engine';
import { t } from '../game/i18n';
import {
  GameState,
  Move,
  PIECE_EMPTY,
  PLAYER_BLACK,
  PLAYER_RED,
  Settings,
} from '../game/types';
import { CrownIcon } from './Icons';

export interface ActiveAnimation {
  move: Move;
  hopIndex: number; // current segment index in path
  pieceCode: number;
  capturedSoFar: Set<number>;
  finished: boolean;
}

interface BoardProps {
  state: GameState;
  settings: Settings;
  flipped: boolean;
  selectedSq: number | null;
  partialPath: number[]; // for hop-by-hop multi-jump selection
  legalMovesForSelected: Move[];
  capturingSquares: number[];
  threatenedSquares: number[];
  lastMove: Move | null;
  hintMove: Move | null;
  cursorSq: number | null;
  boardFocused: boolean;
  dimmed: boolean;
  shake: boolean;
  gameOver: boolean;
  winner: number | null;
  showConfetti: boolean;
  activeAnim: ActiveAnimation | null;
  highlightSquares?: number[];
  readOnly?: boolean;
  compact?: boolean;
  onSquareClick?: (sq: number) => void;
  onBoardKeyDown?: (e: React.KeyboardEvent) => void;
  onBoardFocusChange?: (focused: boolean) => void;
  onSkipAnim?: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function getPieceClasses(isRed: boolean, style: Settings['pieceStyle']): string {
  if (style === 'flat') return isRed ? 'piece-flat-red' : 'piece-flat-black';
  if (style === 'ring') return isRed ? 'piece-ring-red' : 'piece-ring-black';
  return isRed ? 'piece-classic-red' : 'piece-classic-black';
}

export const Board: React.FC<BoardProps> = ({
  state,
  settings,
  flipped,
  selectedSq,
  partialPath,
  legalMovesForSelected,
  capturingSquares,
  threatenedSquares,
  lastMove,
  hintMove,
  cursorSq,
  boardFocused,
  dimmed,
  shake,
  gameOver,
  winner,
  showConfetti,
  activeAnim,
  highlightSquares = [],
  readOnly = false,
  compact = false,
  onSquareClick,
  onBoardKeyDown,
  onBoardFocusChange,
  onSkipAnim,
}) => {
  const [hoveredTargetSq, setHoveredTargetSq] = useState<number | null>(null);

  const rowOrder = useMemo(
    () => (flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]),
    [flipped]
  );
  const colOrder = useMemo(
    () => (flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]),
    [flipped]
  );

  // Compute legal destination targets (for full moves or next hop in partial multi-jump)
  const targetMap = useMemo(() => {
    const map = new Map<number, { isCapture: boolean; moves: Move[] }>();
    const hopIdx = partialPath.length > 0 ? partialPath.length : 1;
    for (const m of legalMovesForSelected) {
      // Match prefix if mid-chain
      if (partialPath.length > 0) {
        let matches = true;
        for (let i = 0; i < partialPath.length; i++) {
          if (m.path[i] !== partialPath[i]) {
            matches = false;
            break;
          }
        }
        if (!matches) continue;
      }
      const nextSq = m.path[hopIdx] ?? m.to;
      const existing = map.get(nextSq);
      if (existing) {
        existing.moves.push(m);
        if (m.captures.length > 0) existing.isCapture = true;
      } else {
        map.set(nextSq, { isCapture: m.captures.length > 0, moves: [m] });
      }
    }
    return map;
  }, [legalMovesForSelected, partialPath]);

  const previewPath = useMemo(() => {
    if (!hoveredTargetSq || !targetMap.has(hoveredTargetSq)) return new Set<number>();
    const entry = targetMap.get(hoveredTargetSq)!;
    const set = new Set<number>();
    if (entry.moves.length > 0) {
      for (const sq of entry.moves[0].path) set.add(sq);
    }
    return set;
  }, [hoveredTargetSq, targetMap]);

  const capturingSet = useMemo(() => new Set(capturingSquares), [capturingSquares]);
  const threatSet = useMemo(() => new Set(threatenedSquares), [threatenedSquares]);
  const highlightSet = useMemo(() => new Set(highlightSquares), [highlightSquares]);

  const sqToDisplayPos = (sq: number): { xPct: number; yPct: number } => {
    const { r, c } = sqToRc(sq);
    const visRow = flipped ? 7 - r : r;
    const visCol = flipped ? 7 - c : c;
    return { xPct: (visCol + 0.5) * 12.5, yPct: (visRow + 0.5) * 12.5 };
  };

  // Render floating animated piece coordinates during active hop
  const animStyle = useMemo(() => {
    if (!activeAnim) return null;
    const fromSq = activeAnim.move.path[Math.min(activeAnim.hopIndex, activeAnim.move.path.length - 1)];
    const { r, c } = sqToRc(fromSq);
    const visRow = flipped ? 7 - r : r;
    const visCol = flipped ? 7 - c : c;
    return {
      left: `${visCol * 12.5}%`,
      top: `${visRow * 12.5}%`,
    };
  }, [activeAnim, flipped]);

  const pieceSizeClass = settings.largePieces ? 'w-[86%] h-[86%]' : 'w-[78%] h-[78%]';
  const showCoords = settings.showCoordinates && !compact;
  const ringBorder = settings.highContrastRings ? 'ring-4' : 'ring-2';

  const confettiItems = useMemo(() => {
    if (!showConfetti || settings.reduceEffects) return [];
    const colors = ['#f97316', '#ef4444', '#22c55e', '#38bdf8', '#facc15', '#ec4899', '#a78bfa'];
    return Array.from({ length: 48 }, (_, i) => ({
      id: i,
      left: `${((i * 37) % 94) + 3}%`,
      delay: `${(i % 12) * 0.12}s`,
      color: colors[i % colors.length],
    }));
  }, [showConfetti, settings.reduceEffects]);

  const handleBoardClickCapture = () => {
    if (activeAnim && onSkipAnim) {
      onSkipAnim();
    }
  };

  return (
    <div
      className={`board-ltr board-frame relative mx-auto w-full select-none ${
        compact ? 'p-1.5' : 'p-2 sm:p-3'
      } ${shake ? 'board-shake' : ''}`}
      data-board-theme={settings.boardTheme}
      onClickCapture={handleBoardClickCapture}
    >
      {/* Top file labels */}
      {showCoords && (
        <div className="grid grid-cols-8 px-[22px] pb-1 text-[11px] font-semibold tracking-wide text-[var(--sq-coord)]/85 tabular-nums">
          {colOrder.map((c) => (
            <div key={`top-${c}`} className="text-center">
              {FILES[c]}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-stretch">
        {/* Left rank labels */}
        {showCoords && (
          <div className="flex w-[22px] flex-col justify-around pr-1 text-[11px] font-semibold text-[var(--sq-coord)]/85 tabular-nums">
            {rowOrder.map((r) => (
              <div key={`left-${r}`} className="flex items-center justify-center">
                {8 - r}
              </div>
            ))}
          </div>
        )}

        {/* Main 8x8 Square Grid */}
        <div
          role={readOnly ? 'img' : 'grid'}
          aria-label={t(settings.language, 'appTitle')}
          tabIndex={readOnly ? -1 : 0}
          onKeyDown={readOnly ? undefined : onBoardKeyDown}
          onFocus={() => onBoardFocusChange?.(true)}
          onBlur={() => onBoardFocusChange?.(false)}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative grid aspect-square w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-[6px] border border-black/45 shadow-inner transition-opacity duration-200 ${
            dimmed ? 'opacity-75' : 'opacity-100'
          }`}
          data-testid="checkers-board"
        >
          {rowOrder.map((r) => (
            <React.Fragment key={`row-${r}`}>
              {colOrder.map((c) => {
                const dark = isDarkSquare(r, c);
                const sq = dark ? rcToSq(r, c) : 0;
                const alg = rcToAlg(r, c);
                const idx = rcToIndex(r, c);
                const code = state.board[idx];
                const owner = pieceOwner(code);
                const king = isKing(code);
                const isSelected = sq !== 0 && (selectedSq === sq || (partialPath.length > 0 && partialPath[partialPath.length - 1] === sq));
                const isLastOrigin = sq !== 0 && lastMove?.from === sq;
                const isLastDest = sq !== 0 && lastMove?.to === sq;
                const targetInfo = sq !== 0 ? targetMap.get(sq) : undefined;
                const isMustCap = sq !== 0 && capturingSet.has(sq) && !activeAnim && !readOnly;
                const isThreat = sq !== 0 && settings.highlightThreats && threatSet.has(sq) && !readOnly;
                const isLessonHighlight = sq !== 0 && highlightSet.has(sq);
                const isCursor = sq !== 0 && boardFocused && cursorSq === sq && !readOnly;
                const isPathPreview = sq !== 0 && previewPath.has(sq) && !isSelected;
                const isAnimHidden = activeAnim && sq === activeAnim.move.from;
                const isCapturingNow = activeAnim && activeAnim.capturedSoFar.has(sq);

                const pieceLabel =
                  owner === PLAYER_RED
                    ? `${t(settings.language, 'red')} ${t(settings.language, king ? 'king' : 'man')}`
                    : owner === PLAYER_BLACK
                    ? `${t(settings.language, 'black')} ${t(settings.language, king ? 'king' : 'man')}`
                    : t(settings.language, 'empty');

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    role={readOnly ? undefined : 'gridcell'}
                    tabIndex={-1}
                    disabled={readOnly || !dark}
                    data-row={r}
                    data-col={c}
                    data-sq={sq || undefined}
                    data-alg={alg}
                    data-piece={code || undefined}
                    aria-label={`${alg}, ${pieceLabel}`}
                    aria-pressed={isSelected ? true : undefined}
                    onClick={() => {
                      if (!readOnly && dark && sq && onSquareClick) {
                        onSquareClick(sq);
                      }
                    }}
                    onMouseEnter={() => {
                      if (!readOnly && targetInfo) setHoveredTargetSq(sq);
                    }}
                    onMouseLeave={() => {
                      if (hoveredTargetSq === sq) setHoveredTargetSq(null);
                    }}
                    className={`relative flex aspect-square w-full items-center justify-center p-0 transition-colors focus:outline-none ${
                      dark ? 'sq-dark-wood' : 'sq-light-wood cursor-default'
                    } ${dark && !readOnly ? 'hover:brightness-110' : ''} ${
                      isLessonHighlight ? 'ring-inset ring-2 ring-amber-400/90' : ''
                    } ${isCursor ? `z-10 ring-inset ${ringBorder} ring-sky-300` : ''}`}
                  >
                    {/* Last move overlay */}
                    {(isLastOrigin || isLastDest) && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-amber-400/28"
                      />
                    )}

                    {/* Capture hover path preview */}
                    {isPathPreview && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-amber-300/20"
                      />
                    )}

                    {/* Optional square number 1-32 */}
                    {dark && settings.showSquareNumbers && !compact && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-[3px] top-[1px] text-[9px] font-bold leading-none text-amber-100/65 tabular-nums sm:text-[10px]"
                      >
                        {sq}
                      </span>
                    )}

                    {/* Legal move indicator */}
                    {settings.showLegalMoves && targetInfo && !activeAnim && (
                      <span
                        aria-hidden="true"
                        className={
                          targetInfo.isCapture
                            ? `pointer-events-none absolute h-[70%] w-[70%] rounded-full border-[4.5px] border-yellow-300 shadow-[0_0_12px_rgba(250,204,21,0.85)] ${
                                settings.highContrastRings ? 'border-[5.5px]' : ''
                              }`
                            : 'pointer-events-none absolute h-[32%] w-[32%] rounded-full border-2 border-white bg-yellow-300/95 shadow-md'
                        }
                      />
                    )}

                    {/* Piece */}
                    {code !== PIECE_EMPTY && !isAnimHidden && (
                      <span
                        className={`relative z-10 flex items-center justify-center rounded-full transition-transform duration-150 ${pieceSizeClass} ${getPieceClasses(
                          owner === PLAYER_RED,
                          settings.pieceStyle
                        )} ${isSelected ? `-translate-y-1 scale-110 ${ringBorder} ring-yellow-300` : ''} ${
                          isMustCap ? 'mandatory-pulse' : ''
                        } ${isThreat ? 'ring-2 ring-orange-400' : ''} ${
                          isCapturingNow ? 'piece-capturing' : ''
                        } ${
                          gameOver && winner === owner && !settings.reduceEffects
                            ? 'ring-3 ring-yellow-300 shadow-[0_0_16px_rgba(250,204,21,0.9)]'
                            : ''
                        }`}
                      >
                        {/* Inner machined ring */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute h-[76%] w-[76%] rounded-full border border-white/35"
                        />
                        {/* Friendly smiling face */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 40 40"
                          className={`pointer-events-none relative h-[80%] w-[80%] ${king ? 'translate-y-[8%]' : ''}`}
                        >
                          <circle cx="13.5" cy="18.5" r="2.7" fill={owner === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
                          <circle cx="26.5" cy="18.5" r="2.7" fill={owner === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
                          <circle cx="12.6" cy="17.5" r="1" fill="#ffffff" />
                          <circle cx="25.6" cy="17.5" r="1" fill="#ffffff" />
                          <ellipse cx="9.8" cy="22.8" rx="3" ry="1.7" fill={owner === PLAYER_RED ? '#fca5a5' : '#93c5fd'} opacity="0.72" />
                          <ellipse cx="30.2" cy="22.8" rx="3" ry="1.7" fill={owner === PLAYER_RED ? '#fca5a5' : '#93c5fd'} opacity="0.72" />
                          {king ? (
                            <path d="M13 24.5 Q20 32.5 27 24.5 Z" fill={owner === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
                          ) : (
                            <path
                              d="M14 25 Q20 30.5 26 25"
                              fill="none"
                              stroke={owner === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'}
                              strokeWidth="2.6"
                              strokeLinecap="round"
                            />
                          )}
                        </svg>
                        {/* High-contrast color-blind emblem */}
                        {settings.highContrast && !king && (
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute top-[10%] ${
                              owner === PLAYER_RED
                                ? 'h-[16%] w-[16%] rotate-45 bg-yellow-100'
                                : 'h-[16%] w-[16%] rounded-full border-2 border-sky-100'
                            }`}
                          />
                        )}
                        {/* King crown perched happily on top */}
                        {king && (
                          <CrownIcon
                            size={compact ? 18 : 26}
                            className="pointer-events-none absolute -top-[18%] h-[50%] w-[50%] drop-shadow-[0_2px_2px_rgba(0,0,0,0.4)]"
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </React.Fragment>
          ))}

          {/* Moving piece animation overlay (smooth GPU transform only) */}
          {activeAnim && animStyle && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-30 flex h-[12.5%] w-[12.5%] items-center justify-center"
              style={{
                ...animStyle,
                transition:
                  settings.animSpeed === 'off'
                    ? 'none'
                    : `left ${
                        settings.animSpeed === 'slow'
                          ? 400
                          : settings.animSpeed === 'fast'
                          ? 120
                          : 250
                      }ms cubic-bezier(0.22, 1, 0.36, 1), top ${
                        settings.animSpeed === 'slow'
                          ? 400
                          : settings.animSpeed === 'fast'
                          ? 120
                          : 250
                      }ms cubic-bezier(0.22, 1, 0.36, 1)`,
              }}
            >
              <span
                className={`relative flex items-center justify-center rounded-full scale-108 ${pieceSizeClass} ${getPieceClasses(
                  pieceOwner(activeAnim.pieceCode) === PLAYER_RED,
                  settings.pieceStyle
                )}`}
              >
                <span className="absolute h-[76%] w-[76%] rounded-full border border-white/35" />
                <svg aria-hidden="true" viewBox="0 0 40 40" className={`relative h-[80%] w-[80%] ${isKing(activeAnim.pieceCode) ? 'translate-y-[8%]' : ''}`}>
                  <circle cx="13.5" cy="18.5" r="2.7" fill={pieceOwner(activeAnim.pieceCode) === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
                  <circle cx="26.5" cy="18.5" r="2.7" fill={pieceOwner(activeAnim.pieceCode) === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
                  <circle cx="12.6" cy="17.5" r="1" fill="#ffffff" />
                  <circle cx="25.6" cy="17.5" r="1" fill="#ffffff" />
                  <path d="M13 25 Q20 31.5 27 25" fill="none" stroke={pieceOwner(activeAnim.pieceCode) === PLAYER_RED ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} strokeWidth="2.6" strokeLinecap="round" />
                </svg>
                {isKing(activeAnim.pieceCode) && (
                  <CrownIcon size={26} className="absolute -top-[18%] h-[50%] w-[50%] crown-pop" />
                )}
              </span>
            </div>
          )}

          {/* Hint Arrow SVG overlay */}
          {hintMove && !activeAnim && (
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            >
              <defs>
                <marker
                  id="hintArrowHead"
                  markerWidth="4.5"
                  markerHeight="4.5"
                  refX="2.8"
                  refY="2.25"
                  orient="auto"
                >
                  <path d="M0,0 L4.5,2.25 L0,4.5 Z" fill="rgba(250,204,21,0.92)" />
                </marker>
              </defs>
              {hintMove.path.slice(0, -1).map((sqFrom, i) => {
                const a = sqToDisplayPos(sqFrom);
                const b = sqToDisplayPos(hintMove.path[i + 1]);
                return (
                  <line
                    key={`h-${i}`}
                    x1={a.xPct}
                    y1={a.yPct}
                    x2={b.xPct}
                    y2={b.yPct}
                    stroke="rgba(250,204,21,0.88)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    markerEnd="url(#hintArrowHead)"
                  />
                );
              })}
            </svg>
          )}

          {/* Lightweight victory confetti overlay */}
          {confettiItems.length > 0 && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
              {confettiItems.map((p) => (
                <span
                  key={p.id}
                  className="confetti-particle"
                  style={{
                    left: p.left,
                    backgroundColor: p.color,
                    animationDelay: p.delay,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right rank labels */}
        {showCoords && (
          <div className="flex w-[22px] flex-col justify-around pl-1 text-[11px] font-semibold text-[var(--sq-coord)]/85 tabular-nums">
            {rowOrder.map((r) => (
              <div key={`right-${r}`} className="flex items-center justify-center">
                {8 - r}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom file labels */}
      {showCoords && (
        <div className="grid grid-cols-8 px-[22px] pt-1 text-[11px] font-semibold tracking-wide text-[var(--sq-coord)]/85 tabular-nums">
          {colOrder.map((c) => (
            <div key={`bot-${c}`} className="text-center">
              {FILES[c]}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
