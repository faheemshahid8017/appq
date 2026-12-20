/**
 * Kids Mini-Games Arcade inside Classic Checkers (Draughts):
 * - Tic-Tac-Toe (Red vs Blue smiling discs, Bot Buddy or 2 Players)
 * - Memory Match (cute character pairs, 6 or 8 pairs)
 * - Connect Four / 4-in-a-Row (7x6 gravity drop rack, Bot Buddy or 2 Players)
 * - Math Pop Quiz (10-question friendly arithmetic adventure)
 *
 * Uses our Sunny Montessori Toy-Box styling with full Bedtime Dark parity,
 * Web Audio chimes, reduced-motion respect, and EN/UR(RTL)/HI support.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { t } from '../game/i18n';
import {
  C4_COLS,
  C4_ROWS,
  MathLevel,
  MathQuestion,
  MemoryCard,
  TttBoard,
  checkC4Winner,
  checkTttWinner,
  createEmptyC4Board,
  createEmptyTttBoard,
  createMemoryDeck,
  dropC4Disc,
  generateMathQuestion,
  getC4Index,
  pickC4BotCol,
  pickTttBotMove,
} from '../game/miniGames';
import { Language } from '../game/types';
import { AvatarBadge } from './AvatarBadge';
import { RestartIcon, StepBackIcon } from './Icons';

type ArcadeGameId = 'hub' | 'ttt' | 'memory' | 'c4' | 'math';

interface KidsArcadePanelProps {
  lang: Language;
  onExitGames: () => void;
  onEarnXp: (amount: number, gameLabel: string) => void;
}

const MATH_TOTAL = 10;

/* ---------------------------------------------------------------------
   Mini Smiling Disc Graphic (matches Checkers Kids board aesthetic)
   --------------------------------------------------------------------- */
const MiniSmilingDisc: React.FC<{ team: 1 | 2; size?: string; crown?: boolean }> = ({
  team,
  size = 'w-[78%] h-[78%]',
  crown = false,
}) => (
  <span
    className={`relative flex items-center justify-center rounded-full ${size} ${
      team === 1 ? 'piece-classic-red' : 'piece-classic-black'
    }`}
  >
    <svg viewBox="0 0 40 40" className="h-[78%] w-[78%]" aria-hidden="true">
      <circle cx="13.5" cy="18.5" r="2.8" fill={team === 1 ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
      <circle cx="26.5" cy="18.5" r="2.8" fill={team === 1 ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'} />
      <circle cx="12.6" cy="17.5" r="1" fill="#fff" />
      <circle cx="25.6" cy="17.5" r="1" fill="#fff" />
      <ellipse cx="9.8" cy="23" rx="3" ry="1.7" fill={team === 1 ? '#fca5a5' : '#93c5fd'} opacity="0.72" />
      <ellipse cx="30.2" cy="23" rx="3" ry="1.7" fill={team === 1 ? '#fca5a5' : '#93c5fd'} opacity="0.72" />
      <path
        d={crown ? 'M13 24.5 Q20 32.5 27 24.5 Z' : 'M14 25 Q20 30.5 26 25'}
        fill={crown ? (team === 1 ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)') : 'none'}
        stroke={crown ? undefined : team === 1 ? 'var(--piece-red-ink)' : 'var(--piece-black-ink)'}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  </span>
);

/* ---------------------------------------------------------------------
   Custom SVG Previews for the 4 Game Cards
   --------------------------------------------------------------------- */
const TttPreview: React.FC = () => (
  <svg viewBox="0 0 120 76" className="h-20 w-full" aria-hidden="true">
    <rect x="22" y="4" width="76" height="68" rx="12" fill="#fff6e3" stroke="#d9934c" strokeWidth="3" />
    <line x1="47.3" y1="10" x2="47.3" y2="66" stroke="#c67f3d" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="72.6" y1="10" x2="72.6" y2="66" stroke="#c67f3d" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="28" y1="26.6" x2="92" y2="26.6" stroke="#c67f3d" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="28" y1="49.3" x2="92" y2="49.3" stroke="#c67f3d" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="34.6" cy="15.3" r="8" fill="#ef4444" />
    <circle cx="60" cy="38" r="8" fill="#ef4444" />
    <circle cx="85.3" cy="60.6" r="8" fill="#ef4444" />
    <circle cx="85.3" cy="15.3" r="7.5" fill="#2563eb" />
    <circle cx="34.6" cy="60.6" r="7.5" fill="#2563eb" />
  </svg>
);

const MemoryPreview: React.FC = () => (
  <svg viewBox="0 0 120 76" className="h-20 w-full" aria-hidden="true">
    <rect x="14" y="10" width="28" height="36" rx="7" fill="#4f9d69" stroke="#2d6b43" strokeWidth="2.5" />
    <text x="28" y="34" textAnchor="middle" fill="#fff7e6" fontSize="18" fontWeight="700">?</text>
    <rect x="46" y="10" width="28" height="36" rx="7" fill="#fff8e8" stroke="#f59e0b" strokeWidth="2.5" />
    <polygon points="60,18 63,25 70,25.5 64.5,30 66,37 60,33.5 54,37 55.5,30 50,25.5 57,25" fill="#facc15" stroke="#92400e" strokeWidth="1.2" />
    <rect x="78" y="10" width="28" height="36" rx="7" fill="#fff8e8" stroke="#f59e0b" strokeWidth="2.5" />
    <polygon points="92,18 95,25 102,25.5 96.5,30 98,37 92,33.5 86,37 87.5,30 82,25.5 89,25" fill="#facc15" stroke="#92400e" strokeWidth="1.2" />
    <rect x="30" y="52" width="60" height="14" rx="7" fill="#fde68a" />
  </svg>
);

const C4Preview: React.FC = () => (
  <svg viewBox="0 0 120 76" className="h-20 w-full" aria-hidden="true">
    <rect x="18" y="8" width="84" height="60" rx="10" fill="#2563eb" stroke="#1d4ed8" strokeWidth="2.5" />
    {[0, 1, 2, 3, 4].map((c) =>
      [0, 1, 2].map((r) => {
        const cx = 30 + c * 15;
        const cy = 22 + r * 16;
        let fill = '#dbeafe';
        if (r === 2 && c <= 2) fill = '#ef4444';
        if (r === 2 && c === 3) fill = '#facc15';
        if (r === 1 && (c === 1 || c === 2)) fill = '#facc15';
        if (r === 1 && c === 3) fill = '#ef4444';
        return <circle key={`${c}-${r}`} cx={cx} cy={cy} r="5.5" fill={fill} />;
      })
    )}
  </svg>
);

const MathPreview: React.FC = () => (
  <svg viewBox="0 0 120 76" className="h-20 w-full" aria-hidden="true">
    <rect x="16" y="8" width="88" height="60" rx="12" fill="#fff1f2" stroke="#f472b6" strokeWidth="2.5" />
    <text x="60" y="38" textAnchor="middle" fill="#9d174d" fontSize="22" fontWeight="800">3 + 4 = ?</text>
    <rect x="26" y="47" width="18" height="14" rx="5" fill="#fde68a" />
    <rect x="51" y="47" width="18" height="14" rx="5" fill="#86efac" />
    <rect x="76" y="47" width="18" height="14" rx="5" fill="#bae6fd" />
  </svg>
);

/* ---------------------------------------------------------------------
   Main Component
   --------------------------------------------------------------------- */
export const KidsArcadePanel: React.FC<KidsArcadePanelProps> = ({
  lang,
  onExitGames,
  onEarnXp,
}) => {
  const [activeGame, setActiveGame] = useState<ArcadeGameId>('hub');

  // --- Tic-Tac-Toe state ---
  const [tttBoard, setTttBoard] = useState<TttBoard>(() => createEmptyTttBoard());
  const [tttTurn, setTttTurn] = useState<1 | 2>(1);
  const [tttMode, setTttMode] = useState<'bot' | 'local'>('bot');
  const [tttSmart, setTttSmart] = useState(false);
  const [tttRewarded, setTttRewarded] = useState(false);

  // --- Memory Match state ---
  const [memPairs, setMemPairs] = useState<6 | 8>(6);
  const [memDeck, setMemDeck] = useState<MemoryCard[]>(() => createMemoryDeck(6));
  const [memFlipped, setMemFlipped] = useState<number[]>([]);
  const [memFlips, setMemFlips] = useState(0);
  const [memBusy, setMemBusy] = useState(false);
  const [memRewarded, setMemRewarded] = useState(false);
  const memTimerRef = useRef<number | null>(null);

  // --- Connect Four state ---
  const [c4Board, setC4Board] = useState(() => createEmptyC4Board());
  const [c4Turn, setC4Turn] = useState<1 | 2>(1);
  const [c4Mode, setC4Mode] = useState<'bot' | 'local'>('bot');
  const [c4Smart, setC4Smart] = useState(false);
  const [c4Rewarded, setC4Rewarded] = useState(false);

  // --- Math Pop state ---
  const [mathLevel, setMathLevel] = useState<MathLevel>('easy');
  const [mathIdx, setMathIdx] = useState(0);
  const [mathQuestion, setMathQuestion] = useState<MathQuestion>(() => generateMathQuestion('easy'));
  const [mathScore, setMathScore] = useState(0);
  const [mathStreak, setMathStreak] = useState(0);
  const [mathFeedback, setMathFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [mathDone, setMathDone] = useState(false);
  const mathTimerRef = useRef<number | null>(null);

  const tttResult = useMemo(() => checkTttWinner(tttBoard), [tttBoard]);
  const c4Result = useMemo(() => checkC4Winner(c4Board), [c4Board]);
  const c4WinSet = useMemo(() => new Set(c4Result.cells.map(([r, c]) => `${r}-${c}`)), [c4Result.cells]);
  const memMatchedCount = useMemo(() => memDeck.filter((c) => c.matched).length / 2, [memDeck]);
  const memWon = memMatchedCount === memPairs;

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (memTimerRef.current) window.clearTimeout(memTimerRef.current);
      if (mathTimerRef.current) window.clearTimeout(mathTimerRef.current);
    };
  }, []);

  // --- Tic-Tac-Toe Bot Turn ---
  useEffect(() => {
    if (activeGame !== 'ttt' || tttMode !== 'bot' || tttTurn !== 2 || tttResult.winner || tttResult.isDraw) {
      return;
    }
    const timer = window.setTimeout(() => {
      const move = pickTttBotMove(tttBoard, 2, tttSmart);
      if (move >= 0) {
        setTttBoard((prev) => {
          if (prev[move] !== 0) return prev;
          const next = [...prev];
          next[move] = 2;
          return next;
        });
        soundEngine.playMove();
        setTttTurn(1);
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [activeGame, tttBoard, tttMode, tttSmart, tttTurn, tttResult]);

  // --- Tic-Tac-Toe End Reward ---
  useEffect(() => {
    if (activeGame !== 'ttt' || tttRewarded) return;
    if (tttResult.winner === 1) {
      setTttRewarded(true);
      soundEngine.playWin();
      onEarnXp(15, t(lang, 'gameTttTitle'));
    } else if (tttResult.winner === 2 && tttMode === 'bot') {
      setTttRewarded(true);
      soundEngine.playLose();
    } else if (tttResult.winner === 2 || tttResult.isDraw) {
      setTttRewarded(true);
      soundEngine.playDraw();
    }
  }, [activeGame, tttResult, tttMode, tttRewarded, lang, onEarnXp]);

  // --- Connect Four Bot Turn ---
  useEffect(() => {
    if (activeGame !== 'c4' || c4Mode !== 'bot' || c4Turn !== 2 || c4Result.winner || c4Result.isDraw) {
      return;
    }
    const timer = window.setTimeout(() => {
      const col = pickC4BotCol(c4Board, 2, c4Smart);
      if (col >= 0) {
        const res = dropC4Disc(c4Board, col, 2);
        if (res) {
          setC4Board(res.board);
          soundEngine.playMove();
          setC4Turn(1);
        }
      }
    }, 480);
    return () => window.clearTimeout(timer);
  }, [activeGame, c4Board, c4Mode, c4Smart, c4Turn, c4Result]);

  // --- Connect Four End Reward ---
  useEffect(() => {
    if (activeGame !== 'c4' || c4Rewarded) return;
    if (c4Result.winner === 1) {
      setC4Rewarded(true);
      soundEngine.playWin();
      onEarnXp(25, t(lang, 'gameC4Title'));
    } else if (c4Result.winner === 2 && c4Mode === 'bot') {
      setC4Rewarded(true);
      soundEngine.playLose();
    } else if (c4Result.winner === 2 || c4Result.isDraw) {
      setC4Rewarded(true);
      soundEngine.playDraw();
    }
  }, [activeGame, c4Result, c4Mode, c4Rewarded, lang, onEarnXp]);

  // --- Memory Win Reward ---
  useEffect(() => {
    if (activeGame !== 'memory' || !memWon || memRewarded) return;
    setMemRewarded(true);
    soundEngine.playWin();
    onEarnXp(memPairs === 8 ? 30 : 20, t(lang, 'gameMemoryTitle'));
  }, [activeGame, memWon, memRewarded, memPairs, lang, onEarnXp]);

  const resetTtt = () => {
    setTttBoard(createEmptyTttBoard());
    setTttTurn(1);
    setTttRewarded(false);
  };

  const handleTttClick = (idx: number) => {
    if (tttResult.winner || tttResult.isDraw || tttBoard[idx] !== 0) return;
    if (tttMode === 'bot' && tttTurn !== 1) return;
    const next = [...tttBoard];
    next[idx] = tttTurn;
    setTttBoard(next);
    soundEngine.playMove();
    setTttTurn(tttTurn === 1 ? 2 : 1);
  };

  const resetMemory = (pairs: 6 | 8 = memPairs) => {
    if (memTimerRef.current) window.clearTimeout(memTimerRef.current);
    setMemPairs(pairs);
    setMemDeck(createMemoryDeck(pairs));
    setMemFlipped([]);
    setMemFlips(0);
    setMemBusy(false);
    setMemRewarded(false);
  };

  const handleMemoryFlip = (cardIdx: number) => {
    if (memBusy || memFlipped.includes(cardIdx) || memDeck[cardIdx].matched) return;
    soundEngine.playMove();
    const nextFlipped = [...memFlipped, cardIdx];
    setMemFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemFlips((f) => f + 1);
      setMemBusy(true);
      const [a, b] = nextFlipped;
      if (memDeck[a].iconId === memDeck[b].iconId) {
        soundEngine.playKing();
        memTimerRef.current = window.setTimeout(() => {
          setMemDeck((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c))
          );
          setMemFlipped([]);
          setMemBusy(false);
        }, 360);
      } else {
        memTimerRef.current = window.setTimeout(() => {
          setMemFlipped([]);
          setMemBusy(false);
        }, 720);
      }
    }
  };

  const resetC4 = () => {
    setC4Board(createEmptyC4Board());
    setC4Turn(1);
    setC4Rewarded(false);
  };

  const handleC4Drop = (col: number) => {
    if (c4Result.winner || c4Result.isDraw) return;
    if (c4Mode === 'bot' && c4Turn !== 1) return;
    const res = dropC4Disc(c4Board, col, c4Turn);
    if (!res) {
      soundEngine.playError();
      return;
    }
    setC4Board(res.board);
    soundEngine.playMove();
    setC4Turn(c4Turn === 1 ? 2 : 1);
  };

  const resetMath = (level: MathLevel = mathLevel) => {
    if (mathTimerRef.current) window.clearTimeout(mathTimerRef.current);
    setMathLevel(level);
    setMathIdx(0);
    setMathQuestion(generateMathQuestion(level));
    setMathScore(0);
    setMathStreak(0);
    setMathFeedback(null);
    setMathDone(false);
  };

  const handleMathAnswer = (choice: number) => {
    if (mathFeedback || mathDone) return;
    const ok = choice === mathQuestion.answer;
    if (ok) {
      soundEngine.playKing();
      setMathScore((s) => s + 1);
      setMathStreak((s) => s + 1);
      setMathFeedback({ ok: true, text: t(lang, 'gameMathGreatJob') });
    } else {
      soundEngine.playError();
      setMathStreak(0);
      setMathFeedback({
        ok: false,
        text: t(lang, 'gameMathTryNext', { ans: mathQuestion.answer }),
      });
    }

    mathTimerRef.current = window.setTimeout(() => {
      if (mathIdx + 1 >= MATH_TOTAL) {
        setMathDone(true);
        soundEngine.playWin();
        onEarnXp(25, t(lang, 'gameMathTitle'));
      } else {
        setMathIdx((i) => i + 1);
        setMathQuestion(generateMathQuestion(mathLevel));
      }
      setMathFeedback(null);
    }, 850);
  };

  const backButton = (
    <button
      type="button"
      data-testid="arcade-back"
      onClick={() => (activeGame === 'hub' ? onExitGames() : setActiveGame('hub'))}
      className="inline-flex h-10 items-center gap-1.5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-bold text-[var(--text-primary)] shadow-sm hover:bg-[var(--bg-surface-sunken)] whitespace-nowrap"
    >
      <StepBackIcon size={15} />
      {activeGame === 'hub' ? t(lang, 'arcadeBackToCheckers') : t(lang, 'arcadeBackToHub')}
    </button>
  );

  /* ===================================================================
     HUB VIEW
     =================================================================== */
  if (activeGame === 'hub') {
    const cards: Array<{
      id: Exclude<ArcadeGameId, 'hub'>;
      title: string;
      desc: string;
      preview: React.ReactNode;
      btnClass: string;
    }> = [
      {
        id: 'ttt',
        title: t(lang, 'gameTttTitle'),
        desc: t(lang, 'gameTttDesc'),
        preview: <TttPreview />,
        btnClass: 'bg-orange-500 hover:bg-orange-600 text-white',
      },
      {
        id: 'memory',
        title: t(lang, 'gameMemoryTitle'),
        desc: t(lang, 'gameMemoryDesc'),
        preview: <MemoryPreview />,
        btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      },
      {
        id: 'c4',
        title: t(lang, 'gameC4Title'),
        desc: t(lang, 'gameC4Desc'),
        preview: <C4Preview />,
        btnClass: 'bg-sky-600 hover:bg-sky-700 text-white',
      },
      {
        id: 'math',
        title: t(lang, 'gameMathTitle'),
        desc: t(lang, 'gameMathDesc'),
        preview: <MathPreview />,
        btnClass: 'bg-rose-500 hover:bg-rose-600 text-white',
      },
    ];

    return (
      <section className="mx-auto w-full max-w-[960px] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 shadow-[var(--shadow-card)]">
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              {t(lang, 'arcadeTitle')}
            </h1>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              {t(lang, 'arcadeSubtitle')}
            </p>
          </div>
          {backButton}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <article
              key={card.id}
              data-testid={`arcade-card-${card.id}`}
              className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div className="space-y-3">
                <div className="rounded-[14px] bg-[var(--bg-surface-sunken)] p-3">
                  {card.preview}
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    {card.title}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{card.desc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMove();
                  setActiveGame(card.id);
                }}
                className={`inline-flex h-11 w-full items-center justify-center rounded-[14px] px-5 text-sm font-bold shadow-sm transition-colors ${card.btnClass}`}
              >
                {t(lang, 'arcadePlayNow')}
              </button>
            </article>
          ))}
        </div>
      </section>
    );
  }

  /* ===================================================================
     GAME 1: TIC-TAC-TOE
     =================================================================== */
  if (activeGame === 'ttt') {
    const statusText =
      tttResult.winner === 1
        ? t(lang, 'arcadeYouWin')
        : tttResult.winner === 2
        ? tttMode === 'bot'
          ? t(lang, 'arcadeBotWins')
          : t(lang, 'arcadeBlueWins')
        : tttResult.isDraw
        ? t(lang, 'arcadeTie')
        : tttTurn === 1
        ? t(lang, 'arcadeYourTurn')
        : tttMode === 'bot'
        ? t(lang, 'arcadeBotTurn')
        : t(lang, 'arcadeFriendTurn');

    return (
      <section className="mx-auto w-full max-w-[560px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {backButton}
          <button
            type="button"
            onClick={resetTtt}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
          >
            <RestartIcon size={15} /> {t(lang, 'arcadePlayAgain')}
          </button>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h1 className="font-display text-2xl font-bold">{t(lang, 'gameTttTitle')}</h1>
              <p className="text-sm font-semibold text-[var(--accent-primary)]">{statusText}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <div className="flex rounded-[10px] bg-[var(--bg-surface-sunken)] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setTttMode('bot');
                    resetTtt();
                  }}
                  className={`rounded-[7px] px-2.5 py-1.5 ${tttMode === 'bot' ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                >
                  {t(lang, 'arcadeVsBot')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTttMode('local');
                    resetTtt();
                  }}
                  className={`rounded-[7px] px-2.5 py-1.5 ${tttMode === 'local' ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                >
                  {t(lang, 'arcadeTwoPlayers')}
                </button>
              </div>
              {tttMode === 'bot' && (
                <div className="flex rounded-[10px] bg-[var(--bg-surface-sunken)] p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setTttSmart(false)}
                    className={`rounded-[7px] px-2.5 py-1.5 ${!tttSmart ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                  >
                    {t(lang, 'arcadeBotEasy')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTttSmart(true)}
                    className={`rounded-[7px] px-2.5 py-1.5 ${tttSmart ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                  >
                    {t(lang, 'arcadeBotSmart')}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mx-auto mt-5 grid max-w-[340px] grid-cols-3 gap-3 rounded-[20px] border-[3px] border-[#9a5a22] bg-[#c67f3d] p-3.5 shadow-[var(--shadow-board)]">
            {tttBoard.map((cell, i) => {
              const isWin = tttResult.line?.includes(i) ?? false;
              return (
                <button
                  key={i}
                  type="button"
                  data-testid={`ttt-cell-${i}`}
                  onClick={() => handleTttClick(i)}
                  className={`flex aspect-square items-center justify-center rounded-[14px] border-2 transition-transform active:scale-95 ${
                    isWin
                      ? 'border-yellow-300 bg-yellow-100 ring-4 ring-yellow-300/70'
                      : 'border-[#e7d4b2] bg-[#fff6e3] hover:bg-[#fffaf0]'
                  }`}
                >
                  {cell !== 0 && <MiniSmilingDisc team={cell} crown={isWin} />}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  /* ===================================================================
     GAME 2: MEMORY MATCH
     =================================================================== */
  if (activeGame === 'memory') {
    return (
      <section className="mx-auto w-full max-w-[680px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {backButton}
          <button
            type="button"
            onClick={() => resetMemory(memPairs)}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
          >
            <RestartIcon size={15} /> {t(lang, 'arcadePlayAgain')}
          </button>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h1 className="font-display text-2xl font-bold">{t(lang, 'gameMemoryTitle')}</h1>
              <div className="mt-0.5 flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] tabular-nums">
                <span>{t(lang, 'gameMemoryPairs')}: {memMatchedCount}/{memPairs}</span>
                <span aria-hidden="true">·</span>
                <span>{t(lang, 'gameMemoryMoves')}: {memFlips}</span>
              </div>
            </div>
            <div className="flex rounded-[10px] bg-[var(--bg-surface-sunken)] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => resetMemory(6)}
                className={`rounded-[7px] px-3 py-1.5 ${memPairs === 6 ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
              >
                {t(lang, 'gameMemoryEasy')}
              </button>
              <button
                type="button"
                onClick={() => resetMemory(8)}
                className={`rounded-[7px] px-3 py-1.5 ${memPairs === 8 ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
              >
                {t(lang, 'gameMemoryFun')}
              </button>
            </div>
          </div>

          {memWon && (
            <div className="mt-4 rounded-[14px] border border-emerald-500/40 bg-emerald-100 dark:bg-emerald-500/15 px-4 py-3 text-center text-sm font-bold text-emerald-900 dark:text-emerald-200">
              {t(lang, 'gameMemoryWin')}
            </div>
          )}

          <div className="mx-auto mt-5 grid grid-cols-4 gap-3 max-w-[460px]">
            {memDeck.map((card, i) => {
              const faceUp = card.matched || memFlipped.includes(i);
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`mem-card-${i}`}
                  onClick={() => handleMemoryFlip(i)}
                  className={`flex aspect-square items-center justify-center rounded-[16px] border-[3px] shadow-sm transition-transform active:scale-95 ${
                    faceUp
                      ? card.matched
                        ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/35'
                        : 'border-amber-400 bg-[#fff9ec] dark:bg-slate-800'
                      : 'border-[#2f6e44] bg-[#4f9d69] text-[#fff8e6] hover:brightness-105'
                  }`}
                >
                  {faceUp ? (
                    <AvatarBadge avatarId={card.iconId} size={52} level={card.matched ? 15 : 5} />
                  ) : (
                    <span className="font-display text-3xl font-bold select-none">?</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  /* ===================================================================
     GAME 3: CONNECT FOUR (4-in-a-Row)
     =================================================================== */
  if (activeGame === 'c4') {
    const statusText =
      c4Result.winner === 1
        ? t(lang, 'arcadeYouWin')
        : c4Result.winner === 2
        ? c4Mode === 'bot'
          ? t(lang, 'arcadeBotWins')
          : t(lang, 'arcadeBlueWins')
        : c4Result.isDraw
        ? t(lang, 'arcadeTie')
        : c4Turn === 1
        ? t(lang, 'arcadeYourTurn')
        : c4Mode === 'bot'
        ? t(lang, 'arcadeBotTurn')
        : t(lang, 'arcadeFriendTurn');

    return (
      <section className="mx-auto w-full max-w-[660px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {backButton}
          <button
            type="button"
            onClick={resetC4}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
          >
            <RestartIcon size={15} /> {t(lang, 'arcadePlayAgain')}
          </button>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h1 className="font-display text-2xl font-bold">{t(lang, 'gameC4Title')}</h1>
              <p className="text-sm font-semibold text-[var(--accent-primary)]">{statusText}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <div className="flex rounded-[10px] bg-[var(--bg-surface-sunken)] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setC4Mode('bot');
                    resetC4();
                  }}
                  className={`rounded-[7px] px-2.5 py-1.5 ${c4Mode === 'bot' ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                >
                  {t(lang, 'arcadeVsBot')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setC4Mode('local');
                    resetC4();
                  }}
                  className={`rounded-[7px] px-2.5 py-1.5 ${c4Mode === 'local' ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                >
                  {t(lang, 'arcadeTwoPlayers')}
                </button>
              </div>
              {c4Mode === 'bot' && (
                <div className="flex rounded-[10px] bg-[var(--bg-surface-sunken)] p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setC4Smart(false)}
                    className={`rounded-[7px] px-2.5 py-1.5 ${!c4Smart ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                  >
                    {t(lang, 'arcadeBotEasy')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setC4Smart(true)}
                    className={`rounded-[7px] px-2.5 py-1.5 ${c4Smart ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
                  >
                    {t(lang, 'arcadeBotSmart')}
                  </button>
                </div>
              )}
            </div>
          </div>

          <p className="mt-3 text-center text-xs font-semibold text-[var(--text-muted)]">
            {t(lang, 'gameC4TapColumn')}
          </p>

          <div className="mx-auto mt-3 max-w-[490px] rounded-[20px] border-[3px] border-[#1d4ed8] bg-[#2563eb] p-2.5 sm:p-3.5 shadow-[var(--shadow-board)]">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {Array.from({ length: C4_ROWS }, (_, r) =>
                Array.from({ length: C4_COLS }, (_, c) => {
                  const val = c4Board[getC4Index(r, c)];
                  const isWin = c4WinSet.has(`${r}-${c}`);
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      data-testid={`c4-cell-${r}-${c}`}
                      onClick={() => handleC4Drop(c)}
                      aria-label={`Column ${c + 1}`}
                      className={`flex aspect-square items-center justify-center rounded-full border-2 transition-transform active:scale-95 ${
                        isWin
                          ? 'border-yellow-300 bg-yellow-100 ring-4 ring-yellow-300'
                          : 'border-[#1e40af] bg-[#e0f2fe] dark:bg-slate-900 hover:bg-[#f0f9ff]'
                      }`}
                    >
                      {val !== 0 && (
                        <MiniSmilingDisc
                          team={val}
                          size="w-[88%] h-[88%]"
                          crown={isWin}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ===================================================================
     GAME 4: MATH POP QUIZ
     =================================================================== */
  const choicePalette = [
    'bg-orange-500 hover:bg-orange-600 text-white',
    'bg-sky-600 hover:bg-sky-700 text-white',
    'bg-emerald-600 hover:bg-emerald-700 text-white',
    'bg-rose-500 hover:bg-rose-600 text-white',
  ];

  return (
    <section className="mx-auto w-full max-w-[560px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {backButton}
        <button
          type="button"
          onClick={() => resetMath(mathLevel)}
          className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
        >
          <RestartIcon size={15} /> {t(lang, 'arcadePlayAgain')}
        </button>
      </div>

      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h1 className="font-display text-2xl font-bold">{t(lang, 'gameMathTitle')}</h1>
            <div className="mt-0.5 flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] tabular-nums">
              <span>{t(lang, 'gameMathScore')}: {mathScore}/{MATH_TOTAL}</span>
              <span aria-hidden="true">·</span>
              <span>{t(lang, 'gameMathStreak')}: {mathStreak}</span>
            </div>
          </div>
          <div className="flex rounded-[10px] bg-[var(--bg-surface-sunken)] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => resetMath('easy')}
              className={`rounded-[7px] px-3 py-1.5 ${mathLevel === 'easy' ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
            >
              {t(lang, 'gameMathEasy')}
            </button>
            <button
              type="button"
              onClick={() => resetMath('super')}
              className={`rounded-[7px] px-3 py-1.5 ${mathLevel === 'super' ? 'bg-[var(--bg-surface)] shadow-sm' : 'text-[var(--text-muted)]'}`}
            >
              {t(lang, 'gameMathSuper')}
            </button>
          </div>
        </div>

        {mathDone ? (
          <div className="py-8 text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
              <AvatarBadge avatarId="star" size={56} level={mathScore >= 8 ? 25 : 10} />
            </div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              {t(lang, 'gameMathDoneTitle')}
            </h2>
            <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">
              {t(lang, 'gameMathDoneDesc', { score: mathScore, total: MATH_TOTAL })}
            </p>
            <button
              type="button"
              onClick={() => resetMath(mathLevel)}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-[14px] bg-orange-500 px-6 text-sm font-bold text-white shadow hover:bg-orange-600"
            >
              {t(lang, 'arcadePlayAgain')}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-5 text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] tabular-nums">
              {t(lang, 'gameMathQuestion', { n: mathIdx + 1, total: MATH_TOTAL })}
            </div>

            <div className="rounded-[20px] border-2 border-amber-300 bg-[#fff9ec] dark:bg-slate-800 py-8 font-display text-5xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
              {mathQuestion.prompt}
            </div>

            {mathFeedback && (
              <div
                className={`rounded-[12px] px-4 py-2 text-sm font-bold ${
                  mathFeedback.ok
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                }`}
              >
                {mathFeedback.text}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              {mathQuestion.choices.map((choice, idx) => (
                <button
                  key={`${mathIdx}-${choice}`}
                  type="button"
                  disabled={Boolean(mathFeedback)}
                  onClick={() => handleMathAnswer(choice)}
                  className={`h-16 rounded-[16px] font-display text-3xl font-bold shadow-sm transition-transform active:scale-95 disabled:opacity-75 tabular-nums ${
                    choicePalette[idx % choicePalette.length]
                  }`}
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
