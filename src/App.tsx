/**
 * Classic Checkers (Draughts) - Main Application Shell.
 * Standard American Rules - Mandatory Captures.
 * All state kept strictly in memory (zero localStorage / sessionStorage / cookies / network requests).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyzeGameMoves,
  clearTranspositionTable,
  evaluateBoard,
  resetOpeningMemory,
  shouldAiAcceptDraw,
} from './game/ai';
import { aiRunner } from './game/aiWorker';
import { soundEngine, triggerHaptic } from './game/audio';
import {
  DEFAULT_RULES_CONFIG,
  applyMove,
  checkInvariants,
  createInitialState,
  describeMove,
  deserializeState,
  getCapturedCount,
  getCapturingPieces,
  getLegalMoves,
  getPiecesCount,
  getThreatenedPieces,
  isDarkSquare,
  opposite,
  rcToIndex,
  rcToSq,
  serializeState,
  sqToRc,
} from './game/engine';
import { detectBrowserLanguage, t } from './game/i18n';
import { SelfTestSummary, runSelfTests } from './game/selfTests';
import { TUTORIAL_STEPS } from './game/trainingData';
import {
  AnalysisItem,
  CONFIG,
  DEFAULT_GAME_CONFIG,
  DEFAULT_SETTINGS,
  Difficulty,
  EngineRulesConfig,
  GameConfig,
  GameMode,
  GameState,
  Move,
  PIECE_EMPTY,
  PLAYER_BLACK,
  PLAYER_RED,
  Player,
  REASON_AGREEMENT,
  REASON_REPETITION,
  REASON_RESIGN,
  REASON_TIMEOUT,
  STATUS_DRAW,
  STATUS_PLAYING,
  STATUS_WIN,
  SessionStats,
  Settings,
  UiEventLogEntry,
} from './game/types';
import { calculateElo, computeBadges } from './game/uiState';
import { User } from 'firebase/auth';
import {
  AvatarId,
  PlayerProfileData,
  calculateMatchXp,
  computeLevelFromXp,
  createGuestProfile,
  getLevelProgress,
} from './game/progression';
import {
  clearDriveAccessToken,
  connectGoogleDrive,
  getDriveAccessToken,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  testConnection,
} from './lib/firebase';
import {
  DriveAuthError,
  DriveSavedFile,
  deleteDriveFile,
  findExistingShortcut,
  listAppDriveFiles,
  saveAppShortcutToDrive,
  saveGameBackupToDrive,
} from './lib/googleDriveService';
import {
  MatchHistoryItem,
  ensureUserAndProfile,
  fetchRecentMatches,
  recordMatchHistory,
  saveProfileProgress,
  updateProfileIdentity,
} from './lib/profileService';
import {
  EMOTE_CODES,
  EmoteCode,
  OnlineRoomData,
  RoomEmoteEntry,
  RoomMoveEntry,
  acceptOnlineDraw,
  cancelWaitingRoom,
  claimOnlineTimeout,
  createOnlineRoom,
  decodeBoard,
  encodeBoard,
  fetchMyActiveRooms,
  getMySideInRoom,
  joinOnlineRoom,
  linkRematchRoom,
  normalizeRoomCode,
  offerOrClearDraw,
  resignOnlineRoom,
  sendRoomEmote,
  submitOnlineMove,
  subscribeToRoom,
  subscribeToRoomEmotes,
  subscribeToRoomMoves,
} from './lib/onlineService';
import { AvatarBadge } from './components/AvatarBadge';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { ProfileModal, ProfileTabId } from './components/ProfileModal';
import { ActiveAnimation, Board } from './components/Board';
import {
  AnalysisDialog,
  ConfirmDialog,
  DebugOverlay,
  ExportImportDialog,
  HelpDialog,
  Modal,
  NewGameDialog,
  ReportDialog,
  SettingsDialog,
  StatsDialog,
} from './components/Dialogs';
import {
  AlertIcon,
  BrandLogo,
  ClockIcon,
  CloseIcon,
  CloudUploadIcon,
  CopyIcon,
  DrawIcon,
  ExportIcon,
  FlagIcon,
  FlipIcon,
  GamepadIcon,
  GlobeIcon,
  HelpIcon,
  HintIcon,
  ImportIcon,
  LinkIcon,
  NewGameIcon,
  PauseIcon,
  PlayIcon,
  RedoIcon,
  RestartIcon,
  SettingsIcon,
  SoundOffIcon,
  SoundOnIcon,
  StatsIcon,
  StepBackIcon,
  StepForwardIcon,
  StopIcon,
  TrainingIcon,
  UndoIcon,
} from './components/Icons';
import { KidsArcadePanel } from './components/KidsArcadePanel';
import { TrainingPanel } from './components/TrainingPanel';

type DialogId =
  | null
  | 'newGame'
  | 'settings'
  | 'stats'
  | 'help'
  | 'report'
  | 'export'
  | 'import'
  | 'analysis'
  | 'gameOver'
  | 'takeback'
  | 'profile'
  | 'online';

interface ConfirmState {
  title: string;
  message: string;
  confirmText: string;
  danger?: boolean;
  onConfirm: () => void;
}

const INITIAL_STATS: SessionStats = {
  byDifficulty: {
    easy: { wins: 0, losses: 0, draws: 0 },
    medium: { wins: 0, losses: 0, draws: 0 },
    hard: { wins: 0, losses: 0, draws: 0 },
    master: { wins: 0, losses: 0, draws: 0 },
    custom: { wins: 0, losses: 0, draws: 0 },
  },
  localGames: 0,
  gamesPlayed: 0,
  elo: CONFIG.ELO_START,
  currentStreak: 0,
  longestStreak: 0,
  lastGame: null,
};

function formatClock(ms: number, longFormat = false): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (longFormat || h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    language: detectBrowserLanguage(),
  }));
  const [gameConfig, setGameConfig] = useState<GameConfig>(DEFAULT_GAME_CONFIG);

  const rulesConfig = useMemo<EngineRulesConfig>(
    () => ({
      ...DEFAULT_RULES_CONFIG,
      variant: gameConfig.variant,
      mandatoryCapture:
        gameConfig.variant === 'casual' ? !settings.casualAllowNonCapture : true,
    }),
    [gameConfig.variant, settings.casualAllowNonCapture]
  );

  // Core game state + Undo/Redo stacks
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialState('none', DEFAULT_RULES_CONFIG)
  );
  const [historyStates, setHistoryStates] = useState<GameState[]>(() => [
    createInitialState('none', DEFAULT_RULES_CONFIG),
  ]);
  const [redoStack, setRedoStack] = useState<GameState[][]>([]);
  const [initialDiagram, setInitialDiagram] = useState<string>('');

  // Interaction & UI state
  const [flipped, setFlipped] = useState(false);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [partialPath, setPartialPath] = useState<number[]>([]);
  const [cursorSq, setCursorSq] = useState<number | null>(10);
  const [boardFocused, setBoardFocused] = useState(false);
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [aiThinking, setAiThinking] = useState(false);
  const [aiPausedAfterCancel, setAiPausedAfterCancel] = useState(false);
  const [drawOffered, setDrawOffered] = useState(false);
  const [previewMoveIndex, setPreviewMoveIndex] = useState<number | null>(null);
  const [activeAnim, setActiveAnim] = useState<ActiveAnimation | null>(null);
  const [shakeBoard, setShakeBoard] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [idleHintGlow, setIdleHintGlow] = useState(false);
  const [evalScore, setEvalScore] = useState<number>(0);

  // Clocks & Pause
  const [redClockMs, setRedClockMs] = useState(0);
  const [blackClockMs, setBlackClockMs] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [clockPaused, setClockPaused] = useState(false);
  const [pausesLeft, setPausesLeft] = useState<number>(CONFIG.MAX_PAUSES);
  const [watchPaused, setWatchPaused] = useState(false);
  const [watchSpeedMs, setWatchSpeedMs] = useState(700);
  const lowTimeAlertedRef = useRef<{ red: boolean; black: boolean }>({ red: false, black: false });
  const gameStartRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const lastTickRef = useRef<number>(0);
  const aiInFlightRef = useRef<boolean>(false);

  // Replay
  const [replayPlaying, setReplayPlaying] = useState(false);

  // Dialogs, Toasts, Stats, Logs, Debug
  const [openDialog, setOpenDialog] = useState<DialogId>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [pendingMoveForConfirm, setPendingMoveForConfirm] = useState<Move | null>(null);
  const [coachWarningMove, setCoachWarningMove] = useState<Move | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [stats, setStats] = useState<SessionStats>(INITIAL_STATS);
  const [analysisItems, setAnalysisItems] = useState<AnalysisItem[]>([]);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisRunning, setAnalysisRunning] = useState(false);
  const [debugOpen, setDebugOpen] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#debug'
  );
  const [testSummary, setTestSummary] = useState<SelfTestSummary | null>(null);
  const [aiLog, setAiLog] = useState<string[]>([]);
  const [eventLog, setEventLog] = useState<UiEventLogEntry[]>([]);
  const [errorLog, setErrorLog] = useState<string[]>([]);
  const [livePolite, setLivePolite] = useState('');
  const [liveAssertive, setLiveAssertive] = useState('');
  const [tutorialStep, setTutorialStep] = useState<number | null>(0);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);

  // Auth, Profile, Level & Online Multiplayer State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [profile, setProfile] = useState<PlayerProfileData>(() => createGuestProfile());
  const [matchHistory, setMatchHistory] = useState<MatchHistoryItem[]>([]);
  const [activeRoom, setActiveRoom] = useState<OnlineRoomData | null>(null);
  const [myRooms, setMyRooms] = useState<OnlineRoomData[]>([]);
  const [roomMoves, setRoomMoves] = useState<RoomMoveEntry[]>([]);
  const [latestEmote, setLatestEmote] = useState<RoomEmoteEntry | null>(null);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState('');
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileTabId>('overview');
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveSavedFile[]>([]);
  const lastSeenEmoteIdRef = useRef<string | null>(null);
  const multiJumpUsedRef = useRef(false);
  const lastRoomSyncMoveRef = useRef(-1);

  const historyScrollRef = useRef<HTMLDivElement>(null);
  const animTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ sq: number; time: number }>({ sq: 0, time: 0 });
  const statsRecordedRef = useRef(false);
  const eventIdRef = useRef(1);
  const lang = settings.language;

  const logEvent = useCallback((action: string, detail?: string) => {
    const now = new Date();
    const time = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    setEventLog((prev) => {
      const next = [...prev, { id: eventIdRef.current++, time, action, detail }];
      return next.length > CONFIG.MAX_UI_LOG ? next.slice(next.length - CONFIG.MAX_UI_LOG) : next;
    });
  }, []);

  const showToast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToast({ id, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 4200);
  }, []);

  const copyText = useCallback(
    async (text: string) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          showToast(t(lang, 'copied'));
          return;
        }
      } catch {
        // fall through to manual fallback
      }
      setManualCopyText(text);
      showToast(t(lang, 'copyFallback'));
    },
    [lang, showToast]
  );

  // Sync <html> lang, dir (Urdu true RTL while board keeps .board-ltr), and color theme
  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.language;
    html.dir = settings.language === 'ur' ? 'rtl' : 'ltr';
    html.classList.toggle('high-contrast', settings.highContrast);
    html.classList.toggle('reduce-effects', settings.reduceEffects);

    const prefersLight =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: light)').matches;
    const isLight =
      settings.colorMode === 'light' || (settings.colorMode === 'system' && prefersLight);
    html.classList.toggle('light-mode', isLight);
    html.classList.toggle('dark', !isLight);

    soundEngine.setMuted(!settings.soundEnabled);
    soundEngine.setVolume(settings.volume);
  }, [settings]);

  // Global error handler
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      setErrorLog((prev) => [...prev.slice(-19), event.message || 'Runtime error']);
      showToast(t(lang, 'genericErrorToast'));
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      setErrorLog((prev) => [...prev.slice(-19), String(event.reason || 'Unhandled rejection')]);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [lang, showToast]);

  // Page title & visibility handling
  useEffect(() => {
    if (gameState.status !== STATUS_PLAYING) {
      document.title = t(lang, 'appTitle');
    } else {
      const side = gameState.currentPlayer === PLAYER_RED ? t(lang, 'turnRed') : t(lang, 'turnBlack');
      document.title = `${side} - ${t(lang, 'appTitle')}`;
    }
  }, [gameState.status, gameState.currentPlayer, lang]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        soundEngine.suspendIfHidden();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Warn before accidental refresh during an active game with moves
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (gameState.status === STATUS_PLAYING && gameState.moveHistory.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [gameState.status, gameState.moveHistory.length]);

  // Cleanup worker & timers on unmount
  useEffect(() => {
    return () => {
      aiRunner.dispose();
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Firebase startup connection test & Auth readiness gate
  useEffect(() => {
    testConnection();
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Detect ?room=XXXXXX invite link in URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = new URLSearchParams(window.location.search).get('room');
    if (raw) {
      const code = normalizeRoomCode(raw);
      if (code.length === 6) {
        setPendingInviteCode(code);
        setOpenDialog('online');
      }
    }
  }, []);

  // Load player profile, match history, and recent rooms when auth changes
  useEffect(() => {
    if (!authReady) return;
    if (!authUser) {
      setProfile(createGuestProfile());
      setMatchHistory([]);
      setMyRooms([]);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const loaded = await ensureUserAndProfile(authUser);
        if (!alive) return;
        setProfile(loaded);
        const [hist, rooms] = await Promise.all([
          fetchRecentMatches(authUser.uid).catch(() => []),
          fetchMyActiveRooms(authUser.uid).catch(() => []),
        ]);
        if (!alive) return;
        setMatchHistory(hist);
        setMyRooms(rooms);
      } catch (err) {
        console.error('Failed loading profile:', err);
      }
    })();
    return () => {
      alive = false;
    };
  }, [authReady, authUser]);

  // Real-time Firestore room subscription when inside an online room
  const activeRoomCode = activeRoom?.roomCode || null;
  useEffect(() => {
    if (!authReady || !authUser || !activeRoomCode) return;

    const unsubRoom = subscribeToRoom(
      activeRoomCode,
      (room) => {
        if (!room) return;
        setActiveRoom(room);

        const mySide = getMySideInRoom(room, authUser.uid);
        if (mySide && room.status === 'playing' && gameConfig.mode === 'online') {
          setFlipped(mySide === PLAYER_BLACK);
        }

        // Sync room board state into local GameState when remote updated
        if (room.boardStr.length === 64) {
          const boardArr = decodeBoard(room.boardStr);
          const nextMoves = getLegalMoves(
            {
              board: boardArr,
              currentPlayer: room.currentPlayer,
              moveHistory: [],
              noProgressCount: room.noProgressCount,
              positionHistory: [],
              status: STATUS_PLAYING,
              winner: null,
              reason: null,
              hash: 0,
              mandatoryCapture: false,
            },
            room.currentPlayer,
            DEFAULT_RULES_CONFIG
          );
          const mandatory = nextMoves.some((m) => m.captures.length > 0);
          const mappedStatus =
            room.status === 'win'
              ? STATUS_WIN
              : room.status === 'draw'
              ? STATUS_DRAW
              : STATUS_PLAYING;

          setGameState((cur) => {
            const curEncoded = encodeBoard(cur.board);
            const changed =
              curEncoded !== room.boardStr ||
              cur.currentPlayer !== room.currentPlayer ||
              cur.status !== mappedStatus ||
              cur.winner !== (room.winner === 0 ? null : room.winner);
            if (!changed) return cur;

            lastRoomSyncMoveRef.current = room.moveCount;
            return {
              ...cur,
              board: boardArr,
              currentPlayer: room.currentPlayer,
              noProgressCount: room.noProgressCount,
              status: mappedStatus,
              winner: room.winner === 0 ? null : room.winner,
              reason: room.reason === '' ? null : room.reason,
              mandatoryCapture: mappedStatus === STATUS_PLAYING && mandatory,
            };
          });

          if (room.clockMinutes > 0) {
            setRedClockMs(room.redClockMs);
            setBlackClockMs(room.blackClockMs);
          }

          if (room.status === 'playing' && room.moveCount === 0) {
            setGameConfig((c) => ({
              ...c,
              mode: 'online',
              clockMinutes: room.clockMinutes,
              incrementSeconds: room.incrementSeconds,
            }));
            setOpenDialog((d) => (d === 'online' ? null : d));
          }

          if (room.drawOfferedBy && room.drawOfferedBy !== authUser.uid) {
            setDrawOffered(true);
          } else if (!room.drawOfferedBy) {
            setDrawOffered(false);
          }
        }
      },
      (err) => {
        showToast(err.message || t(lang, 'genericErrorToast'));
      }
    );

    const unsubMoves = subscribeToRoomMoves(activeRoomCode, (moves) => {
      setRoomMoves(moves);
      setGameState((cur) => ({
        ...cur,
        moveHistory: moves.map((m) => ({
          move: {
            from: m.from,
            to: m.to,
            path: m.path,
            captures: m.captures,
            promotes: m.promotes,
            notation: m.notation,
          },
          player: m.player,
          timestamp: Date.now(),
        })),
      }));
    });

    const unsubEmotes = subscribeToRoomEmotes(activeRoomCode, (emotes) => {
      if (emotes.length === 0) return;
      const top = emotes[0];
      if (lastSeenEmoteIdRef.current === null) {
        lastSeenEmoteIdRef.current = top.id;
        return;
      }
      if (top.id !== lastSeenEmoteIdRef.current) {
        lastSeenEmoteIdRef.current = top.id;
        setLatestEmote(top);
        window.setTimeout(() => {
          setLatestEmote((cur) => (cur?.id === top.id ? null : cur));
        }, 3800);
      }
    });

    return () => {
      unsubRoom();
      unsubMoves();
      unsubEmotes();
      lastSeenEmoteIdRef.current = null;
    };
  }, [authReady, authUser, activeRoomCode, gameConfig.mode, lang, showToast]);

  // Displayed state (live or history preview)
  const displayedState = useMemo(
    () =>
      previewMoveIndex !== null && historyStates[previewMoveIndex]
        ? historyStates[previewMoveIndex]
        : gameState,
    [previewMoveIndex, historyStates, gameState]
  );

  const pieceCounts = useMemo(() => getPiecesCount(displayedState), [displayedState]);
  const capturedCounts = useMemo(() => getCapturedCount(displayedState), [displayedState]);
  const legalMovesAll = useMemo(
    () => getLegalMoves(gameState, gameState.currentPlayer, rulesConfig),
    [gameState, rulesConfig]
  );
  const legalMovesForSelected = useMemo(
    () => (selectedSq ? legalMovesAll.filter((m) => m.from === selectedSq) : []),
    [legalMovesAll, selectedSq]
  );
  const capturingSquares = useMemo(
    () =>
      previewMoveIndex === null && gameState.status === STATUS_PLAYING
        ? getCapturingPieces(gameState, gameState.currentPlayer, rulesConfig)
        : [],
    [gameState, previewMoveIndex, rulesConfig]
  );
  const threatenedSquares = useMemo(
    () =>
      previewMoveIndex === null && settings.highlightThreats && gameState.status === STATUS_PLAYING
        ? getThreatenedPieces(gameState, gameState.currentPlayer)
        : [],
    [gameState, previewMoveIndex, settings.highlightThreats]
  );
  const lastMove = useMemo(
    () =>
      displayedState.moveHistory.length > 0
        ? displayedState.moveHistory[displayedState.moveHistory.length - 1].move
        : null,
    [displayedState.moveHistory]
  );

  const activeClockMs =
    gameState.currentPlayer === PLAYER_RED ? redClockMs : blackClockMs;

  const badges = useMemo(
    () =>
      computeBadges({
        state: gameState,
        mode: gameConfig.mode,
        aiThinking,
        clockEnabled: gameConfig.clockMinutes > 0,
        activeClockMs,
        drawOffered,
        previewMoveIndex,
      }),
    [gameState, gameConfig.mode, gameConfig.clockMinutes, aiThinking, activeClockMs, drawOffered, previewMoveIndex]
  );

  // Auto-scroll move history smoothly
  useEffect(() => {
    if (historyScrollRef.current && previewMoveIndex === null) {
      historyScrollRef.current.scrollTop = historyScrollRef.current.scrollHeight;
    }
  }, [gameState.moveHistory.length, previewMoveIndex]);

  // Idle Hint Glow after 20s inactivity
  useEffect(() => {
    setIdleHintGlow(false);
    if (
      settings.reduceEffects ||
      gameState.status !== STATUS_PLAYING ||
      aiThinking ||
      previewMoveIndex !== null ||
      gameConfig.mode === 'training' ||
      gameConfig.mode === 'games' ||
      gameConfig.mode === 'watch'
    ) {
      return;
    }
    const timer = window.setTimeout(() => setIdleHintGlow(true), 20_000);
    return () => window.clearTimeout(timer);
  }, [gameState.moveHistory.length, gameState.status, aiThinking, previewMoveIndex, gameConfig.mode, settings.reduceEffects]);

  // Clock loop (performance.now + requestAnimationFrame; stops when idle)
  useEffect(() => {
    const clockActive =
      gameConfig.clockMinutes > 0 &&
      gameState.status === STATUS_PLAYING &&
      gameState.moveHistory.length >= 1 && // First move untimed
      !clockPaused &&
      previewMoveIndex === null &&
      openDialog === null &&
      gameConfig.mode !== 'training' &&
      gameConfig.mode !== 'games' &&
      !document.hidden;

    if (!clockActive) return;

    let rafId = 0;
    lastTickRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(250, Math.max(0, now - lastTickRef.current));
      lastTickRef.current = now;

      if (gameState.currentPlayer === PLAYER_RED) {
        setRedClockMs((prev) => {
          const next = Math.max(0, prev - dt);
          if (next < 30_000 && !lowTimeAlertedRef.current.red && next > 0) {
            lowTimeAlertedRef.current.red = true;
            soundEngine.playLowTimeTick();
            setLiveAssertive(t(lang, 'badgeLowTime'));
          }
          if (next === 0) {
            if (gameConfig.mode === 'online' && activeRoom && authUser && activeRoom.status === 'playing') {
              claimOnlineTimeout(activeRoom.roomCode, PLAYER_BLACK, { redClockMs: 0, blackClockMs }).catch(() => undefined);
            } else {
              setGameState((cur) => ({
                ...cur,
                status: STATUS_WIN,
                winner: PLAYER_BLACK,
                reason: REASON_TIMEOUT,
              }));
              setOpenDialog('gameOver');
              soundEngine.playLose();
            }
          }
          return next;
        });
      } else {
        setBlackClockMs((prev) => {
          const next = Math.max(0, prev - dt);
          if (next < 30_000 && !lowTimeAlertedRef.current.black && next > 0) {
            lowTimeAlertedRef.current.black = true;
            soundEngine.playLowTimeTick();
            setLiveAssertive(t(lang, 'badgeLowTime'));
          }
          if (next === 0) {
            if (gameConfig.mode === 'online' && activeRoom && authUser && activeRoom.status === 'playing') {
              claimOnlineTimeout(activeRoom.roomCode, PLAYER_RED, { redClockMs, blackClockMs: 0 }).catch(() => undefined);
            } else {
              setGameState((cur) => ({
                ...cur,
                status: STATUS_WIN,
                winner: PLAYER_RED,
                reason: REASON_TIMEOUT,
              }));
              setOpenDialog('gameOver');
              soundEngine.playWin();
            }
          }
          return next;
        });
      }

      setElapsedSec(Math.floor((now - gameStartRef.current) / 1000));
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameConfig.clockMinutes, gameConfig.mode, gameState.status, gameState.currentPlayer, gameState.moveHistory.length, clockPaused, previewMoveIndex, openDialog, lang]);

  // Simple elapsed timer even when clock is Off
  useEffect(() => {
    if (gameState.status !== STATUS_PLAYING || gameState.moveHistory.length === 0) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((performance.now() - gameStartRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState.status, gameState.moveHistory.length]);

  // Record session stats, Elo, XP, Level, and Cloud Match History on game over
  useEffect(() => {
    if (gameState.status === STATUS_PLAYING || statsRecordedRef.current) return;
    if (gameConfig.mode === 'training' || gameConfig.mode === 'games' || gameConfig.mode === 'watch') return;
    statsRecordedRef.current = true;

    const myOnlineSide =
      gameConfig.mode === 'online' && activeRoom && authUser
        ? getMySideInRoom(activeRoom, authUser.uid)
        : null;
    const mySide: Player = myOnlineSide ?? gameConfig.humanSide;

    const resultKind: 'win' | 'loss' | 'draw' =
      gameState.status === STATUS_DRAW
        ? 'draw'
        : gameConfig.mode === 'local'
        ? 'win'
        : gameState.winner === mySide
        ? 'win'
        : 'loss';

    const resultText =
      gameState.status === STATUS_DRAW
        ? t(lang, 'drawResult')
        : gameState.winner === PLAYER_RED
        ? t(lang, 'redWins')
        : t(lang, 'blackWins');

    // Update session stats
    setStats((prev) => {
      const next = {
        ...prev,
        byDifficulty: { ...prev.byDifficulty },
        gamesPlayed: prev.gamesPlayed + 1,
        lastGame: {
          moves: gameState.moveHistory.length,
          durationSec: elapsedSec,
          result: resultText,
        },
      };

      if (gameConfig.mode === 'local') {
        next.localGames += 1;
        return next;
      }

      if (gameConfig.mode === 'online' && activeRoom) {
        const oppElo =
          authUser?.uid === activeRoom.hostUid
            ? activeRoom.guestElo || 1200
            : activeRoom.hostElo || 1200;
        const score: 1 | 0.5 | 0 = resultKind === 'win' ? 1 : resultKind === 'draw' ? 0.5 : 0;
        next.elo = calculateElo(prev.elo, oppElo, score, CONFIG.ELO_K);
        if (resultKind === 'win') {
          next.currentStreak += 1;
          next.longestStreak = Math.max(next.longestStreak, next.currentStreak);
        } else {
          next.currentStreak = 0;
        }
        return next;
      }

      const diff = gameConfig.difficulty;
      const entry = { ...next.byDifficulty[diff] };
      const score: 1 | 0.5 | 0 = resultKind === 'win' ? 1 : resultKind === 'draw' ? 0.5 : 0;
      if (resultKind === 'draw') {
        entry.draws += 1;
        next.currentStreak = 0;
      } else if (resultKind === 'win') {
        entry.wins += 1;
        next.currentStreak += 1;
        next.longestStreak = Math.max(next.longestStreak, next.currentStreak);
      } else {
        entry.losses += 1;
        next.currentStreak = 0;
      }
      next.byDifficulty[diff] = entry;
      next.elo = calculateElo(prev.elo, CONFIG.ELO_RATINGS[diff], score, CONFIG.ELO_K);
      return next;
    });

    // Update Profile XP, Level, Achievements, and Firestore History
    const xpEarned = calculateMatchXp({
      mode: gameConfig.mode === 'online' ? 'online' : gameConfig.mode === 'local' ? 'local' : 'ai',
      result: resultKind,
      difficulty: gameConfig.difficulty,
      movesCount: gameState.moveHistory.length,
    });

    const oppName =
      gameConfig.mode === 'online' && activeRoom
        ? authUser?.uid === activeRoom.hostUid
          ? activeRoom.guestName || 'Friend'
          : activeRoom.hostName || 'Friend'
        : gameConfig.mode === 'local'
        ? t(lang, 'modeLocal')
        : `${t(lang, 'computer')} (${gameConfig.difficulty})`;

    const oppElo =
      gameConfig.mode === 'online' && activeRoom
        ? authUser?.uid === activeRoom.hostUid
          ? activeRoom.guestElo || 1200
          : activeRoom.hostElo || 1200
        : CONFIG.ELO_RATINGS[gameConfig.difficulty];

    const scoreNum: 1 | 0.5 | 0 = resultKind === 'win' ? 1 : resultKind === 'draw' ? 0.5 : 0;
    const prevLevel = profile.level;
    const nextXp = profile.xp + xpEarned;
    const nextLevel = computeLevelFromXp(nextXp);
    const nextElo =
      gameConfig.mode === 'local'
        ? profile.elo
        : Math.max(100, Math.min(4000, calculateElo(profile.elo, oppElo, scoreNum, CONFIG.ELO_K)));
    const eloDelta = nextElo - profile.elo;

    const nextProfile: PlayerProfileData = {
      ...profile,
      xp: nextXp,
      level: nextLevel,
      elo: nextElo,
      gamesPlayed: profile.gamesPlayed + 1,
      wins: profile.wins + (resultKind === 'win' ? 1 : 0),
      losses: profile.losses + (resultKind === 'loss' ? 1 : 0),
      draws: profile.draws + (resultKind === 'draw' ? 1 : 0),
      onlineWins: profile.onlineWins + (gameConfig.mode === 'online' && resultKind === 'win' ? 1 : 0),
      onlineLosses: profile.onlineLosses + (gameConfig.mode === 'online' && resultKind === 'loss' ? 1 : 0),
      onlineDraws: profile.onlineDraws + (gameConfig.mode === 'online' && resultKind === 'draw' ? 1 : 0),
      currentStreak: resultKind === 'win' ? profile.currentStreak + 1 : 0,
      longestStreak:
        resultKind === 'win'
          ? Math.max(profile.longestStreak, profile.currentStreak + 1)
          : profile.longestStreak,
      beatExpert:
        profile.beatExpert ||
        (gameConfig.mode === 'ai' &&
          resultKind === 'win' &&
          (gameConfig.difficulty === 'hard' || gameConfig.difficulty === 'master')),
      multiJumpWin: profile.multiJumpWin || multiJumpUsedRef.current,
    };

    setProfile(nextProfile);

    if (nextLevel > prevLevel) {
      const rankInfo = getLevelProgress(nextXp).rank;
      showToast(t(lang, 'levelUpToast', { level: nextLevel, rank: t(lang, `rank_${rankInfo.id}`) }));
    } else if (xpEarned > 0) {
      showToast(t(lang, 'xpEarnedToast', { xp: xpEarned }));
    }

    if (authUser) {
      saveProfileProgress(authUser.uid, nextProfile).catch(() => undefined);
      recordMatchHistory(authUser.uid, {
        mode: gameConfig.mode === 'online' ? 'online' : gameConfig.mode === 'local' ? 'local' : 'ai',
        result: resultKind,
        opponentName: oppName,
        movesCount: gameState.moveHistory.length,
        xpEarned,
        eloDelta,
      })
        .then(() => fetchRecentMatches(authUser.uid))
        .then((hist) => setMatchHistory(hist))
        .catch(() => undefined);
    }

    if (gameState.status === STATUS_WIN && (gameConfig.mode === 'local' || gameState.winner === mySide)) {
      if (!settings.reduceEffects) {
        setShowConfetti(true);
        window.setTimeout(() => setShowConfetti(false), 3000);
      }
      soundEngine.playWin();
    } else if (gameState.status === STATUS_DRAW) {
      soundEngine.playDraw();
    } else {
      soundEngine.playLose();
    }
    setLiveAssertive(resultText);
    setOpenDialog('gameOver');
  }, [gameState.status, gameState.winner, gameState.moveHistory.length, gameConfig.mode, gameConfig.difficulty, gameConfig.humanSide, elapsedSec, lang, settings.reduceEffects, activeRoom, authUser, profile, showToast]);

  // Core move finalizer (runs invariants, updates clocks/increment, history, eval bar)
  const commitMoveState = useCallback(
    (baseState: GameState, move: Move, isAiMove = false) => {
      const res = applyMove(baseState, move, rulesConfig, Date.now());
      if (!res.state) {
        soundEngine.playError();
        triggerHaptic('error', settings.reduceEffects);
        showToast(t(lang, 'invalidMoveToast'));
        return;
      }
      const next = res.state;
      const errs = checkInvariants(next);
      if (errs.length > 0) {
        setErrorLog((prev) => [...prev.slice(-19), `Invariant: ${errs.join('; ')}`]);
        showToast(t(lang, 'invariantErrorToast'));
      }

      // Track multi-jump achievement progress
      if (!isAiMove && move.captures.length >= 2) {
        multiJumpUsedRef.current = true;
      }

      // Fischer increment
      let nextRedClock = redClockMs;
      let nextBlackClock = blackClockMs;
      if (gameConfig.clockMinutes > 0 && gameConfig.incrementSeconds > 0 && baseState.moveHistory.length >= 1) {
        const incMs = gameConfig.incrementSeconds * 1000;
        if (baseState.currentPlayer === PLAYER_RED) {
          nextRedClock += incMs;
          setRedClockMs(nextRedClock);
        } else {
          nextBlackClock += incMs;
          setBlackClockMs(nextBlackClock);
        }
      }

      setGameState(next);
      setHistoryStates((prev) => [...prev, next]);
      setRedoStack([]);
      setSelectedSq(null);
      setPartialPath([]);
      setHintMove(null);
      setDrawOffered(false);
      setPreviewMoveIndex(null);

      // Update eval score (from Red perspective)
      const rawEval = evaluateBoard(next.board, PLAYER_RED, rulesConfig);
      setEvalScore(rawEval);

      // Sync move to Firestore atomically in online multiplayer mode
      if (gameConfig.mode === 'online' && activeRoom && authUser && !isAiMove) {
        submitOnlineMove(activeRoom, authUser.uid, move, next, {
          redClockMs: nextRedClock,
          blackClockMs: nextBlackClock,
        }).catch((err) => {
          showToast(err instanceof Error ? err.message : t(lang, 'genericErrorToast'));
        });
      }

      // Auto-flip in 2P mode if enabled
      if (gameConfig.mode === 'local' && settings.autoFlip && next.status === STATUS_PLAYING) {
        setFlipped(next.currentPlayer === PLAYER_BLACK);
      }

      // Audio & Haptics
      if (move.promotes) {
        soundEngine.playKing();
        triggerHaptic('king', settings.reduceEffects);
      } else if (move.captures.length > 0) {
        soundEngine.playCapture(move.captures.length);
        triggerHaptic('capture', settings.reduceEffects);
      } else {
        soundEngine.playMove();
        triggerHaptic('move', settings.reduceEffects);
      }

      setLivePolite(describeMove(move, baseState.currentPlayer));
      logEvent(isAiMove ? 'AI_MOVE' : 'USER_MOVE', move.notation);
    },
    [rulesConfig, gameConfig.clockMinutes, gameConfig.incrementSeconds, gameConfig.mode, redClockMs, blackClockMs, activeRoom, authUser, settings.autoFlip, settings.reduceEffects, lang, showToast, logEvent]
  );

  // Smooth hop-by-hop piece slide animation
  const playMoveWithAnimation = useCallback(
    (baseState: GameState, move: Move, isAiMove = false) => {
      const hopMs =
        settings.reduceEffects || settings.lowPowerMode
          ? 0
          : CONFIG.ANIM_DURATION_MS[settings.animSpeed];

      if (hopMs === 0 || (typeof document !== 'undefined' && document.hidden)) {
        commitMoveState(baseState, move, isAiMove);
        return;
      }

      const fromRc = sqToRc(move.from);
      const pieceCode = baseState.board[rcToIndex(fromRc.r, fromRc.c)];
      const capturedSoFar = new Set<number>();

      setSelectedSq(null);
      setPartialPath([]);
      setHintMove(null);

      const stepHop = (hopIndex: number) => {
        if (hopIndex > 0 && move.captures[hopIndex - 1]) {
          capturedSoFar.add(move.captures[hopIndex - 1]);
        }
        setActiveAnim({
          move,
          hopIndex,
          pieceCode,
          capturedSoFar: new Set(capturedSoFar),
          finished: false,
        });

        if (hopIndex >= move.path.length - 1) {
          animTimerRef.current = window.setTimeout(() => {
            animTimerRef.current = null;
            setActiveAnim(null);
            commitMoveState(baseState, move, isAiMove);
          }, hopMs);
        } else {
          animTimerRef.current = window.setTimeout(() => stepHop(hopIndex + 1), hopMs);
        }
      };

      stepHop(1);
    },
    [settings.reduceEffects, settings.lowPowerMode, settings.animSpeed, commitMoveState]
  );

  const skipActiveAnimation = useCallback(() => {
    if (!activeAnim) return;
    if (animTimerRef.current) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    const mv = activeAnim.move;
    setActiveAnim(null);
    commitMoveState(gameState, mv);
  }, [activeAnim, gameState, commitMoveState]);

  // Reset helper (New Game / Restart / Mode switch)
  const startNewGame = useCallback(
    (cfg: GameConfig) => {
      aiRunner.cancel();
      if (animTimerRef.current) {
        window.clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      clearTranspositionTable();
      resetOpeningMemory();

      const nextRules: EngineRulesConfig = {
        ...DEFAULT_RULES_CONFIG,
        variant: cfg.variant,
        mandatoryCapture: cfg.variant === 'casual' ? !settings.casualAllowNonCapture : true,
      };
      const fresh = createInitialState(cfg.handicap, nextRules);

      setGameConfig(cfg);
      setGameState(fresh);
      setHistoryStates([fresh]);
      setRedoStack([]);
      setInitialDiagram('');
      setFlipped(cfg.mode === 'ai' && cfg.humanSide === PLAYER_BLACK);
      setSelectedSq(null);
      setPartialPath([]);
      setHintMove(null);
      setHintsUsed(0);
      aiInFlightRef.current = false;
      setAiThinking(false);
      setAiPausedAfterCancel(false);
      setDrawOffered(false);
      setPreviewMoveIndex(null);
      setActiveAnim(null);
      setShowConfetti(false);
      setEvalScore(0);
      setReplayPlaying(false);
      setWatchPaused(false);
      setClockPaused(false);
      setPausesLeft(CONFIG.MAX_PAUSES);
      lowTimeAlertedRef.current = { red: false, black: false };
      statsRecordedRef.current = false;
      multiJumpUsedRef.current = false;
      if (cfg.mode !== 'online') {
        setActiveRoom(null);
        setRoomMoves([]);
      }
      gameStartRef.current = performance.now();
      setElapsedSec(0);
      const clockMs = cfg.clockMinutes * 60_000;
      setRedClockMs(clockMs);
      setBlackClockMs(clockMs);
      setOpenDialog(null);
      setConfirmState(null);
      logEvent('NEW_GAME', `mode=${cfg.mode} diff=${cfg.difficulty}`);
    },
    [settings.casualAllowNonCapture, logEvent]
  );

  // Auth, Profile, and Online Room Action Handlers
  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    try {
      const user = await signInWithGoogle();
      const loaded = await ensureUserAndProfile(user);
      setProfile(loaded);
      if (getDriveAccessToken()) {
        setDriveConnected(true);
        setDriveError(null);
      }
      showToast(t(lang, 'signedInWelcome', { name: loaded.displayName }));
    } catch (err) {
      console.error('Sign-in failed:', err);
      showToast(t(lang, 'authErrorToast'));
    } finally {
      setAuthBusy(false);
    }
  }, [lang, showToast]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      setActiveRoom(null);
      setRoomMoves([]);
      setDriveConnected(false);
      setDriveFiles([]);
      setDriveError(null);
      setOpenDialog(null);
      showToast(t(lang, 'signedOutToast'));
    } finally {
      setAuthBusy(false);
    }
  }, [lang, showToast]);

  const handleRefreshDriveFiles = useCallback(async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setDriveConnected(false);
      return;
    }
    setDriveLoading(true);
    setDriveError(null);
    try {
      const files = await listAppDriveFiles(token);
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveConnected(false);
      }
      setDriveError(err instanceof Error ? err.message : String(err));
    } finally {
      setDriveLoading(false);
    }
  }, []);

  const handleConnectDrive = useCallback(async () => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      const { user } = await connectGoogleDrive();
      const loaded = await ensureUserAndProfile(user);
      setProfile(loaded);
      setDriveConnected(true);
      await handleRefreshDriveFiles();
    } catch (err) {
      console.error('Google Drive connect failed:', err);
      setDriveError(t(lang, 'driveAuthCancelled'));
    } finally {
      setDriveBusy(false);
    }
  }, [lang, handleRefreshDriveFiles]);

  const handleSaveDriveShortcut = useCallback(async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setDriveConnected(false);
      return;
    }
    const launchUrl =
      typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? window.location.origin
        : 'https://ais-pre-xmmewui3d3pqvyt6ffzmx4-125193991332.asia-southeast1.run.app';
    setDriveBusy(true);
    setDriveError(null);
    try {
      const existing = await findExistingShortcut(token);
      if (existing) {
        setDriveBusy(false);
        setConfirmState({
          title: t(lang, 'driveConfirmUpdateShortcutTitle'),
          message: t(lang, 'driveConfirmUpdateShortcutMsg'),
          confirmText: t(lang, 'driveUpdateBtn'),
          onConfirm: async () => {
            const activeToken = getDriveAccessToken();
            if (!activeToken) {
              setDriveConnected(false);
              return;
            }
            setDriveBusy(true);
            try {
              await saveAppShortcutToDrive(activeToken, launchUrl, profile.displayName, existing.id);
              showToast(t(lang, 'driveShortcutSavedToast'));
              await handleRefreshDriveFiles();
            } catch (err) {
              if (err instanceof DriveAuthError) {
                clearDriveAccessToken();
                setDriveConnected(false);
              }
              setDriveError(err instanceof Error ? err.message : String(err));
            } finally {
              setDriveBusy(false);
            }
          },
        });
        return;
      }
      await saveAppShortcutToDrive(token, launchUrl, profile.displayName);
      showToast(t(lang, 'driveShortcutSavedToast'));
      await handleRefreshDriveFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveConnected(false);
      }
      setDriveError(err instanceof Error ? err.message : String(err));
    } finally {
      setDriveBusy(false);
    }
  }, [lang, profile.displayName, showToast, handleRefreshDriveFiles]);

  const handleSaveDriveBackup = useCallback(async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setDriveConnected(false);
      return;
    }
    setDriveBusy(true);
    setDriveError(null);
    try {
      const payload = {
        app: 'Classic Checkers (Draughts)',
        version: 1,
        savedAt: new Date().toISOString(),
        profile: {
          displayName: profile.displayName,
          avatarId: profile.avatarId,
          bio: profile.bio,
          xp: profile.xp,
          level: profile.level,
          elo: profile.elo,
          gamesPlayed: profile.gamesPlayed,
          wins: profile.wins,
          losses: profile.losses,
          draws: profile.draws,
          longestStreak: profile.longestStreak,
        },
        settings,
        match: {
          mode: gameConfig.mode,
          variant: gameConfig.variant,
          difficulty: gameConfig.difficulty,
          currentPlayer: gameState.currentPlayer,
          status: gameState.status,
          moveCount: gameState.moveHistory.length,
          moves: gameState.moveHistory.map((m) => m.move.notation),
          board: Array.from(gameState.board),
        },
      };
      await saveGameBackupToDrive(token, payload);
      showToast(t(lang, 'driveBackupSavedToast'));
      await handleRefreshDriveFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveConnected(false);
      }
      setDriveError(err instanceof Error ? err.message : String(err));
    } finally {
      setDriveBusy(false);
    }
  }, [lang, profile, settings, gameConfig, gameState, showToast, handleRefreshDriveFiles]);

  const handleDeleteDriveFile = useCallback(
    (file: DriveSavedFile) => {
      setConfirmState({
        title: t(lang, 'driveConfirmDeleteTitle'),
        message: t(lang, 'driveConfirmDeleteMsg', { name: file.name }),
        confirmText: t(lang, 'driveDeleteFile'),
        onConfirm: async () => {
          const token = getDriveAccessToken();
          if (!token) {
            setDriveConnected(false);
            return;
          }
          setDriveBusy(true);
          setDriveError(null);
          try {
            await deleteDriveFile(token, file.id);
            showToast(t(lang, 'driveFileDeletedToast'));
            await handleRefreshDriveFiles();
          } catch (err) {
            if (err instanceof DriveAuthError) {
              clearDriveAccessToken();
              setDriveConnected(false);
            }
            setDriveError(err instanceof Error ? err.message : String(err));
          } finally {
            setDriveBusy(false);
          }
        },
      });
    },
    [lang, showToast, handleRefreshDriveFiles]
  );

  const handleSaveProfile = useCallback(
    async (patch: { displayName: string; avatarId: AvatarId; bio: string }) => {
      if (authUser) {
        const clean = await updateProfileIdentity(authUser.uid, patch);
        setProfile((p) => ({ ...p, ...clean }));
      } else {
        setProfile((p) => ({ ...p, ...patch }));
      }
      showToast(t(lang, 'profileSaved'));
    },
    [authUser, lang, showToast]
  );

  const handleEarnMiniGameXp = useCallback(
    (amount: number, gameLabel: string) => {
      if (amount <= 0) return;
      const safeXp = Math.min(250, Math.round(amount));
      const prevLevel = profile.level;
      const nextXp = profile.xp + safeXp;
      const nextLevel = computeLevelFromXp(nextXp);
      const nextProfile: PlayerProfileData = {
        ...profile,
        xp: nextXp,
        level: nextLevel,
      };
      setProfile(nextProfile);
      if (nextLevel > prevLevel) {
        const rankInfo = getLevelProgress(nextXp).rank;
        showToast(t(lang, 'levelUpToast', { level: nextLevel, rank: t(lang, `rank_${rankInfo.id}`) }));
      } else {
        showToast(t(lang, 'arcadeXpToast', { n: safeXp, game: gameLabel }));
      }
      if (authUser) {
        saveProfileProgress(authUser.uid, nextProfile).catch(() => undefined);
      }
    },
    [authUser, lang, profile, showToast]
  );

  const openOnlineRoomOnBoard = useCallback((room: OnlineRoomData) => {
    if (!authUser) return;
    const mySide = getMySideInRoom(room, authUser.uid) ?? PLAYER_RED;
    const boardArr = decodeBoard(room.boardStr);
    const rules = DEFAULT_RULES_CONFIG;
    const mappedStatus =
      room.status === 'win' ? STATUS_WIN : room.status === 'draw' ? STATUS_DRAW : STATUS_PLAYING;
    const nextState: GameState = {
      board: boardArr,
      currentPlayer: room.currentPlayer,
      moveHistory: [],
      noProgressCount: room.noProgressCount,
      positionHistory: [],
      status: mappedStatus,
      winner: room.winner === 0 ? null : room.winner,
      reason: room.reason === '' ? null : room.reason,
      hash: 0,
      mandatoryCapture: false,
    };
    const legal = getLegalMoves(nextState, nextState.currentPlayer, rules);
    nextState.mandatoryCapture = mappedStatus === STATUS_PLAYING && legal.some((m) => m.captures.length > 0);

    setActiveRoom(room);
    setGameConfig((c) => ({
      ...c,
      mode: 'online',
      humanSide: mySide,
      clockMinutes: room.clockMinutes,
      incrementSeconds: room.incrementSeconds,
      variant: 'american',
    }));
    setGameState(nextState);
    setHistoryStates([nextState]);
    setRedoStack([]);
    setFlipped(mySide === PLAYER_BLACK);
    setRedClockMs(room.redClockMs);
    setBlackClockMs(room.blackClockMs);
    setSelectedSq(null);
    setPartialPath([]);
    setHintMove(null);
    statsRecordedRef.current = room.status === 'win' || room.status === 'draw';
    multiJumpUsedRef.current = false;
    setPreviewMoveIndex(null);
    if (room.status === 'playing' || room.status === 'win' || room.status === 'draw') {
      setOpenDialog(null);
    }
    if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [authUser]);

  const handleCreateOnlineRoom = useCallback(
    async (opts: { hostSide: Player; clockMinutes: 0 | 3 | 5 | 10; incrementSeconds: 0 | 2 | 5 }) => {
      if (!authUser) {
        showToast(t(lang, 'signInRequiredToast'));
        return;
      }
      setOnlineBusy(true);
      setOnlineError(null);
      try {
        const fresh = createInitialState('none', DEFAULT_RULES_CONFIG);
        const room = await createOnlineRoom(profile, fresh, opts);
        setActiveRoom(room);
        const rooms = await fetchMyActiveRooms(authUser.uid).catch(() => [room]);
        setMyRooms(rooms);
        return;
      } catch (err) {
        setOnlineError(err instanceof Error ? err.message : t(lang, 'genericErrorToast'));
      } finally {
        setOnlineBusy(false);
      }
    },
    [authUser, profile, lang, showToast]
  );

  const handleJoinOnlineRoom = useCallback(
    async (code: string) => {
      if (!authUser) {
        showToast(t(lang, 'signInRequiredToast'));
        return;
      }
      setOnlineBusy(true);
      setOnlineError(null);
      try {
        const res = await joinOnlineRoom(code, profile);
        if (!res.room) {
          setOnlineError(t(lang, res.errorKey || 'onlineRoomNotFound'));
          return;
        }
        openOnlineRoomOnBoard(res.room);
        setPendingInviteCode('');
      } catch (err) {
        setOnlineError(err instanceof Error ? err.message : t(lang, 'genericErrorToast'));
      } finally {
        setOnlineBusy(false);
      }
    },
    [authUser, profile, openOnlineRoomOnBoard, lang, showToast]
  );

  const handleOnlineRematch = useCallback(async () => {
    if (!authUser || !activeRoom) return;
    if (activeRoom.rematchRoomCode) {
      await handleJoinOnlineRoom(activeRoom.rematchRoomCode);
      return;
    }
    setOnlineBusy(true);
    try {
      const prevSide = getMySideInRoom(activeRoom, authUser.uid) ?? PLAYER_RED;
      const fresh = createInitialState('none', DEFAULT_RULES_CONFIG);
      const nextRoom = await createOnlineRoom(profile, fresh, {
        hostSide: opposite(prevSide),
        clockMinutes: activeRoom.clockMinutes,
        incrementSeconds: activeRoom.incrementSeconds,
      });
      await linkRematchRoom(activeRoom.roomCode, nextRoom.roomCode);
      setActiveRoom(nextRoom);
      setOpenDialog('online');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t(lang, 'genericErrorToast'));
    } finally {
      setOnlineBusy(false);
    }
  }, [authUser, activeRoom, profile, handleJoinOnlineRoom, lang, showToast]);

  // Trigger AI turn (Vs Computer or Watch AI vs AI)
  // Uses aiInFlightRef instead of aiThinking state in deps so setAiThinking(true) never self-cancels.
  useEffect(() => {
    const isAiTurn =
      gameState.status === STATUS_PLAYING &&
      !activeAnim &&
      !aiPausedAfterCancel &&
      previewMoveIndex === null &&
      openDialog === null &&
      ((gameConfig.mode === 'ai' && gameState.currentPlayer !== gameConfig.humanSide) ||
        (gameConfig.mode === 'watch' && !watchPaused));

    if (!isAiTurn) {
      if (aiInFlightRef.current) {
        aiRunner.cancel();
        aiInFlightRef.current = false;
        setAiThinking(false);
      }
      return;
    }

    if (aiInFlightRef.current) return;
    aiInFlightRef.current = true;
    setAiThinking(true);

    let cancelled = false;
    let delayTimer: number | null = null;
    const diff =
      gameConfig.mode === 'watch' && gameState.currentPlayer === PLAYER_BLACK
        ? gameConfig.watchBlackDifficulty
        : gameConfig.difficulty;

    const minDelay =
      gameConfig.mode === 'watch'
        ? watchSpeedMs
        : CONFIG.AI_DELAY_MIN_MS + Math.random() * (CONFIG.AI_DELAY_MAX_MS - CONFIG.AI_DELAY_MIN_MS);

    const startMs = performance.now();

    aiRunner
      .requestMove(gameState, {
        difficulty: diff,
        customDepth: settings.customDepth,
        rules: rulesConfig,
        lowPowerMode: settings.lowPowerMode,
      })
      .then((res) => {
        if (cancelled) {
          aiInFlightRef.current = false;
          setAiThinking(false);
          return;
        }
        if (!res || !res.move) {
          aiInFlightRef.current = false;
          setAiThinking(false);
          return;
        }
        const wait = Math.max(0, minDelay - (performance.now() - startMs));
        delayTimer = window.setTimeout(() => {
          delayTimer = null;
          aiInFlightRef.current = false;
          setAiThinking(false);
          if (cancelled) return;
          const nps = res.elapsedMs > 0 ? Math.round((res.nodes / res.elapsedMs) * 1000) : res.nodes;
          setAiLog((prev) => [
            ...prev.slice(-19),
            `[${diff}] d=${res.depth} score=${res.score} nodes=${res.nodes} (${nps}/s) ${res.elapsedMs}ms ${res.source} PV:${res.pv.slice(0, 4).join(' ')}`,
          ]);
          playMoveWithAnimation(gameState, res.move!, true);
        }, wait);
      });

    return () => {
      cancelled = true;
      if (delayTimer !== null) {
        window.clearTimeout(delayTimer);
        delayTimer = null;
      }
      if (aiInFlightRef.current) {
        aiRunner.cancel();
        aiInFlightRef.current = false;
      }
    };
  }, [
    gameState,
    activeAnim,
    aiPausedAfterCancel,
    previewMoveIndex,
    openDialog,
    gameConfig.mode,
    gameConfig.humanSide,
    gameConfig.difficulty,
    gameConfig.watchBlackDifficulty,
    watchPaused,
    watchSpeedMs,
    settings.customDepth,
    settings.lowPowerMode,
    rulesConfig,
    playMoveWithAnimation,
  ]);

  // Optional auto-play forced single legal move for human
  useEffect(() => {
    if (
      !settings.autoPlayForced ||
      gameConfig.mode === 'training' ||
      gameConfig.mode === 'games' ||
      gameConfig.mode === 'watch' ||
      gameState.status !== STATUS_PLAYING ||
      aiThinking ||
      activeAnim ||
      previewMoveIndex !== null ||
      openDialog !== null ||
      (gameConfig.mode === 'ai' && gameState.currentPlayer !== gameConfig.humanSide)
    ) {
      return;
    }
    if (legalMovesAll.length === 1) {
      const id = window.setTimeout(() => {
        playMoveWithAnimation(gameState, legalMovesAll[0]);
      }, 600);
      return () => window.clearTimeout(id);
    }
  }, [settings.autoPlayForced, gameConfig.mode, gameConfig.humanSide, gameState, legalMovesAll, aiThinking, activeAnim, previewMoveIndex, openDialog, playMoveWithAnimation]);

  // Replay auto-play loop
  useEffect(() => {
    if (!replayPlaying || previewMoveIndex === null) return;
    if (previewMoveIndex >= historyStates.length - 1) {
      setReplayPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setPreviewMoveIndex((p) => (p === null ? null : Math.min(historyStates.length - 1, p + 1)));
    }, 850);
    return () => window.clearTimeout(id);
  }, [replayPlaying, previewMoveIndex, historyStates.length]);

  // Attempt executing a player move (with optional Coach warning or Confirm-every-move)
  const requestPlayerMove = useCallback(
    (move: Move) => {
      if (settings.confirmEveryMove) {
        setPendingMoveForConfirm(move);
        return;
      }
      if (settings.coachMode && move.captures.length === 0) {
        const applied = applyMove(gameState, move, rulesConfig);
        if (applied.state) {
          const evalNow = evaluateBoard(gameState.board, gameState.currentPlayer, rulesConfig);
          const evalAfter = -evaluateBoard(applied.state.board, applied.state.currentPlayer, rulesConfig);
          if (evalNow - evalAfter >= 90) {
            setCoachWarningMove(move);
            return;
          }
        }
      }
      playMoveWithAnimation(gameState, move);
    },
    [settings.confirmEveryMove, settings.coachMode, gameState, rulesConfig, playMoveWithAnimation]
  );

  // Handle square clicks (with multi-jump hop-by-hop selection & anti-ghost-tap debounce)
  const handleSquareClick = useCallback(
    (sq: number) => {
      soundEngine.unlock();
      if (activeAnim || aiThinking || previewMoveIndex !== null || openDialog !== null) return;
      if (gameState.status !== STATUS_PLAYING) return;
      if (gameConfig.mode === 'watch') return;
      if (gameConfig.mode === 'ai' && gameState.currentPlayer !== gameConfig.humanSide) return;
      if (gameConfig.mode === 'online') {
        const myOnlineSide = activeRoom && authUser ? getMySideInRoom(activeRoom, authUser.uid) : null;
        if (!activeRoom || activeRoom.status !== 'playing' || !myOnlineSide || gameState.currentPlayer !== myOnlineSide) {
          return;
        }
      }

      const now = performance.now();
      if (lastTapRef.current.sq === sq && now - lastTapRef.current.time < 90) return;
      lastTapRef.current = { sq, time: now };

      setAiPausedAfterCancel(false);

      // If mid-chain multi-jump, only allow next valid hop from partial path
      if (partialPath.length > 0 && selectedSq !== null) {
        const hopIdx = partialPath.length;
        const matching = legalMovesForSelected.filter((m) => {
          for (let i = 0; i < partialPath.length; i++) {
            if (m.path[i] !== partialPath[i]) return false;
          }
          return m.path[hopIdx] === sq;
        });

        if (matching.length === 1 && matching[0].path.length - 1 === hopIdx) {
          requestPlayerMove(matching[0]);
          return;
        }
        if (matching.length >= 1) {
          setPartialPath([...partialPath, sq]);
          return;
        }
        setShakeBoard(true);
        soundEngine.playError();
        window.setTimeout(() => setShakeBoard(false), 260);
        return;
      }

      // Clicking a legal target square of the selected piece
      if (selectedSq !== null) {
        if (selectedSq === sq) {
          if (!settings.stickySelection) {
            setSelectedSq(null);
            setPartialPath([]);
          }
          return;
        }

        const nextHopMatches = legalMovesForSelected.filter((m) => m.path[1] === sq);
        if (nextHopMatches.length > 0) {
          if (nextHopMatches.length === 1 && nextHopMatches[0].path.length === 2) {
            requestPlayerMove(nextHopMatches[0]);
            return;
          }
          // Multi-jump hop-by-hop step
          setPartialPath([selectedSq, sq]);
          return;
        }

        // Direct click on final square of a multi-jump
        const endMatches = legalMovesForSelected.filter((m) => m.to === sq);
        if (endMatches.length >= 1) {
          requestPlayerMove(endMatches[0]);
          return;
        }
      }

      // Selecting a piece belonging to current player
      const ownMoves = legalMovesAll.filter((m) => m.from === sq);
      if (ownMoves.length > 0) {
        setSelectedSq(sq);
        setPartialPath([]);
        setCursorSq(sq);
        logEvent('SELECT', String(sq));
        return;
      }

      // Feedback when tapping invalid piece (e.g. non-capturing piece when capture is forced)
      const rc = sqToRc(sq);
      const code = gameState.board[rcToIndex(rc.r, rc.c)];
      if (code !== PIECE_EMPTY) {
        setShakeBoard(true);
        soundEngine.playError();
        triggerHaptic('error', settings.reduceEffects);
        if (gameState.mandatoryCapture) {
          showToast(t(lang, 'mustCaptureToast'));
        } else {
          showToast(t(lang, 'invalidMoveToast'));
        }
        window.setTimeout(() => setShakeBoard(false), 260);
      } else {
        setSelectedSq(null);
        setPartialPath([]);
      }
    },
    [
      activeAnim,
      aiThinking,
      previewMoveIndex,
      openDialog,
      gameState,
      gameConfig.mode,
      gameConfig.humanSide,
      partialPath,
      selectedSq,
      legalMovesForSelected,
      legalMovesAll,
      settings.stickySelection,
      settings.reduceEffects,
      lang,
      showToast,
      logEvent,
      requestPlayerMove,
    ]
  );

  // Actions
  const canUndo =
    gameConfig.mode !== 'online' &&
    historyStates.length > 1 &&
    !aiThinking &&
    !activeAnim &&
    previewMoveIndex === null;
  const canRedo =
    gameConfig.mode !== 'online' &&
    redoStack.length > 0 &&
    !aiThinking &&
    !activeAnim &&
    previewMoveIndex === null;
  const canHint =
    gameConfig.mode !== 'online' &&
    gameState.status === STATUS_PLAYING &&
    !aiThinking &&
    !activeAnim &&
    previewMoveIndex === null &&
    (settings.hintLimit === 0 || hintsUsed < settings.hintLimit);

  const performUndo = useCallback(() => {
    if (historyStates.length <= 1) {
      showToast(t(lang, 'noUndoToast'));
      return;
    }
    aiRunner.cancel();
    aiInFlightRef.current = false;
    setAiThinking(false);
    const steps =
      gameConfig.mode === 'ai' &&
      gameState.currentPlayer === gameConfig.humanSide &&
      historyStates.length > 2
        ? 2
        : 1;
    const targetLen = Math.max(1, historyStates.length - steps);
    const removed = historyStates.slice(targetLen);
    const kept = historyStates.slice(0, targetLen);
    setHistoryStates(kept);
    setGameState(kept[kept.length - 1]);
    setRedoStack((prev) => [...prev, removed]);
    setSelectedSq(null);
    setPartialPath([]);
    setHintMove(null);
    setDrawOffered(false);
    logEvent('UNDO', `steps=${steps}`);
  }, [historyStates, gameConfig.mode, gameConfig.humanSide, gameState.currentPlayer, lang, showToast, logEvent]);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    if (gameConfig.mode === 'local') {
      setOpenDialog('takeback');
      return;
    }
    performUndo();
  }, [canUndo, gameConfig.mode, performUndo]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    const nextChunk = redoStack[redoStack.length - 1];
    const nextHistory = [...historyStates, ...nextChunk];
    setHistoryStates(nextHistory);
    setGameState(nextHistory[nextHistory.length - 1]);
    setRedoStack((prev) => prev.slice(0, -1));
    setSelectedSq(null);
    setPartialPath([]);
    setHintMove(null);
    logEvent('REDO');
  }, [canRedo, redoStack, historyStates, logEvent]);

  const handleHint = useCallback(() => {
    if (!canHint) return;
    soundEngine.unlock();
    aiRunner
      .requestMove(gameState, {
        difficulty: 'master',
        timeBudgetMs: 400,
        rules: rulesConfig,
        lowPowerMode: settings.lowPowerMode,
        useBook: false,
      })
      .then((res) => {
        if (res?.move) {
          setHintMove(res.move);
          setHintsUsed((h) => h + 1);
          setEvalScore(
            gameState.currentPlayer === PLAYER_RED ? res.score : -res.score
          );
          logEvent('HINT', res.move.notation);
        }
      });
  }, [canHint, gameState, rulesConfig, settings.lowPowerMode, logEvent]);

  const handleCancelAi = useCallback(() => {
    aiRunner.cancel();
    aiInFlightRef.current = false;
    setAiThinking(false);
    setAiPausedAfterCancel(true);
    showToast(t(lang, 'aiStoppedToast'));
    logEvent('CANCEL_AI');
  }, [lang, showToast, logEvent]);

  const handleOfferDraw = useCallback(() => {
    if (gameState.status !== STATUS_PLAYING || previewMoveIndex !== null) return;
    if (gameConfig.mode === 'online' && activeRoom && authUser) {
      if (activeRoom.drawOfferedBy && activeRoom.drawOfferedBy !== authUser.uid) {
        acceptOnlineDraw(activeRoom.roomCode).catch(() => undefined);
      } else {
        offerOrClearDraw(activeRoom.roomCode, authUser.uid).then(() => {
          showToast(t(lang, 'onlineDrawOfferSent'));
        }).catch(() => undefined);
      }
      return;
    }
    if (gameConfig.mode === 'local') {
      setDrawOffered(true);
      setConfirmState({
        title: t(lang, 'badgeDrawOffered'),
        message: t(lang, 'reasonAgreement'),
        confirmText: t(lang, 'accept'),
        onConfirm: () => {
          setGameState((cur) => ({ ...cur, status: STATUS_DRAW, winner: null, reason: REASON_AGREEMENT }));
          setDrawOffered(false);
          setConfirmState(null);
        },
      });
      return;
    }
    const aiSide = opposite(gameConfig.humanSide);
    const accepts = shouldAiAcceptDraw(gameState, aiSide, rulesConfig);
    if (accepts) {
      showToast(t(lang, 'drawAccepted'));
      setGameState((cur) => ({ ...cur, status: STATUS_DRAW, winner: null, reason: REASON_AGREEMENT }));
    } else {
      showToast(t(lang, 'drawDeclined'));
    }
  }, [gameState, previewMoveIndex, gameConfig.mode, gameConfig.humanSide, rulesConfig, lang, showToast, activeRoom, authUser]);

  const handleClaimRepetition = useCallback(() => {
    setGameState((cur) => ({ ...cur, status: STATUS_DRAW, winner: null, reason: REASON_REPETITION }));
  }, []);

  const handleResign = useCallback(() => {
    if (gameState.status !== STATUS_PLAYING) return;
    setConfirmState({
      title: t(lang, 'confirmResignTitle'),
      message: t(lang, 'confirmResignMsg'),
      confirmText: t(lang, 'resign'),
      danger: true,
      onConfirm: () => {
        if (gameConfig.mode === 'online' && activeRoom && authUser) {
          const mySide = getMySideInRoom(activeRoom, authUser.uid);
          if (mySide) {
            resignOnlineRoom(activeRoom, mySide).catch(() => undefined);
          }
          setConfirmState(null);
          return;
        }
        aiRunner.cancel();
        aiInFlightRef.current = false;
        setAiThinking(false);
        const loser = gameConfig.mode === 'ai' ? gameConfig.humanSide : gameState.currentPlayer;
        setGameState((cur) => ({
          ...cur,
          status: STATUS_WIN,
          winner: opposite(loser),
          reason: REASON_RESIGN,
        }));
        setConfirmState(null);
      },
    });
  }, [gameState.status, gameState.currentPlayer, gameConfig.mode, gameConfig.humanSide, activeRoom, authUser, lang]);

  const handleRunAnalysis = useCallback(() => {
    setOpenDialog('analysis');
    setAnalysisRunning(true);
    setAnalysisProgress(0);
    window.setTimeout(() => {
      const items = analyzeGameMoves(
        historyStates,
        gameConfig.mode === 'ai' ? gameConfig.humanSide : 'both',
        rulesConfig,
        (pct) => setAnalysisProgress(pct)
      );
      setAnalysisItems(items);
      setAnalysisRunning(false);
    }, 30);
  }, [historyStates, gameConfig.mode, gameConfig.humanSide, rulesConfig]);

  const handleModeSelectChange = (newMode: GameMode) => {
    if (newMode === 'online') {
      setOpenDialog('online');
      return;
    }
    if (newMode === gameConfig.mode) return;
    if (newMode === 'games') {
      setGameConfig((c) => ({ ...c, mode: 'games' }));
      return;
    }
    if (gameConfig.mode === 'games') {
      setGameConfig((c) => ({ ...c, mode: newMode }));
      return;
    }
    if (gameState.status === STATUS_PLAYING && gameState.moveHistory.length > 0 && newMode !== 'training') {
      setConfirmState({
        title: t(lang, 'confirmModeTitle'),
        message: t(lang, 'confirmModeMsg'),
        confirmText: t(lang, 'confirm'),
        onConfirm: () => startNewGame({ ...gameConfig, mode: newMode }),
      });
    } else {
      startNewGame({ ...gameConfig, mode: newMode });
    }
  };

  // Board Keyboard Navigation (Arrow keys, Enter/Space, Esc)
  const handleBoardKeyDown = (e: React.KeyboardEvent) => {
    if (openDialog !== null) return;
    if (e.key === 'Escape') {
      setSelectedSq(null);
      setPartialPath([]);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (cursorSq) handleSquareClick(cursorSq);
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();

    const cur = cursorSq ? sqToRc(cursorSq) : { r: 5, c: 2 };
    let dr = 0;
    let dc = 0;
    if (e.key === 'ArrowUp') dr = flipped ? 1 : -1;
    if (e.key === 'ArrowDown') dr = flipped ? -1 : 1;
    if (e.key === 'ArrowLeft') dc = flipped ? 1 : -1;
    if (e.key === 'ArrowRight') dc = flipped ? -1 : 1;

    let nr = Math.max(0, Math.min(7, cur.r + dr));
    let nc = Math.max(0, Math.min(7, cur.c + dc));
    if (!isDarkSquare(nr, nc)) {
      if (dr !== 0) nc = nc < 7 ? nc + 1 : nc - 1;
      else nr = nr < 7 ? nr + 1 : nr - 1;
    }
    const nextSq = rcToSq(nr, nc);
    if (nextSq) setCursorSq(nextSq);
  };

  // Global Keyboard Shortcuts (U, R, H, N, F, M, S, ?, Esc, Ctrl+Shift+D)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDebugOpen((d) => !d);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (openDialog !== null || confirmState !== null) return;

      const key = e.key.toLowerCase();
      if (key === 'u') handleUndo();
      else if (key === 'r') handleRedo();
      else if (key === 'h') handleHint();
      else if (key === 'n') setOpenDialog('newGame');
      else if (key === 'f') setFlipped((f) => !f);
      else if (key === 'm') setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
      else if (key === 's') setOpenDialog('settings');
      else if (e.key === '?') setOpenDialog('help');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openDialog, confirmState, handleUndo, handleRedo, handleHint]);

  // Helper texts
  const turnLabel = useMemo(() => {
    if (gameState.status === STATUS_DRAW) return t(lang, 'drawResult');
    if (gameState.status === STATUS_WIN) {
      return gameState.winner === PLAYER_RED ? t(lang, 'redWins') : t(lang, 'blackWins');
    }
    if (gameConfig.mode === 'ai' && gameState.currentPlayer !== gameConfig.humanSide) {
      return t(lang, 'turnComputer');
    }
    return gameState.currentPlayer === PLAYER_RED ? t(lang, 'turnRed') : t(lang, 'turnBlack');
  }, [gameState.status, gameState.winner, gameState.currentPlayer, gameConfig.mode, gameConfig.humanSide, lang]);

  const reasonLabel = useMemo(() => {
    if (!gameState.reason) return '';
    const map: Record<string, string> = {
      capture: 'reasonCapture',
      blockade: 'reasonBlockade',
      timeout: 'reasonTimeout',
      resign: 'reasonResign',
      agreement: 'reasonAgreement',
      repetition: 'reasonRepetition',
      forty_move: 'reasonFortyMove',
    };
    return t(lang, map[gameState.reason] || 'reasonCapture');
  }, [gameState.reason, lang]);

  const myOnlineSide: Player | null =
    gameConfig.mode === 'online' && activeRoom && authUser
      ? getMySideInRoom(activeRoom, authUser.uid)
      : null;

  const onlineRedPlayer = activeRoom
    ? activeRoom.hostSide === PLAYER_RED
      ? { name: activeRoom.hostName, avatar: activeRoom.hostAvatar, level: activeRoom.hostLevel, elo: activeRoom.hostElo }
      : { name: activeRoom.guestName || t(lang, 'waitingOpponent'), avatar: (activeRoom.guestAvatar || 'shield') as AvatarId, level: activeRoom.guestLevel || 1, elo: activeRoom.guestElo || 1200 }
    : null;
  const onlineBlackPlayer = activeRoom
    ? activeRoom.hostSide === PLAYER_BLACK
      ? { name: activeRoom.hostName, avatar: activeRoom.hostAvatar, level: activeRoom.hostLevel, elo: activeRoom.hostElo }
      : { name: activeRoom.guestName || t(lang, 'waitingOpponent'), avatar: (activeRoom.guestAvatar || 'shield') as AvatarId, level: activeRoom.guestLevel || 1, elo: activeRoom.guestElo || 1200 }
    : null;

  const redDisplayName =
    gameConfig.mode === 'online' && onlineRedPlayer
      ? onlineRedPlayer.name
      : settings.redName.trim() ||
        (gameConfig.mode === 'ai' && gameConfig.humanSide === PLAYER_BLACK
          ? t(lang, 'computer')
          : profile.displayName || t(lang, 'playerRed'));
  const blackDisplayName =
    gameConfig.mode === 'online' && onlineBlackPlayer
      ? onlineBlackPlayer.name
      : settings.blackName.trim() ||
        (gameConfig.mode === 'ai' && gameConfig.humanSide === PLAYER_RED
          ? t(lang, 'computer')
          : gameConfig.mode === 'ai'
          ? profile.displayName
          : t(lang, 'playerBlack'));

  const movePairs = useMemo(() => {
    const pairs: Array<{ num: number; red?: { notation: string; idx: number }; black?: { notation: string; idx: number } }> = [];
    for (let i = 0; i < gameState.moveHistory.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        red: { notation: gameState.moveHistory[i].move.notation, idx: i + 1 },
        black: gameState.moveHistory[i + 1]
          ? { notation: gameState.moveHistory[i + 1].move.notation, idx: i + 2 }
          : undefined,
      });
    }
    return pairs;
  }, [gameState.moveHistory]);

  const exportText = useMemo(
    () =>
      serializeState(gameState, {
        redClockMs: gameConfig.clockMinutes > 0 ? redClockMs : undefined,
        blackClockMs: gameConfig.clockMinutes > 0 ? blackClockMs : undefined,
        initialDiagram: initialDiagram || undefined,
      }),
    [gameState, gameConfig.clockMinutes, redClockMs, blackClockMs, initialDiagram]
  );

  const diagnosticsText = useMemo(
    () =>
      JSON.stringify(
        {
          version: CONFIG.VERSION,
          mode: gameConfig.mode,
          difficulty: gameConfig.difficulty,
          turn: gameState.currentPlayer === PLAYER_RED ? 'Red' : 'Black',
          status: gameState.status,
          moves: gameState.moveHistory.length,
          noProgress: gameState.noProgressCount,
          settings: {
            language: settings.language,
            boardTheme: settings.boardTheme,
            pieceStyle: settings.pieceStyle,
            animSpeed: settings.animSpeed,
            soundEnabled: settings.soundEnabled,
          },
          recentErrors: errorLog,
        },
        null,
        2
      ),
    [gameConfig, gameState, settings, errorLog]
  );

  const evalRedPct = Math.max(8, Math.min(92, Math.round(50 + evalScore / 14)));

  const renderPlayerCard = (side: Player) => {
    const isRed = side === PLAYER_RED;
    const isActive = displayedState.status === STATUS_PLAYING && displayedState.currentPlayer === side;
    const name = isRed ? redDisplayName : blackDisplayName;
    const left = isRed ? pieceCounts.redTotal : pieceCounts.blackTotal;
    const caps = isRed ? capturedCounts.redCaptured : capturedCounts.blackCaptured;
    const clockMs = isRed ? redClockMs : blackClockMs;

    const isHumanCard =
      gameConfig.mode === 'online'
        ? true
        : gameConfig.mode === 'ai'
        ? side === gameConfig.humanSide
        : side === PLAYER_RED;
    const cardAvatar: AvatarId =
      gameConfig.mode === 'online'
        ? isRed
          ? onlineRedPlayer?.avatar || 'crown'
          : onlineBlackPlayer?.avatar || 'shield'
        : isHumanCard
        ? profile.avatarId
        : isRed
        ? 'flame'
        : 'knight';
    const cardLevel =
      gameConfig.mode === 'online'
        ? isRed
          ? onlineRedPlayer?.level || 1
          : onlineBlackPlayer?.level || 1
        : isHumanCard
        ? profile.level
        : gameConfig.difficulty === 'master'
        ? 42
        : gameConfig.difficulty === 'hard'
        ? 26
        : gameConfig.difficulty === 'medium'
        ? 12
        : 3;

    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-[var(--radius-card)] border-2 px-3.5 py-2.5 transition-all ${
          isActive
            ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-elevated)] shadow-[0_6px_18px_rgba(249,115,22,0.16)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative">
            <AvatarBadge avatarId={cardAvatar} level={cardLevel} size={42} showLevel />
            <span
              aria-hidden="true"
              className={`absolute -left-1 -top-1 h-4 w-4 rounded-full border-2 border-white dark:border-slate-900 shadow-sm ${
                isRed ? 'bg-red-500' : 'bg-blue-600'
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{name}</span>
              {gameConfig.mode === 'online' && myOnlineSide === side && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  (You)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>{t(lang, 'piecesLeft')}: {left}</span>
              <span aria-hidden="true">·</span>
              <span>{t(lang, 'captured')}: {caps}</span>
            </div>
          </div>
        </div>
        {gameConfig.clockMinutes > 0 && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 font-mono text-sm font-bold tabular-nums ${
              isActive && clockMs < 30_000
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : 'bg-[var(--bg-surface-sunken)] text-[var(--text-primary)]'
            }`}
          >
            <ClockIcon size={14} />
            {formatClock(clockMs, settings.timeFormatLong)}
          </div>
        )}
      </div>
    );
  };

  const topSide: Player = flipped ? PLAYER_RED : PLAYER_BLACK;
  const bottomSide: Player = flipped ? PLAYER_BLACK : PLAYER_RED;

  return (
    <div className="flex min-h-screen flex-col text-[var(--text-primary)]">
      {/* Skip to board accessibility link */}
      <a
        href="#board-section"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[8px] focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--accent-primary-ink)]"
      >
        {t(lang, 'skipToBoard')}
      </a>

      {/* ARIA live regions */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {livePolite}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {liveAssertive}
      </div>

      {/* Professional 3-Zone Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-5">
          {/* Zone 1: New Crest Brand Logo + Wordmark */}
          <button
            type="button"
            onClick={() => {
              if (gameConfig.mode === 'training') startNewGame({ ...gameConfig, mode: 'ai' });
              else if (gameConfig.mode === 'games') setGameConfig((c) => ({ ...c, mode: 'ai' }));
            }}
            className="flex min-w-0 items-center gap-2 text-left focus:outline-none sm:gap-2.5"
          >
            <BrandLogo size={38} />
            <span className="font-display truncate text-[15px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap sm:text-lg">
              <span className="sm:hidden">{t(lang, 'appTitle').replace(/\s*\([^)]*\)\s*$/, '')}</span>
              <span className="hidden sm:inline">{t(lang, 'appTitle')}</span>
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links (desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => {
                if (gameConfig.mode === 'training') startNewGame({ ...gameConfig, mode: 'ai' });
                else if (gameConfig.mode === 'games') setGameConfig((c) => ({ ...c, mode: 'ai' }));
              }}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                gameConfig.mode !== 'training' && gameConfig.mode !== 'online' && gameConfig.mode !== 'games'
                  ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(lang, 'navPlay')}
            </button>
            <button
              type="button"
              data-testid="nav-online"
              onClick={() => setOpenDialog('online')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                gameConfig.mode === 'online'
                  ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(lang, 'navOnline')}
            </button>
            <button
              type="button"
              data-testid="nav-games"
              onClick={() => handleModeSelectChange(gameConfig.mode === 'games' ? 'ai' : 'games')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                gameConfig.mode === 'games'
                  ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(lang, 'navGames')}
            </button>
            <button
              type="button"
              onClick={() => handleModeSelectChange(gameConfig.mode === 'training' ? 'ai' : 'training')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                gameConfig.mode === 'training'
                  ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(lang, 'training')}
            </button>
            <button
              type="button"
              onClick={() => setOpenDialog('stats')}
              className="border-b-2 border-transparent py-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              {t(lang, 'stats')}
            </button>
          </nav>

          {/* Zone 3: Profile/Level Trigger + Utility Icons */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="btn-games-mobile"
              onClick={() => handleModeSelectChange(gameConfig.mode === 'games' ? 'ai' : 'games')}
              aria-label={t(lang, 'navGames')}
              title={t(lang, 'arcadeTitle')}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-[10px] border transition-colors md:hidden ${
                gameConfig.mode === 'games'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] text-[var(--accent-primary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              <GamepadIcon size={16} />
            </button>
            <button
              type="button"
              data-testid="btn-online-mobile"
              onClick={() => setOpenDialog('online')}
              aria-label={t(lang, 'navOnline')}
              title={t(lang, 'onlineTitle')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] text-[var(--accent-primary)] hover:bg-[var(--bg-surface-elevated)] md:hidden"
            >
              <GlobeIcon size={16} />
            </button>
            <button
              type="button"
              data-testid="btn-profile"
              onClick={() => {
                setProfileInitialTab('overview');
                setOpenDialog('profile');
              }}
              aria-label={t(lang, 'profileTitle')}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-2 text-xs font-semibold transition-colors hover:bg-[var(--bg-surface-elevated)] sm:h-10 sm:px-2.5"
            >
              <AvatarBadge avatarId={profile.avatarId} level={profile.level} size={26} showLevel />
              <span className="hidden max-w-[96px] truncate sm:inline">{profile.displayName}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
              }}
              aria-label={t(lang, settings.soundEnabled ? 'soundOn' : 'soundOff')}
              title={t(lang, 'muteTooltip')}
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] hover:bg-[var(--bg-surface-elevated)]"
            >
              {settings.soundEnabled ? <SoundOnIcon size={16} /> : <SoundOffIcon size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setOpenDialog('settings')}
              aria-label={t(lang, 'settings')}
              title={t(lang, 'settings')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] hover:bg-[var(--bg-surface-elevated)] sm:h-10 sm:w-10"
            >
              <SettingsIcon size={16} />
            </button>
            <button
              type="button"
              onClick={() => setOpenDialog('help')}
              aria-label={t(lang, 'help')}
              title={t(lang, 'help')}
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-sunken)] hover:bg-[var(--bg-surface-elevated)]"
            >
              <HelpIcon size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Non-blocking first-launch tutorial banner */}
      {tutorialStep !== null && gameConfig.mode !== 'games' && (
        <div className="no-print mx-auto mt-3 w-full max-w-[1200px] px-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-amber-400/50 bg-amber-100/80 dark:bg-amber-500/15 px-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] shadow-sm">
            <span>
              <strong className="mr-2 text-[var(--accent-primary)]">
                {t(lang, 'tutorialTitle')} ({tutorialStep + 1}/{TUTORIAL_STEPS.length}):
              </strong>
              {TUTORIAL_STEPS[tutorialStep][lang]}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTutorialStep(null)}
                className="rounded-[8px] border border-[var(--border-strong)] px-2.5 py-1 text-xs font-semibold"
              >
                {t(lang, 'tutorialSkip')}
              </button>
              <button
                type="button"
                onClick={() =>
                  setTutorialStep((s) => (s === null || s >= TUTORIAL_STEPS.length - 1 ? null : s + 1))
                }
                className="rounded-[8px] bg-[var(--accent-primary)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary-ink)]"
              >
                {tutorialStep >= TUTORIAL_STEPS.length - 1 ? t(lang, 'close') : t(lang, 'tutorialNext')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="safe-pad mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-4 px-3 pt-3 sm:px-5 sm:pt-4">
        {gameConfig.mode === 'games' ? (
          <KidsArcadePanel
            lang={lang}
            onExitGames={() => setGameConfig((c) => ({ ...c, mode: 'ai' }))}
            onEarnXp={handleEarnMiniGameXp}
          />
        ) : gameConfig.mode === 'training' ? (
          <TrainingPanel
            settings={settings}
            onExitTraining={() => startNewGame({ ...gameConfig, mode: 'ai' })}
            onToast={showToast}
          />
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 ${
              settings.focusMode
                ? 'mx-auto w-full max-w-[680px]'
                : 'lg:grid-cols-[minmax(320px,1fr)_360px]'
            } ${settings.oneHandedLayout ? 'pb-16' : ''}`}
          >
            {/* Board Column */}
            <section id="board-section" className="print-only-area flex flex-col gap-2.5">
              {/* Online Live Room Strip */}
              {gameConfig.mode === 'online' && activeRoom && (
                <div className="no-print flex flex-col gap-2 rounded-[14px] border border-sky-400/45 bg-sky-50 dark:bg-sky-500/12 px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold">
                      <GlobeIcon size={14} className="text-[var(--accent-primary)]" />
                      <span className="font-mono tracking-wider text-[var(--accent-primary)]">
                        {t(lang, 'onlineRoomBanner', { code: activeRoom.roomCode })}
                      </span>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                      <span>
                        {activeRoom.status === 'waiting'
                          ? t(lang, 'onlineWaitingFriend')
                          : activeRoom.status === 'playing'
                          ? myOnlineSide === gameState.currentPlayer
                            ? t(lang, 'onlineYourTurn')
                            : t(lang, 'onlineOpponentTurn')
                          : turnLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const url = new URL(window.location.href);
                          url.searchParams.set('room', activeRoom.roomCode);
                          copyText(url.toString());
                        }}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold"
                      >
                        <LinkIcon size={12} /> {t(lang, 'copyInviteLink')}
                      </button>
                      <button
                        type="button"
                        onClick={() => startNewGame({ ...gameConfig, mode: 'ai' })}
                        className="rounded-[7px] border border-rose-500/40 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                      >
                        {t(lang, 'onlineLeaveRoom')}
                      </button>
                    </div>
                  </div>

                  {/* Quick friendly emote reactions */}
                  {authUser && activeRoom.status === 'playing' && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-amber-400/20 pt-2">
                      {EMOTE_CODES.map((code: EmoteCode) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() =>
                            sendRoomEmote(activeRoom.roomCode, authUser.uid, profile.displayName, code).catch(
                              () => undefined
                            )
                          }
                          className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                        >
                          {t(lang, `emote_${code}`)}
                        </button>
                      ))}
                      {latestEmote && (
                        <span className="ml-auto text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          {latestEmote.authorName}: “{t(lang, `emote_${latestEmote.code}`)}”
                        </span>
                      )}
                    </div>
                  )}

                  {/* Incoming draw offer prompt */}
                  {activeRoom.status === 'playing' &&
                    activeRoom.drawOfferedBy &&
                    authUser &&
                    activeRoom.drawOfferedBy !== authUser.uid && (
                      <div className="flex items-center justify-between gap-2 rounded-[8px] border border-sky-400/40 bg-sky-500/15 px-3 py-1.5">
                        <span className="font-semibold text-sky-900 dark:text-sky-200">
                          {t(lang, 'onlineDrawOfferReceived')}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => acceptOnlineDraw(activeRoom.roomCode).catch(() => undefined)}
                            className="rounded bg-sky-400 px-2.5 py-0.5 font-bold text-slate-950"
                          >
                            {t(lang, 'accept')}
                          </button>
                          <button
                            type="button"
                            onClick={() => offerOrClearDraw(activeRoom.roomCode, '').catch(() => undefined)}
                            className="rounded border border-sky-300/40 px-2.5 py-0.5 font-semibold"
                          >
                            {t(lang, 'decline')}
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              )}

              {/* Top Player Card */}
              {renderPlayerCard(topSide)}

              {/* Mobile Turn & Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 lg:hidden">
                <span className="text-sm font-bold text-[var(--text-primary)]">{turnLabel}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {badges.aiThinking && (
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-amber-100 dark:bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                      <AlertIcon size={12} /> {t(lang, 'badgeThinking')}
                    </span>
                  )}
                  {badges.mustCapture && (
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-rose-100 dark:bg-rose-500/25 px-2 py-0.5 text-[11px] font-bold text-rose-800 dark:text-rose-200">
                      <AlertIcon size={12} /> {t(lang, 'badgeCapture')}
                    </span>
                  )}
                </div>
              </div>

              {/* Board + Optional Eval Bar */}
              <div className="relative mx-auto flex w-full items-stretch justify-center gap-2.5" style={{ maxWidth: `${Math.round((settings.boardScale / 100) * 560)}px` }}>
                {settings.showEvalBar && (
                  <div
                    aria-label={
                      evalScore > 10
                        ? t(lang, 'evalAdvantageRed', { n: evalScore })
                        : evalScore < -10
                        ? t(lang, 'evalAdvantageBlack', { n: Math.abs(evalScore) })
                        : t(lang, 'evalEven')
                    }
                    className="flex w-4 shrink-0 flex-col overflow-hidden rounded-full border border-[var(--border-strong)] bg-blue-100 dark:bg-slate-800"
                  >
                    <div
                      className="w-full bg-blue-600 transition-all duration-300"
                      style={{ height: `${100 - evalRedPct}%` }}
                    />
                    <div
                      className="w-full bg-red-500 transition-all duration-300"
                      style={{ height: `${evalRedPct}%` }}
                    />
                  </div>
                )}

                <div className="relative flex-1">
                  <Board
                    state={displayedState}
                    settings={settings}
                    flipped={flipped}
                    selectedSq={selectedSq}
                    partialPath={partialPath}
                    legalMovesForSelected={legalMovesForSelected}
                    capturingSquares={capturingSquares}
                    threatenedSquares={threatenedSquares}
                    lastMove={lastMove}
                    hintMove={hintMove}
                    cursorSq={cursorSq}
                    boardFocused={boardFocused}
                    dimmed={settings.dimOnAiThink && badges.aiThinking}
                    shake={shakeBoard}
                    gameOver={gameState.status !== STATUS_PLAYING}
                    winner={gameState.winner}
                    showConfetti={showConfetti}
                    activeAnim={activeAnim}
                    onSquareClick={handleSquareClick}
                    onBoardKeyDown={handleBoardKeyDown}
                    onBoardFocusChange={setBoardFocused}
                    onSkipAnim={skipActiveAnimation}
                  />

                  {/* Pause overlay hides board for fair clocked play */}
                  {clockPaused && (
                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center rounded-[18px] bg-[var(--bg-surface)]/95 text-center text-[var(--text-primary)] shadow-lg">
                      <div className="text-xl font-bold">{t(lang, 'pausedOverlay')}</div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {t(lang, 'pausedOverlayDesc', { left: pausesLeft })}
                      </p>
                      <button
                        type="button"
                        onClick={() => setClockPaused(false)}
                        className="mt-4 rounded-[10px] bg-[var(--accent-primary)] px-5 py-2 text-sm font-semibold text-[var(--accent-primary-ink)]"
                      >
                        {t(lang, 'resumeGame')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Player Card */}
              {renderPlayerCard(bottomSide)}

              {/* Previewing Past Move Banner */}
              {previewMoveIndex !== null && (
                <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs">
                  <span>{t(lang, 'badgePreviewing', { n: previewMoveIndex })}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMoveIndex((p) => (p === null ? null : Math.max(0, p - 1)))}
                      aria-label={t(lang, 'stepBack')}
                      className="rounded p-1 hover:bg-white/10"
                    >
                      <StepBackIcon size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplayPlaying((rp) => !rp)}
                      aria-label={t(lang, replayPlaying ? 'pause' : 'play')}
                      className="rounded p-1 hover:bg-white/10"
                    >
                      {replayPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewMoveIndex((p) =>
                          p === null ? null : Math.min(historyStates.length - 1, p + 1)
                        )
                      }
                      aria-label={t(lang, 'stepForward')}
                      className="rounded p-1 hover:bg-white/10"
                    >
                      <StepForwardIcon size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplayPlaying(false);
                        setPreviewMoveIndex(null);
                      }}
                      className="rounded-[8px] bg-[var(--accent-primary)] px-3 py-1 font-semibold text-[var(--accent-primary-ink)]"
                    >
                      {t(lang, 'returnToLive')}
                    </button>
                  </div>
                </div>
              )}

              {partialPath.length > 0 && (
                <div className="no-print text-center text-xs font-bold text-amber-800 dark:text-amber-300">
                  {t(lang, 'midChainPrompt')}
                </div>
              )}

              {boardFocused && (
                <p className="no-print text-center text-[11px] text-[var(--text-muted)]">
                  {t(lang, 'keyboardHint')}
                </p>
              )}
            </section>

            {/* Side Panels (Hidden in Focus Mode) */}
            {!settings.focusMode && (
              <aside className="flex flex-col gap-3">
                {/* 1. Match Status Card */}
                <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)]">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t(lang, 'matchStatus')}
                  </h2>
                  <div className="mt-1.5 text-xl font-bold text-[var(--text-primary)]">
                    {turnLabel}
                  </div>
                  {gameState.status !== STATUS_PLAYING && (
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{reasonLabel}</p>
                  )}

                  {/* Strictly State-Driven Badges (inactive badges are NOT rendered!) */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {badges.aiThinking && (
                      <span
                        data-testid="badge-thinking"
                        className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-amber-400/50 bg-amber-100 dark:bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-900 dark:text-amber-200"
                      >
                        <AlertIcon size={13} /> {t(lang, 'badgeThinking')}
                      </span>
                    )}
                    {badges.mustCapture && (
                      <span
                        data-testid="badge-capture"
                        className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-rose-400/50 bg-rose-100 dark:bg-rose-500/25 px-2.5 py-1 text-xs font-bold text-rose-800 dark:text-rose-200"
                      >
                        <AlertIcon size={13} /> {t(lang, 'badgeCapture')}
                      </span>
                    )}
                    {badges.lowTime && (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-rose-400/50 bg-rose-100 dark:bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-800 dark:text-rose-200">
                        <ClockIcon size={13} /> {t(lang, 'badgeLowTime')}
                      </span>
                    )}
                    {badges.drawOffered && (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-xs font-semibold text-sky-200">
                        {t(lang, 'badgeDrawOffered')}
                      </span>
                    )}
                    <span
                      data-testid="badge-no-progress"
                      className="inline-flex items-center rounded-[var(--radius-chip)] bg-[var(--bg-surface-sunken)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] tabular-nums"
                    >
                      {t(lang, 'badgeNoProgress', { n: badges.noProgress })}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3 text-center text-xs tabular-nums">
                    <div>
                      <div className="font-bold text-[var(--text-primary)]">{gameState.moveHistory.length}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'movesCount')}</div>
                    </div>
                    <div>
                      <div className="font-bold text-[var(--text-primary)]">{formatClock(elapsedSec * 1000)}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'elapsedTime')}</div>
                    </div>
                    <div>
                      <div className="font-bold text-[var(--text-primary)]">{stats.elo}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{t(lang, 'statsRating')}</div>
                    </div>
                  </div>
                </section>

                {/* 2. Mode & Difficulty Card */}
                <section className="no-print rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)]">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                      {t(lang, 'modeLabel')}
                      <select
                        data-testid="select-mode"
                        value={gameConfig.mode}
                        onChange={(e) => handleModeSelectChange(e.target.value as GameMode)}
                        className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)]"
                      >
                        <option value="ai">{t(lang, 'modeAi')}</option>
                        <option value="local">{t(lang, 'modeLocal')}</option>
                        <option value="online">{t(lang, 'modeOnline')}</option>
                        <option value="watch">{t(lang, 'modeWatch')}</option>
                        <option value="training">{t(lang, 'modeTraining')}</option>
                        <option value="games">{t(lang, 'navGames')}</option>
                      </select>
                    </label>

                    <label
                      className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]"
                      title={gameConfig.mode === 'local' || gameConfig.mode === 'online' ? t(lang, 'difficultyDisabledTip') : undefined}
                    >
                      {t(lang, 'difficultyLabel')}
                      <select
                        data-testid="select-difficulty"
                        disabled={gameConfig.mode === 'local' || gameConfig.mode === 'online'}
                        aria-disabled={gameConfig.mode === 'local' || gameConfig.mode === 'online'}
                        value={gameConfig.difficulty}
                        onChange={(e) =>
                          setGameConfig((c) => ({ ...c, difficulty: e.target.value as Difficulty }))
                        }
                        className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <option value="easy">{t(lang, 'diffEasy')}</option>
                        <option value="medium">{t(lang, 'diffMedium')}</option>
                        <option value="hard">{t(lang, 'diffHard')}</option>
                        <option value="master">{t(lang, 'diffMaster')}</option>
                        <option value="custom">{t(lang, 'diffCustom')}</option>
                      </select>
                    </label>
                  </div>

                  {gameConfig.mode === 'watch' && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWatchPaused((p) => !p)}
                        className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--border-strong)] px-3 py-1.5 font-semibold"
                      >
                        {watchPaused ? <PlayIcon size={13} /> : <PauseIcon size={13} />}
                        {t(lang, watchPaused ? 'play' : 'pause')}
                      </button>
                      <select
                        aria-label={t(lang, 'watchSpeed')}
                        value={watchSpeedMs}
                        onChange={(e) => setWatchSpeedMs(Number(e.target.value))}
                        className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] px-2 py-1"
                      >
                        <option value={1200}>{t(lang, 'speedSlow')}</option>
                        <option value={700}>{t(lang, 'speedNormal')}</option>
                        <option value={220}>{t(lang, 'speedFast')}</option>
                      </select>
                    </div>
                  )}
                </section>

                {/* 3. Controls Card */}
                <section className="no-print rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)]">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenDialog('newGame')}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent-primary)] px-3 py-2 text-xs font-bold text-[var(--accent-primary-ink)] hover:bg-[var(--accent-primary-hover)]"
                    >
                      <NewGameIcon size={15} /> {t(lang, 'newGame')}
                    </button>
                    <button
                      type="button"
                      disabled={aiThinking}
                      onClick={() =>
                        setConfirmState({
                          title: t(lang, 'confirmRestartTitle'),
                          message: t(lang, 'confirmRestartMsg'),
                          confirmText: t(lang, 'restart'),
                          danger: true,
                          onConfirm: () => startNewGame(gameConfig),
                        })
                      }
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RestartIcon size={15} /> {t(lang, 'restart')}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-undo"
                      disabled={!canUndo}
                      aria-disabled={!canUndo}
                      onClick={handleUndo}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <UndoIcon size={15} /> {t(lang, 'undo')}
                    </button>
                    <button
                      type="button"
                      disabled={!canRedo}
                      aria-disabled={!canRedo}
                      onClick={handleRedo}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RedoIcon size={15} /> {t(lang, 'redo')}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-hint"
                      disabled={!canHint}
                      aria-disabled={!canHint}
                      onClick={handleHint}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40 ${
                        idleHintGlow ? 'idle-hint-glow border-amber-400/70' : ''
                      }`}
                    >
                      <HintIcon size={15} /> {t(lang, 'hint')}
                      {settings.hintLimit > 0 ? ` (${Math.max(0, settings.hintLimit - hintsUsed)})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlipped((f) => !f)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)]"
                    >
                      <FlipIcon size={15} /> {t(lang, 'flipBoard')}
                    </button>

                    {aiThinking ? (
                      <button
                        type="button"
                        onClick={handleCancelAi}
                        className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent-warning)] px-3 py-2 text-xs font-bold text-black"
                      >
                        <StopIcon size={15} /> {t(lang, 'cancelThinking')}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={gameState.status !== STATUS_PLAYING || previewMoveIndex !== null}
                          onClick={badges.canClaimRepetition ? handleClaimRepetition : handleOfferDraw}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <DrawIcon size={15} /> {t(lang, badges.canClaimRepetition ? 'claimDraw' : 'offerDraw')}
                        </button>
                        <button
                          type="button"
                          disabled={gameState.status !== STATUS_PLAYING || previewMoveIndex !== null}
                          onClick={handleResign}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <FlagIcon size={15} /> {t(lang, 'resign')}
                        </button>
                      </>
                    )}
                  </div>

                  {/* Secondary utility row */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOpenDialog('export')}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-surface-elevated)]"
                      >
                        <ExportIcon size={12} /> {t(lang, 'exportGame')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenDialog('import')}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-surface-elevated)]"
                      >
                        <ImportIcon size={12} /> {t(lang, 'importGame')}
                      </button>
                      <button
                        type="button"
                        data-testid="btn-open-drive"
                        onClick={() => {
                          setProfileInitialTab('drive');
                          setOpenDialog('profile');
                        }}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-sky-400/40 bg-sky-50 px-2 py-1 font-semibold text-sky-800 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25"
                      >
                        <CloudUploadIcon size={12} /> {t(lang, 'driveShortBtn')}
                      </button>
                    </div>
                    {gameConfig.clockMinutes > 0 && gameConfig.mode === 'local' && (
                      <button
                        type="button"
                        disabled={!clockPaused && pausesLeft <= 0}
                        onClick={() => {
                          if (!clockPaused) setPausesLeft((p) => p - 1);
                          setClockPaused((c) => !c);
                        }}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-40"
                      >
                        <PauseIcon size={12} /> {t(lang, clockPaused ? 'resumeGame' : 'pauseGame')}
                      </button>
                    )}
                    {gameState.moveHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewMoveIndex(0);
                          setReplayPlaying(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-surface-elevated)]"
                      >
                        <PlayIcon size={12} /> {t(lang, 'replay')}
                      </button>
                    )}
                  </div>
                </section>

                {/* 4. Move History Card */}
                <section className="flex max-h-[260px] flex-col rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)]">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t(lang, 'moveHistory')}
                    </h2>
                    {gameState.moveHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            movePairs
                              .map((p) => `${p.num}. ${p.red?.notation || ''} ${p.black?.notation || ''}`.trim())
                              .join('\n')
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <CopyIcon size={12} /> {t(lang, 'copyHistory')}
                      </button>
                    )}
                  </div>

                  <div ref={historyScrollRef} className="flex-1 overflow-y-auto pr-1 text-xs tabular-nums">
                    {movePairs.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                        {t(lang, 'historyEmpty')}
                      </p>
                    ) : (
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] text-left text-[11px] text-[var(--text-muted)]">
                            <th className="w-8 py-1 font-medium">#</th>
                            <th className="py-1 font-medium">{t(lang, 'red')}</th>
                            <th className="py-1 font-medium">{t(lang, 'black')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {movePairs.map((pair) => (
                            <tr key={pair.num} className="odd:bg-[var(--bg-surface-sunken)]/50">
                              <td className="py-1 text-[var(--text-muted)]">{pair.num}.</td>
                              <td className="py-1">
                                {pair.red && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewMoveIndex(pair.red!.idx)}
                                    className={`rounded px-1.5 py-0.5 font-mono hover:bg-[var(--bg-surface-elevated)] ${
                                      previewMoveIndex === pair.red.idx ||
                                      (previewMoveIndex === null && pair.red.idx === gameState.moveHistory.length)
                                        ? 'bg-[var(--accent-primary)]/25 font-bold text-[var(--accent-primary)]'
                                        : ''
                                    }`}
                                  >
                                    {pair.red.notation}
                                  </button>
                                )}
                              </td>
                              <td className="py-1">
                                {pair.black && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewMoveIndex(pair.black!.idx)}
                                    className={`rounded px-1.5 py-0.5 font-mono hover:bg-[var(--bg-surface-elevated)] ${
                                      previewMoveIndex === pair.black.idx ||
                                      (previewMoveIndex === null && pair.black.idx === gameState.moveHistory.length)
                                        ? 'bg-[var(--accent-primary)]/25 font-bold text-[var(--accent-primary)]'
                                        : ''
                                    }`}
                                  >
                                    {pair.black.notation}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </section>
              </aside>
            )}
          </div>
        )}
      </main>

      {/* Dialogs */}
      <NewGameDialog
        open={openDialog === 'newGame'}
        lang={lang}
        initialConfig={gameConfig}
        onClose={() => setOpenDialog(null)}
        onStart={startNewGame}
      />

      <SettingsDialog
        open={openDialog === 'settings'}
        settings={settings}
        onClose={() => setOpenDialog(null)}
        onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
        onRequestReset={() =>
          setConfirmState({
            title: t(lang, 'confirmResetSettingsTitle'),
            message: t(lang, 'confirmResetSettingsMsg'),
            confirmText: t(lang, 'resetDefaults'),
            danger: true,
            onConfirm: () => {
              setSettings(DEFAULT_SETTINGS);
              setConfirmState(null);
            },
          })
        }
      />

      <StatsDialog
        open={openDialog === 'stats'}
        lang={lang}
        stats={stats}
        onClose={() => setOpenDialog(null)}
        onRequestReset={() =>
          setConfirmState({
            title: t(lang, 'confirmResetStatsTitle'),
            message: t(lang, 'confirmResetStatsMsg'),
            confirmText: t(lang, 'statsReset'),
            danger: true,
            onConfirm: () => {
              setStats(INITIAL_STATS);
              setConfirmState(null);
            },
          })
        }
      />

      <HelpDialog
        open={openDialog === 'help'}
        lang={lang}
        onClose={() => setOpenDialog(null)}
        onReplayTutorial={() => setTutorialStep(0)}
        onOpenReport={() => setOpenDialog('report')}
      />

      <ReportDialog
        open={openDialog === 'report'}
        lang={lang}
        diagnosticsText={diagnosticsText}
        onClose={() => setOpenDialog(null)}
        onCopy={copyText}
      />

      <ExportImportDialog
        open={openDialog === 'export' || openDialog === 'import'}
        mode={openDialog === 'import' ? 'import' : 'export'}
        lang={lang}
        exportText={exportText}
        onClose={() => setOpenDialog(null)}
        onCopy={copyText}
        onImport={(raw) => {
          const res = deserializeState(raw, rulesConfig);
          if (res.error || !res.state || !res.historyStates) {
            showToast(t(lang, 'importError', { err: res.error || 'invalid' }));
            return;
          }
          setGameState(res.state);
          setHistoryStates(res.historyStates);
          setRedoStack([]);
          if (res.redClockMs !== null && res.redClockMs !== undefined) setRedClockMs(res.redClockMs);
          if (res.blackClockMs !== null && res.blackClockMs !== undefined) setBlackClockMs(res.blackClockMs);
          setPreviewMoveIndex(null);
          setOpenDialog(null);
          showToast(t(lang, 'importSuccess'));
        }}
      />

      <AnalysisDialog
        open={openDialog === 'analysis'}
        lang={lang}
        progress={analysisProgress}
        running={analysisRunning}
        items={analysisItems}
        onClose={() => setOpenDialog(null)}
      />

      {/* Game Over Dialog */}
      <Modal
        open={openDialog === 'gameOver'}
        title={t(lang, 'gameOverTitle')}
        onClose={() => setOpenDialog(null)}
        closeLabel={t(lang, 'close')}
      >
        <div className="text-center">
          <div className="text-2xl font-bold text-[var(--accent-primary)]">{turnLabel}</div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{reasonLabel}</p>
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-[12px] bg-[var(--bg-surface-sunken)] p-3 text-sm tabular-nums">
            <div>
              <div className="text-lg font-bold">{gameState.moveHistory.length}</div>
              <div className="text-xs text-[var(--text-muted)]">{t(lang, 'movesCount')}</div>
            </div>
            <div>
              <div className="text-lg font-bold">{formatClock(elapsedSec * 1000)}</div>
              <div className="text-xs text-[var(--text-muted)]">{t(lang, 'elapsedTime')}</div>
            </div>
          </div>
          {stats.lastGame && (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {t(lang, 'comparePrev', { moves: stats.lastGame.moves, result: stats.lastGame.result })}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (gameConfig.mode === 'online' && activeRoom) {
                  handleOnlineRematch();
                  return;
                }
                startNewGame({
                  ...gameConfig,
                  humanSide: opposite(gameConfig.humanSide),
                });
              }}
              className="rounded-[10px] bg-[var(--accent-primary)] px-5 py-2 text-sm font-bold text-[var(--accent-primary-ink)]"
            >
              {gameConfig.mode === 'online' && activeRoom?.rematchRoomCode
                ? t(lang, 'onlineJoinRematch')
                : t(lang, 'rematch')}
            </button>
            <button
              type="button"
              onClick={() => setOpenDialog('newGame')}
              className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold"
            >
              {t(lang, 'newGame')}
            </button>
            <button
              type="button"
              onClick={handleRunAnalysis}
              className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold"
            >
              {t(lang, 'analyzeGame')}
            </button>
            <button
              type="button"
              onClick={() => copyText(`${t(lang, 'appTitle')}: ${turnLabel} (${gameState.moveHistory.length} moves)`)}
              className="rounded-[10px] border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold"
            >
              {t(lang, 'copyResult')}
            </button>
          </div>
        </div>
      </Modal>

      {/* 2P Takeback Confirmation Dialog */}
      <ConfirmDialog
        open={openDialog === 'takeback'}
        title={t(lang, 'takebackTitle')}
        message={t(lang, 'takebackMsg')}
        confirmText={t(lang, 'accept')}
        cancelText={t(lang, 'decline')}
        onConfirm={() => {
          setOpenDialog(null);
          performUndo();
        }}
        onCancel={() => setOpenDialog(null)}
      />

      {/* General Confirm Dialog */}
      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmText={confirmState?.confirmText || t(lang, 'confirm')}
        cancelText={t(lang, 'cancel')}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Confirm Every Move Dialog */}
      <ConfirmDialog
        open={!!pendingMoveForConfirm}
        title={t(lang, 'confirmMoveTitle')}
        message={t(lang, 'confirmMoveMsg', { move: pendingMoveForConfirm?.notation || '' })}
        confirmText={t(lang, 'confirm')}
        cancelText={t(lang, 'cancel')}
        onConfirm={() => {
          const m = pendingMoveForConfirm;
          setPendingMoveForConfirm(null);
          if (m) playMoveWithAnimation(gameState, m);
        }}
        onCancel={() => setPendingMoveForConfirm(null)}
      />

      {/* Coach Warning Dialog */}
      <ConfirmDialog
        open={!!coachWarningMove}
        title={t(lang, 'coachWarningTitle')}
        message={t(lang, 'coachWarningMsg')}
        confirmText={t(lang, 'playAnyway')}
        cancelText={t(lang, 'takeBack')}
        onConfirm={() => {
          const m = coachWarningMove;
          setCoachWarningMove(null);
          if (m) playMoveWithAnimation(gameState, m);
        }}
        onCancel={() => {
          setCoachWarningMove(null);
          setSelectedSq(null);
          setPartialPath([]);
        }}
      />

      {/* Manual Copy Fallback Dialog */}
      <Modal
        open={manualCopyText !== null}
        title={t(lang, 'copyResult')}
        onClose={() => setManualCopyText(null)}
        closeLabel={t(lang, 'close')}
      >
        <textarea
          readOnly
          rows={5}
          value={manualCopyText || ''}
          onFocus={(e) => e.target.select()}
          className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface-sunken)] p-2 font-mono text-xs"
        />
      </Modal>

      {/* Player Profile & Level Modal */}
      <ProfileModal
        open={openDialog === 'profile'}
        lang={lang}
        signedIn={Boolean(authUser)}
        authBusy={authBusy}
        userEmail={authUser?.email}
        profile={profile}
        matchHistory={matchHistory}
        initialTab={profileInitialTab}
        driveConnected={driveConnected}
        driveBusy={driveBusy}
        driveLoading={driveLoading}
        driveError={driveError}
        driveFiles={driveFiles}
        onClose={() => setOpenDialog(null)}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
        onConnectDrive={handleConnectDrive}
        onRefreshDriveFiles={handleRefreshDriveFiles}
        onSaveDriveShortcut={handleSaveDriveShortcut}
        onSaveDriveBackup={handleSaveDriveBackup}
        onDeleteDriveFile={handleDeleteDriveFile}
      />

      {/* Online Friend Multiplayer Lobby Modal */}
      <OnlineLobbyModal
        open={openDialog === 'online'}
        lang={lang}
        signedIn={Boolean(authUser)}
        authBusy={authBusy}
        profile={profile}
        activeRoom={activeRoom}
        myRooms={myRooms}
        initialJoinCode={pendingInviteCode}
        busy={onlineBusy}
        errorText={onlineError}
        onClose={() => {
          setOpenDialog(null);
          setOnlineError(null);
        }}
        onSignIn={handleGoogleSignIn}
        onCreateRoom={handleCreateOnlineRoom}
        onJoinRoom={handleJoinOnlineRoom}
        onOpenRoom={openOnlineRoomOnBoard}
        onCancelWaitingRoom={async (code) => {
          await cancelWaitingRoom(code);
          setActiveRoom(null);
          if (authUser) {
            fetchMyActiveRooms(authUser.uid).then(setMyRooms).catch(() => undefined);
          }
        }}
        onCopy={copyText}
      />

      {/* Debug Overlay (Ctrl+Shift+D) */}
      <DebugOverlay
        open={debugOpen}
        lang={lang}
        gameState={gameState}
        mode={gameConfig.mode}
        legalMoves={legalMovesAll.map((m) => m.notation)}
        aiLog={aiLog}
        eventLog={eventLog}
        testSummary={testSummary}
        onRunTests={() => setTestSummary(runSelfTests())}
        onClose={() => setDebugOpen(false)}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] shadow-2xl"
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={t(lang, 'close')}
            className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
