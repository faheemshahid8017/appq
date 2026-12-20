/**
 * Training Panel: Puzzles (with Daily & Beat-the-Clock 60s), Lessons (read-only diagrams),
 * 10-question Rules Quiz, and Glossary. All localized in EN/UR/HI.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  applyMove,
  getLegalMoves,
  loadPosition,
  notationToMove,
} from '../game/engine';
import { soundEngine } from '../game/audio';
import { t } from '../game/i18n';
import {
  GLOSSARY,
  LESSONS,
  PUZZLES,
  RULES_QUIZ,
  getDailyPuzzleIndex,
} from '../game/trainingData';
import { GameState, Move, Settings } from '../game/types';
import { Board } from './Board';
import { HintIcon, RestartIcon, StepBackIcon, StepForwardIcon } from './Icons';

interface TrainingPanelProps {
  settings: Settings;
  onExitTraining: () => void;
  onToast: (msg: string) => void;
}

export const TrainingPanel: React.FC<TrainingPanelProps> = ({
  settings,
  onExitTraining,
  onToast,
}) => {
  const lang = settings.language;
  const [tab, setTab] = useState<'puzzles' | 'lessons' | 'quiz' | 'glossary'>('puzzles');
  const [filter, setFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<Set<string>>(() => new Set());
  const [attempts, setAttempts] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [puzzleState, setPuzzleState] = useState<GameState | null>(null);
  const [rushActive, setRushActive] = useState(false);
  const [rushScore, setRushScore] = useState(0);
  const [rushSec, setRushSec] = useState(60);

  // Lessons state
  const [lessonIdx, setLessonIdx] = useState(0);
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(() => new Set());

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);

  const filteredPuzzles = useMemo(
    () => (filter === 'all' ? PUZZLES : PUZZLES.filter((p) => p.difficulty === filter)),
    [filter]
  );

  const currentPuzzle = filteredPuzzles[puzzleIdx % filteredPuzzles.length] || PUZZLES[0];

  const loadCurrentPuzzle = (p = currentPuzzle) => {
    const res = loadPosition(p.diagram, p.toMove);
    setPuzzleState(res.state || null);
    setSelectedSq(null);
    setAttempts(0);
    setHintLevel(0);
    setFeedback(null);
  };

  useEffect(() => {
    loadCurrentPuzzle(currentPuzzle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPuzzle.id]);

  useEffect(() => {
    if (!rushActive) return;
    const timer = window.setInterval(() => {
      setRushSec((s) => {
        if (s <= 1) {
          setRushActive(false);
          onToast(t(lang, 'puzzleRushScore', { score: rushScore, sec: 0 }));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rushActive, rushScore, lang, onToast]);

  const legalMovesForSelected = useMemo<Move[]>(() => {
    if (!puzzleState || !selectedSq) return [];
    return getLegalMoves(puzzleState).filter((m) => m.from === selectedSq);
  }, [puzzleState, selectedSq]);

  const targetMove = useMemo(() => {
    if (!puzzleState) return null;
    return notationToMove(puzzleState, currentPuzzle.solution[0]);
  }, [puzzleState, currentPuzzle]);

  const hintMove = useMemo(() => {
    if (!targetMove || hintLevel < 2) return null;
    return targetMove;
  }, [targetMove, hintLevel]);

  const handlePuzzleSquareClick = (sq: number) => {
    if (!puzzleState || feedback?.type === 'ok') return;

    if (selectedSq) {
      const move = legalMovesForSelected.find((m) => m.to === sq || m.path[1] === sq);
      if (move) {
        if (move.notation === currentPuzzle.solution[0]) {
          const applied = applyMove(puzzleState, move);
          if (applied.state) setPuzzleState(applied.state);
          setSolvedIds((prev) => new Set(prev).add(currentPuzzle.id));
          setFeedback({
            type: 'ok',
            text: t(lang, 'puzzleSolved', { exp: currentPuzzle.explanation[lang] }),
          });
          soundEngine.playKing();
          if (rushActive) {
            setRushScore((s) => s + 1);
            window.setTimeout(() => setPuzzleIdx((i) => (i + 1) % filteredPuzzles.length), 650);
          }
        } else {
          setAttempts((a) => a + 1);
          setFeedback({ type: 'err', text: t(lang, 'puzzleWrong') });
          soundEngine.playError();
        }
        setSelectedSq(null);
        return;
      }
    }

    const ownMoves = getLegalMoves(puzzleState).filter((m) => m.from === sq);
    if (ownMoves.length > 0) {
      setSelectedSq(sq);
    } else {
      setSelectedSq(null);
    }
  };

  const handleShowSolution = () => {
    if (!puzzleState || !targetMove) return;
    const applied = applyMove(puzzleState, targetMove);
    if (applied.state) setPuzzleState(applied.state);
    setSolvedIds((prev) => new Set(prev).add(currentPuzzle.id));
    setFeedback({
      type: 'ok',
      text: `${targetMove.notation} — ${currentPuzzle.explanation[lang]}`,
    });
    setHintLevel(2);
    setSelectedSq(null);
  };

  const currentLesson = LESSONS[lessonIdx];
  const lessonState = useMemo(() => loadPosition(currentLesson.diagram).state || null, [currentLesson]);
  const currentQ = RULES_QUIZ[quizIdx];

  return (
    <section className="mx-auto flex w-full max-w-[1160px] flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)]">
      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex flex-wrap gap-1 rounded-[10px] bg-[var(--bg-surface-sunken)] p-1">
          {(['puzzles', 'lessons', 'quiz', 'glossary'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-[8px] px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(
                lang,
                key === 'puzzles'
                  ? 'trainingTabPuzzles'
                  : key === 'lessons'
                  ? 'trainingTabLessons'
                  : key === 'quiz'
                  ? 'trainingTabQuiz'
                  : 'trainingTabGlossary'
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onExitTraining}
          className="rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap"
        >
          {t(lang, 'returnToLive')}
        </button>
      </div>

      {/* PUZZLES TAB */}
      {tab === 'puzzles' && puzzleState && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(280px,480px)_1fr]">
          <div>
            <Board
              state={puzzleState}
              settings={settings}
              flipped={false}
              selectedSq={selectedSq}
              partialPath={[]}
              legalMovesForSelected={legalMovesForSelected}
              capturingSquares={hintLevel >= 1 && targetMove ? [targetMove.from] : []}
              threatenedSquares={[]}
              lastMove={null}
              hintMove={hintMove}
              cursorSq={null}
              boardFocused={false}
              dimmed={false}
              shake={feedback?.type === 'err'}
              gameOver={false}
              winner={null}
              showConfetti={false}
              activeAnim={null}
              onSquareClick={handlePuzzleSquareClick}
            />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                {t(lang, 'puzzleProgress', { solved: solvedIds.size, total: PUZZLES.length })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setPuzzleIdx(getDailyPuzzleIndex());
                  }}
                  className="rounded-[8px] border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)]"
                >
                  {t(lang, 'puzzleDaily')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRushActive((a) => {
                      if (!a) {
                        setRushScore(0);
                        setRushSec(60);
                        setPuzzleIdx(0);
                      }
                      return !a;
                    });
                  }}
                  className={`rounded-[8px] px-2.5 py-1.5 text-xs font-semibold ${
                    rushActive
                      ? 'bg-[var(--accent-danger)] text-white'
                      : 'border border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  {rushActive
                    ? t(lang, 'puzzleRushScore', { score: rushScore, sec: rushSec })
                    : t(lang, 'puzzleBeatClock')}
                </button>
              </div>
            </div>

            {/* Difficulty Filter */}
            <div className="flex flex-wrap gap-1 rounded-[10px] bg-[var(--bg-surface-sunken)] p-1">
              {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setFilter(f);
                    setPuzzleIdx(0);
                  }}
                  className={`rounded-[7px] px-2.5 py-1 text-xs font-semibold capitalize ${
                    filter === f
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(
                    lang,
                    f === 'all'
                      ? 'puzzleAll'
                      : f === 'beginner'
                      ? 'puzzleBeginner'
                      : f === 'intermediate'
                      ? 'puzzleIntermediate'
                      : 'puzzleAdvanced'
                  )}
                </button>
              ))}
            </div>

            {/* Progress bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-sunken)]">
              <div
                className="h-full bg-[var(--accent-success)] transition-all duration-300"
                style={{ width: `${Math.round((solvedIds.size / PUZZLES.length) * 100)}%` }}
              />
            </div>

            <div className="rounded-[12px] bg-[var(--bg-surface-sunken)] p-4">
              <div className="text-xs text-[var(--text-muted)]">
                #{puzzleIdx + 1} / {filteredPuzzles.length} · {currentPuzzle.difficulty}
              </div>
              <h3 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                {currentPuzzle.title[lang]}
              </h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {currentPuzzle.objective[lang]}
              </p>
            </div>

            {feedback && (
              <div
                role="status"
                className={`rounded-[10px] border p-3 text-sm font-medium ${
                  feedback.type === 'ok'
                    ? 'border-emerald-500/50 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
                    : 'border-rose-500/50 bg-rose-100 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setHintLevel((h) => Math.min(2, h + 1))}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)]"
              >
                <HintIcon size={15} /> {t(lang, 'puzzleHint')}
              </button>
              <button
                type="button"
                onClick={() => loadCurrentPuzzle(currentPuzzle)}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)]"
              >
                <RestartIcon size={15} /> {t(lang, 'puzzleRetry')}
              </button>
              <button
                type="button"
                onClick={handleShowSolution}
                className={`rounded-[10px] px-3 py-2 text-xs font-semibold ${
                  attempts >= 3
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'border border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                {t(lang, 'puzzleSolution')}
              </button>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPuzzleIdx((i) => (i - 1 + filteredPuzzles.length) % filteredPuzzles.length)
                }
                className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)]"
              >
                <StepBackIcon size={14} /> {t(lang, 'puzzlePrev')}
              </button>
              <button
                type="button"
                onClick={() => setPuzzleIdx((i) => (i + 1) % filteredPuzzles.length)}
                className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
              >
                {t(lang, 'puzzleNext')} <StepForwardIcon size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LESSONS TAB */}
      {tab === 'lessons' && lessonState && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_minmax(260px,380px)_1fr]">
          <nav className="flex flex-col gap-1.5">
            {LESSONS.map((l, idx) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLessonIdx(idx)}
                className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                  idx === lessonIdx
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'bg-[var(--bg-surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{l.title[lang]}</span>
                {completedLessons.has(l.id) && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </nav>

          <div>
            <Board
              state={lessonState}
              settings={{ ...settings, showSquareNumbers: true }}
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
              highlightSquares={currentLesson.highlights}
              readOnly
              compact
            />
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-[12px] bg-[var(--bg-surface-sunken)] p-4">
            <div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {currentLesson.title[lang]}
              </h3>
              <p className="mt-1 text-sm font-medium text-[var(--accent-primary)]">
                {currentLesson.summary[lang]}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {currentLesson.body[lang]}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCompletedLessons((s) => new Set(s).add(currentLesson.id))}
                className="rounded-[10px] bg-[var(--accent-success)] px-4 py-2 text-xs font-semibold text-white"
              >
                {completedLessons.has(currentLesson.id)
                  ? t(lang, 'lessonCompleted')
                  : t(lang, 'lessonComplete')}
              </button>
              <button
                type="button"
                onClick={() => setLessonIdx((i) => (i + 1) % LESSONS.length)}
                className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
              >
                {t(lang, 'puzzleNext')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUIZ TAB */}
      {tab === 'quiz' && (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-[12px] bg-[var(--bg-surface-sunken)] p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)] tabular-nums">
            <span>
              {quizIdx + 1} / {RULES_QUIZ.length}
            </span>
            <span>{t(lang, 'quizScore', { score: quizScore, total: RULES_QUIZ.length })}</span>
          </div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">{currentQ.q[lang]}</h3>
          <div className="flex flex-col gap-2">
            {currentQ.options.map((opt, idx) => {
              const chosen = quizSelected === idx;
              const isCorrect = idx === currentQ.answerIndex;
              let style = 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]';
              if (quizSelected !== null) {
                if (isCorrect) style = 'border-emerald-500 bg-emerald-500/20 text-emerald-100';
                else if (chosen) style = 'border-rose-500 bg-rose-500/20 text-rose-100';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={quizSelected !== null}
                  onClick={() => {
                    setQuizSelected(idx);
                    if (isCorrect) {
                      setQuizScore((s) => s + 1);
                      soundEngine.playKing();
                    } else {
                      soundEngine.playError();
                    }
                  }}
                  className={`rounded-[10px] border px-4 py-3 text-left text-sm font-medium transition-colors ${style}`}
                >
                  {opt[lang]}
                </button>
              );
            })}
          </div>
          {quizSelected !== null && (
            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-secondary)]">
              <strong className="mr-2 text-[var(--text-primary)]">
                {quizSelected === currentQ.answerIndex
                  ? t(lang, 'quizCorrect')
                  : t(lang, 'quizWrong')}
              </strong>
              {currentQ.explanation[lang]}
            </div>
          )}
          <div className="flex gap-2">
            {quizIdx < RULES_QUIZ.length - 1 ? (
              <button
                type="button"
                disabled={quizSelected === null}
                onClick={() => {
                  setQuizIdx((i) => i + 1);
                  setQuizSelected(null);
                }}
                className="rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] disabled:opacity-40"
              >
                {t(lang, 'puzzleNext')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuizIdx(0);
                  setQuizScore(0);
                  setQuizSelected(null);
                }}
                className="rounded-[10px] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
              >
                {t(lang, 'quizRestart')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* GLOSSARY TAB */}
      {tab === 'glossary' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GLOSSARY.map((g) => (
            <div
              key={g.term}
              className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] p-3"
            >
              <div className="text-sm font-semibold text-[var(--accent-primary)]">{g.term}</div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {g.def[lang]}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
