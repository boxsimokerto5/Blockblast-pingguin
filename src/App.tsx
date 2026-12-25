import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PenguinBlastScene } from './game/scene3d';
import {
  applyHammer,
  applyPlacement,
  canAnyPieceFit,
  canPlacePiece,
  createEmptyGrid,
  createTitleShowcaseGrid,
  getFillRatio,
  getFullLinesAfterPlace,
  getHammerCells,
} from './game/logic';
import { generateTray } from './game/pieces';
import { getLevelInfo } from './game/levels';
import { soundEngine } from './game/audio';
import {
  BOARD_SIZE,
  COMBO_GRACE_MOVES,
  HAMMER_SCORE_INTERVAL,
  INITIAL_HAMMER_CHARGES,
  MAX_HAMMER_CHARGES,
  type BoardGrid,
  type FloatingCallout,
  type GamePhase,
  type GameStats,
  type HoverPreview,
  type LightingMood,
  type PieceInstance,
} from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { PauseModal, GameOverModal } from './components/Modals';
import { LevelMapModal } from './components/LevelMapModal';
import { FloatingPopups } from './components/FloatingPopups';

const STORAGE_BEST_KEY = 'pinguin_blast_best_v1';
const STORAGE_MOOD_KEY = 'pinguin_blast_mood_v1';
const STORAGE_LEVEL_KEY = 'pinguin_blast_best_level_v1';

function readBestScore(): number {
  try {
    const val = Number(localStorage.getItem(STORAGE_BEST_KEY) || '0');
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function readLightingMood(): LightingMood {
  try {
    const val = localStorage.getItem(STORAGE_MOOD_KEY);
    return val === 'aurora' ? 'aurora' : 'day';
  } catch {
    return 'day';
  }
}

function readHighestLevel(): number {
  try {
    const val = Number(localStorage.getItem(STORAGE_LEVEL_KEY) || '1');
    return Number.isFinite(val) && val >= 1 ? Math.floor(val) : 1;
  } catch {
    return 1;
  }
}

function createInitialStats(bestScore: number, highestLevel: number): GameStats {
  return {
    score: 0,
    bestScore,
    level: 1,
    highestLevel: Math.max(1, highestLevel),
    linesCleared: 0,
    maxCombo: 0,
    combo: 0,
    movesSinceClear: 0,
    piecesPlaced: 0,
    fishCollected: 0,
    hammerCharges: INITIAL_HAMMER_CHARGES,
    nextHammerScore: HAMMER_SCORE_INTERVAL,
    isNewBest: false,
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PenguinBlastScene | null>(null);
  const calloutSeqRef = useRef(1);
  const gameOverTimerRef = useRef<number | null>(null);
  const levelUpTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [grid, setGrid] = useState<BoardGrid>(() => createTitleShowcaseGrid());
  const [tray, setTray] = useState<PieceInstance[]>([]);
  const [stats, setStats] = useState<GameStats>(() =>
    createInitialStats(readBestScore(), readHighestLevel())
  );
  const [mapState, setMapState] = useState<{
    isLevelUp: boolean;
    previousLevel: number;
    bonusHammer: boolean;
  }>({ isLevelUp: false, previousLevel: 1, bonusHammer: false });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hammerActive, setHammerActive] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [lightingMood, setLightingMood] = useState<LightingMood>(readLightingMood);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const [webglError, setWebglError] = useState(false);

  // Refs synced for pointer event handlers (avoid stale closures)
  const phaseRef = useRef(phase);
  const gridRef = useRef(grid);
  const trayRef = useRef(tray);
  const statsRef = useRef(stats);
  const activeIndexRef = useRef(activeIndex);
  const draggingIndexRef = useRef(draggingIndex);
  const hammerActiveRef = useRef(hammerActive);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastPreviewRef = useRef<HoverPreview | null>(null);
  const lastHammerCoordRef = useRef<{ r: number; c: number } | null>(null);
  const isTouchDragRef = useRef(false);

  phaseRef.current = phase;
  gridRef.current = grid;
  trayRef.current = tray;
  statsRef.current = stats;
  activeIndexRef.current = activeIndex;
  draggingIndexRef.current = draggingIndex;
  hammerActiveRef.current = hammerActive;

  const pushCallout = useCallback(
    (
      text: string,
      r: number,
      c: number,
      tone: FloatingCallout['tone'],
      subtext?: string
    ) => {
      const scene = sceneRef.current;
      const pos = scene
        ? scene.projectCellToPercent(r, c)
        : { xPct: 50, yPct: 45 };
      const id = calloutSeqRef.current++;
      const entry: FloatingCallout = {
        id,
        text,
        subtext,
        xPct: Math.min(86, Math.max(14, pos.xPct)),
        yPct: Math.min(72, Math.max(18, pos.yPct)),
        tone,
      };
      setCallouts((prev) => [...prev.slice(-4), entry]);
      window.setTimeout(() => {
        setCallouts((prev) => prev.filter((item) => item.id !== id));
      }, 980);
    },
    []
  );

  // Initialize isolated Three.js viewport once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    try {
      const scene = new PenguinBlastScene(mount);
      sceneRef.current = scene;
      scene.setLightingMood(lightingMood);
      scene.setPhase('title');
      scene.syncBoard(gridRef.current, getFillRatio(gridRef.current));
      return () => {
        if (gameOverTimerRef.current) {
          clearTimeout(gameOverTimerRef.current);
          gameOverTimerRef.current = null;
        }
        if (levelUpTimerRef.current) {
          clearTimeout(levelUpTimerRef.current);
          levelUpTimerRef.current = null;
        }
        scene.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
    // Intentionally run once on mount; lighting mood is updated in a separate effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setLightingMood(lightingMood);
    try {
      localStorage.setItem(STORAGE_MOOD_KEY, lightingMood);
    } catch {
      // ignore storage failure
    }
  }, [lightingMood]);

  useEffect(() => {
    sceneRef.current?.setPhase(phase);
    if (phase !== 'playing') {
      sceneRef.current?.setHoverPreview(null);
      sceneRef.current?.setHammerPreview(null);
      setDraggingIndex(null);
      setDragPos(null);
      setHammerActive(false);
    }
  }, [phase]);

  const computeSnappedPreview = useCallback(
    (
      piece: PieceInstance,
      clientX: number,
      clientY: number,
      applyTouchOffset: boolean
    ): HoverPreview | null => {
      const scene = sceneRef.current;
      if (!scene) return null;
      const offsetY = applyTouchOffset ? -68 : 0;
      const hit = scene.screenToGridFloat(clientX, clientY + offsetY);
      if (!hit || !hit.inside) return null;

      // Center piece visually beneath pointer
      const rawAnchorR = hit.r - (piece.rows - 1) / 2;
      const rawAnchorC = hit.c - (piece.cols - 1) / 2;
      let anchorR = Math.round(rawAnchorR);
      let anchorC = Math.round(rawAnchorC);

      const g = gridRef.current;
      let valid = canPlacePiece(g, piece.cells, anchorR, anchorC);

      // Gentle magnetic forgiveness: check closest valid neighbor within ~0.48 cells
      if (!valid) {
        let bestDist = 0.52;
        let bestR = anchorR;
        let bestC = anchorC;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = anchorR + dr;
            const nc = anchorC + dc;
            const d = Math.hypot(nr - rawAnchorR, nc - rawAnchorC);
            if (d < bestDist && canPlacePiece(g, piece.cells, nr, nc)) {
              bestDist = d;
              bestR = nr;
              bestC = nc;
            }
          }
        }
        if (bestDist < 0.52) {
          anchorR = bestR;
          anchorC = bestC;
          valid = true;
        }
      }

      const cells = piece.cells.map((off) => ({
        r: anchorR + off.r,
        c: anchorC + off.c,
      }));
      const { clearRows, clearCols } = valid
        ? getFullLinesAfterPlace(g, piece.cells, anchorR, anchorC)
        : { clearRows: [], clearCols: [] };

      return {
        anchorR,
        anchorC,
        valid,
        cells,
        clearRows,
        clearCols,
        color: piece.color,
      };
    },
    []
  );

  const scheduleGameOverCheck = useCallback((nextGrid: BoardGrid, nextTray: PieceInstance[]) => {
    if (gameOverTimerRef.current) {
      clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    if (!canAnyPieceFit(nextGrid, nextTray)) {
      soundEngine.playGameOver();
      gameOverTimerRef.current = window.setTimeout(() => {
        setPhase('gameover');
        gameOverTimerRef.current = null;
      }, 650);
    }
  }, []);

  const executePlacement = useCallback(
    (pieceIdx: number, anchorR: number, anchorC: number) => {
      const currentTray = trayRef.current;
      const piece = currentTray[pieceIdx];
      if (!piece || piece.used) return false;

      const currentGrid = gridRef.current;
      if (!canPlacePiece(currentGrid, piece.cells, anchorR, anchorC)) {
        soundEngine.playInvalid();
        return false;
      }

      const prevStats = statsRef.current;
      const activeCombo =
        prevStats.movesSinceClear < COMBO_GRACE_MOVES ? prevStats.combo : 0;
      const { nextGrid, placedCells, clearEvent, placePoints } = applyPlacement(
        currentGrid,
        piece,
        anchorR,
        anchorC,
        activeCombo
      );

      let nextScore = prevStats.score + placePoints;
      let nextCombo = activeCombo;
      let nextMovesSinceClear = prevStats.movesSinceClear + 1;
      let nextLines = prevStats.linesCleared;
      let nextMaxCombo = prevStats.maxCombo;
      let nextFish = prevStats.fishCollected;

      if (clearEvent) {
        nextScore += clearEvent.points;
        nextCombo = clearEvent.combo;
        nextMovesSinceClear = 0;
        nextLines += clearEvent.rows.length + clearEvent.cols.length;
        nextMaxCombo = Math.max(nextMaxCombo, clearEvent.combo);
        nextFish += clearEvent.fishCount;
      } else if (nextMovesSinceClear >= COMBO_GRACE_MOVES) {
        nextCombo = 0;
      }

      // Award Palu Es charge every HAMMER_SCORE_INTERVAL points
      let nextHammerCharges = prevStats.hammerCharges;
      let nextHammerScore = prevStats.nextHammerScore;
      while (nextScore >= nextHammerScore) {
        if (nextHammerCharges < MAX_HAMMER_CHARGES) {
          nextHammerCharges++;
        }
        nextHammerScore += HAMMER_SCORE_INTERVAL;
      }

      // Check level progression threshold
      const levelInfo = getLevelInfo(nextScore);
      const didLevelUp = levelInfo.level > prevStats.level;
      let bonusHammerGranted = false;
      if (didLevelUp && nextHammerCharges < MAX_HAMMER_CHARGES) {
        nextHammerCharges++;
        bonusHammerGranted = true;
      }
      const nextHighestLevel = Math.max(prevStats.highestLevel, levelInfo.level);
      if (nextHighestLevel > prevStats.highestLevel) {
        try {
          localStorage.setItem(STORAGE_LEVEL_KEY, String(nextHighestLevel));
        } catch {
          // ignore
        }
      }

      const isNewBest = nextScore > prevStats.bestScore;
      const nextBest = Math.max(prevStats.bestScore, nextScore);
      if (isNewBest) {
        try {
          localStorage.setItem(STORAGE_BEST_KEY, String(nextBest));
        } catch {
          // ignore
        }
      }

      const updatedTray = currentTray.map((p, i) =>
        i === pieceIdx ? { ...p, used: true } : p
      );

      const allUsed = updatedTray.every((p) => p.used);
      const finalTray = allUsed ? generateTray(nextGrid, nextScore) : updatedTray;

      // Update state & 3D board immediately
      gridRef.current = nextGrid;
      trayRef.current = finalTray;
      setGrid(nextGrid);
      setTray(finalTray);
      setActiveIndex(null);
      setStats({
        score: nextScore,
        bestScore: nextBest,
        level: levelInfo.level,
        highestLevel: nextHighestLevel,
        linesCleared: nextLines,
        maxCombo: nextMaxCombo,
        combo: nextCombo,
        movesSinceClear: nextMovesSinceClear,
        piecesPlaced: prevStats.piecesPlaced + 1,
        fishCollected: nextFish,
        hammerCharges: nextHammerCharges,
        nextHammerScore,
        isNewBest: prevStats.isNewBest || isNewBest,
      });

      sceneRef.current?.setHoverPreview(null);
      lastPreviewRef.current = null;
      sceneRef.current?.syncBoard(nextGrid, getFillRatio(nextGrid), placedCells);

      if (clearEvent) {
        const lineCount = clearEvent.rows.length + clearEvent.cols.length;
        soundEngine.playLineClear(lineCount, clearEvent.combo, clearEvent.allClear);
        sceneRef.current?.triggerClearEffect(clearEvent);

        // Compute popup center from cleared cells
        const avgR =
          clearEvent.clearedCells.reduce((s, x) => s + x.r, 0) /
          clearEvent.clearedCells.length;
        const avgC =
          clearEvent.clearedCells.reduce((s, x) => s + x.c, 0) /
          clearEvent.clearedCells.length;

        if (clearEvent.allClear) {
          pushCallout(
            'BERSIH TOTAL!',
            avgR,
            avgC,
            'allclear',
            `+${clearEvent.points}`
          );
        } else if (clearEvent.combo >= 2) {
          pushCallout(
            `KOMBO ×${clearEvent.combo}`,
            avgR,
            avgC,
            'combo',
            `+${clearEvent.points}${clearEvent.fishCount > 0 ? ` · ${clearEvent.fishCount} Ikan` : ''}`
          );
        } else if (clearEvent.fishCount > 0) {
          pushCallout(
            `+${clearEvent.points}`,
            avgR,
            avgC,
            'fish',
            `Ikan Emas +${clearEvent.fishCount * 25}`
          );
        } else {
          pushCallout(
            `+${clearEvent.points}`,
            avgR,
            avgC,
            'score',
            lineCount >= 2 ? `${lineCount} Baris!` : undefined
          );
        }
      } else {
        soundEngine.playPlace(piece.cells.length);
      }

      if (allUsed) {
        soundEngine.playNewTray();
      }

      if (didLevelUp) {
        if (levelUpTimerRef.current) clearTimeout(levelUpTimerRef.current);
        soundEngine.playLevelUp();
        setMapState({
          isLevelUp: true,
          previousLevel: prevStats.level,
          bonusHammer: bonusHammerGranted,
        });
        levelUpTimerRef.current = window.setTimeout(() => {
          levelUpTimerRef.current = null;
          setPhase('levelmap');
        }, 560);
      } else {
        scheduleGameOverCheck(nextGrid, finalTray);
      }
      return true;
    },
    [pushCallout, scheduleGameOverCheck]
  );

  const executeHammerAt = useCallback(
    (centerR: number, centerC: number) => {
      const prevStats = statsRef.current;
      if (prevStats.hammerCharges <= 0) {
        setHammerActive(false);
        return;
      }
      const { nextGrid, clearedCells, fishCount, points } = applyHammer(
        gridRef.current,
        centerR,
        centerC
      );
      if (clearedCells.length === 0) {
        soundEngine.playInvalid();
        return;
      }

      const nextScore = prevStats.score + points;
      const levelInfo = getLevelInfo(nextScore);
      const didLevelUp = levelInfo.level > prevStats.level;
      let nextHammerCharges = prevStats.hammerCharges - 1;
      let bonusHammerGranted = false;
      if (didLevelUp && nextHammerCharges < MAX_HAMMER_CHARGES) {
        nextHammerCharges++;
        bonusHammerGranted = true;
      }
      const nextHighestLevel = Math.max(prevStats.highestLevel, levelInfo.level);
      if (nextHighestLevel > prevStats.highestLevel) {
        try {
          localStorage.setItem(STORAGE_LEVEL_KEY, String(nextHighestLevel));
        } catch {
          // ignore
        }
      }

      const isNewBest = nextScore > prevStats.bestScore;
      const nextBest = Math.max(prevStats.bestScore, nextScore);
      if (isNewBest) {
        try {
          localStorage.setItem(STORAGE_BEST_KEY, String(nextBest));
        } catch {
          // ignore
        }
      }

      gridRef.current = nextGrid;
      setGrid(nextGrid);
      setHammerActive(false);
      sceneRef.current?.setHammerPreview(null);
      lastHammerCoordRef.current = null;
      setStats({
        ...prevStats,
        score: nextScore,
        bestScore: nextBest,
        level: levelInfo.level,
        highestLevel: nextHighestLevel,
        fishCollected: prevStats.fishCollected + fishCount,
        hammerCharges: nextHammerCharges,
        isNewBest: prevStats.isNewBest || isNewBest,
      });

      soundEngine.playHammerSmash();
      sceneRef.current?.syncBoard(nextGrid, getFillRatio(nextGrid));
      sceneRef.current?.triggerHammerEffect(clearedCells);
      pushCallout(`+${points}`, centerR, centerC, 'hammer', 'Palu Es!');

      if (didLevelUp) {
        if (levelUpTimerRef.current) clearTimeout(levelUpTimerRef.current);
        soundEngine.playLevelUp();
        setMapState({
          isLevelUp: true,
          previousLevel: prevStats.level,
          bonusHammer: bonusHammerGranted,
        });
        levelUpTimerRef.current = window.setTimeout(() => {
          levelUpTimerRef.current = null;
          setPhase('levelmap');
        }, 580);
      } else if (gameOverTimerRef.current && canAnyPieceFit(nextGrid, trayRef.current)) {
        clearTimeout(gameOverTimerRef.current);
        gameOverTimerRef.current = null;
      }
    },
    [pushCallout]
  );

  const startNewGame = useCallback(() => {
    if (gameOverTimerRef.current) {
      clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    if (levelUpTimerRef.current) {
      clearTimeout(levelUpTimerRef.current);
      levelUpTimerRef.current = null;
    }
    const freshGrid = createEmptyGrid();
    const freshTray = generateTray(freshGrid, 0);
    const best = readBestScore();
    const bestLvl = readHighestLevel();
    const freshStats = createInitialStats(best, bestLvl);

    gridRef.current = freshGrid;
    trayRef.current = freshTray;
    statsRef.current = freshStats;
    setGrid(freshGrid);
    setTray(freshTray);
    setStats(freshStats);
    setActiveIndex(null);
    setDraggingIndex(null);
    setDragPos(null);
    setHammerActive(false);
    setCallouts([]);
    setPhase('playing');

    sceneRef.current?.setHoverPreview(null);
    sceneRef.current?.setHammerPreview(null);
    sceneRef.current?.syncBoard(freshGrid, 0);
    soundEngine.playStart();
  }, []);

  const returnToMenu = useCallback(() => {
    if (gameOverTimerRef.current) {
      clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    if (levelUpTimerRef.current) {
      clearTimeout(levelUpTimerRef.current);
      levelUpTimerRef.current = null;
    }
    const showcase = createTitleShowcaseGrid();
    gridRef.current = showcase;
    setGrid(showcase);
    setTray([]);
    setActiveIndex(null);
    setDraggingIndex(null);
    setDragPos(null);
    setHammerActive(false);
    setCallouts([]);
    setPhase('title');
    sceneRef.current?.syncBoard(showcase, getFillRatio(showcase));
  }, []);

  const handleOpenMap = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    setMapState({
      isLevelUp: false,
      previousLevel: statsRef.current.level,
      bonusHammer: false,
    });
    setPhase('levelmap');
  }, []);

  const handleContinueFromMap = useCallback(() => {
    setPhase('playing');
    scheduleGameOverCheck(gridRef.current, trayRef.current);
  }, [scheduleGameOverCheck]);

  const handleToggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  }, []);

  const handleToggleMood = useCallback(() => {
    setLightingMood((m) => (m === 'day' ? 'aurora' : 'day'));
  }, []);

  const handleToggleHammer = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    if (hammerActiveRef.current) {
      setHammerActive(false);
      sceneRef.current?.setHammerPreview(null);
      return;
    }
    if (statsRef.current.hammerCharges <= 0) return;
    setActiveIndex(null);
    setDraggingIndex(null);
    setDragPos(null);
    sceneRef.current?.setHoverPreview(null);
    setHammerActive(true);
    soundEngine.playPickup();
  }, []);

  // Tray pointer down starts drag (or toggles selection on quick click)
  const handlePiecePointerDown = useCallback(
    (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
      if (phaseRef.current !== 'playing' || hammerActiveRef.current) return;
      const piece = trayRef.current[idx];
      if (!piece || piece.used) return;
      e.preventDefault();
      e.stopPropagation();

      isTouchDragRef.current = e.pointerType === 'touch';
      dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
      setDraggingIndex(idx);
      setActiveIndex(idx);
      setDragPos({
        x: e.clientX,
        y: e.clientY + (isTouchDragRef.current ? -68 : 0),
      });
      soundEngine.playPickup();
    },
    []
  );

  // Global pointer tracking for smooth drag-and-drop & board hover
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      sceneRef.current?.setPointerNormalized(nx, ny);

      if (phaseRef.current !== 'playing') return;

      // Hammer target mode preview
      if (hammerActiveRef.current) {
        const hit = sceneRef.current?.screenToGridFloat(e.clientX, e.clientY);
        if (hit && hit.inside) {
          const r = Math.min(BOARD_SIZE - 1, Math.max(0, Math.round(hit.r)));
          const c = Math.min(BOARD_SIZE - 1, Math.max(0, Math.round(hit.c)));
          lastHammerCoordRef.current = { r, c };
          sceneRef.current?.setHammerPreview({ r, c, cells: getHammerCells(r, c) });
        } else {
          lastHammerCoordRef.current = null;
          sceneRef.current?.setHammerPreview(null);
        }
        return;
      }

      const dIdx = draggingIndexRef.current;
      if (dIdx !== null) {
        const start = dragStartRef.current;
        if (
          start &&
          !start.moved &&
          Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8
        ) {
          start.moved = true;
        }
        setDragPos({
          x: e.clientX,
          y: e.clientY + (isTouchDragRef.current ? -68 : 0),
        });
        const piece = trayRef.current[dIdx];
        if (piece && !piece.used) {
          const preview = computeSnappedPreview(
            piece,
            e.clientX,
            e.clientY,
            isTouchDragRef.current
          );
          lastPreviewRef.current = preview;
          sceneRef.current?.setHoverPreview(preview);
        }
        return;
      }

      // Click-to-select hover mode
      const aIdx = activeIndexRef.current;
      if (aIdx !== null) {
        const piece = trayRef.current[aIdx];
        if (piece && !piece.used) {
          const preview = computeSnappedPreview(piece, e.clientX, e.clientY, false);
          lastPreviewRef.current = preview;
          sceneRef.current?.setHoverPreview(preview);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;

      const dIdx = draggingIndexRef.current;
      if (dIdx === null) return;

      const start = dragStartRef.current;
      dragStartRef.current = null;
      setDraggingIndex(null);
      setDragPos(null);

      // If the user actually dragged onto the board, drop it there
      if (start?.moved) {
        const piece = trayRef.current[dIdx];
        const preview =
          piece && !piece.used
            ? computeSnappedPreview(piece, e.clientX, e.clientY, isTouchDragRef.current)
            : lastPreviewRef.current;
        if (preview?.valid) {
          executePlacement(dIdx, preview.anchorR, preview.anchorC);
        } else {
          if (preview && !preview.valid) soundEngine.playInvalid();
          sceneRef.current?.setHoverPreview(null);
          lastPreviewRef.current = null;
          setActiveIndex(null);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [computeSnappedPreview, executePlacement]);

  // Board click handler for Hammer mode or click-to-select placement
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phaseRef.current !== 'playing') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      if (hammerActiveRef.current) {
        const hit = sceneRef.current?.screenToGridFloat(e.clientX, e.clientY);
        if (hit && hit.inside) {
          const r = Math.min(BOARD_SIZE - 1, Math.max(0, Math.round(hit.r)));
          const c = Math.min(BOARD_SIZE - 1, Math.max(0, Math.round(hit.c)));
          executeHammerAt(r, c);
        }
        return;
      }

      const aIdx = activeIndexRef.current;
      if (aIdx !== null && draggingIndexRef.current === null) {
        const piece = trayRef.current[aIdx];
        if (!piece || piece.used) return;
        const preview = computeSnappedPreview(piece, e.clientX, e.clientY, false);
        if (preview?.valid) {
          executePlacement(aIdx, preview.anchorR, preview.anchorC);
        } else if (preview) {
          soundEngine.playInvalid();
        }
      }
    },
    [computeSnappedPreview, executeHammerAt, executePlacement]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const curPhase = phaseRef.current;
      if (curPhase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startNewGame();
        }
        return;
      }

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }
      if (e.code === 'KeyL') {
        handleToggleMood();
        return;
      }

      if (e.code === 'Escape') {
        if (curPhase === 'playing') {
          if (hammerActiveRef.current) {
            setHammerActive(false);
            sceneRef.current?.setHammerPreview(null);
          } else if (activeIndexRef.current !== null || draggingIndexRef.current !== null) {
            setActiveIndex(null);
            setDraggingIndex(null);
            setDragPos(null);
            sceneRef.current?.setHoverPreview(null);
          } else {
            setPhase('paused');
          }
        } else if (curPhase === 'paused') {
          setPhase('playing');
        } else if (curPhase === 'levelmap') {
          handleContinueFromMap();
        }
        return;
      }

      if (curPhase === 'levelmap' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleContinueFromMap();
        return;
      }

      if (e.code === 'KeyP' && curPhase === 'playing') {
        handleOpenMap();
        return;
      }

      if (e.code === 'KeyR' && (curPhase === 'playing' || curPhase === 'paused' || curPhase === 'gameover')) {
        startNewGame();
        return;
      }

      if (curPhase === 'playing') {
        if (e.code === 'KeyH') {
          handleToggleHammer();
        } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
          const idx = Number(e.code.replace('Digit', '')) - 1;
          const piece = trayRef.current[idx];
          if (piece && !piece.used) {
            setHammerActive(false);
            sceneRef.current?.setHammerPreview(null);
            setActiveIndex((prev) => (prev === idx ? null : idx));
            soundEngine.playPickup();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleContinueFromMap, handleOpenMap, handleToggleHammer, handleToggleMood, handleToggleMute, startNewGame]);

  // Precompute which remaining pieces can fit anywhere for clear visual cues
  const canFitMap = useMemo(() => {
    return tray.map((piece) => {
      if (piece.used) return true;
      for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
        for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
          if (canPlacePiece(grid, piece.cells, r, c)) return true;
        }
      }
      return false;
    });
  }, [grid, tray]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#c6e5f7]">
      {/* Isolated full-bleed 3D WebGL canvas container */}
      <div
        ref={canvasMountRef}
        onPointerDown={handleCanvasPointerDown}
        className={`fixed inset-0 z-0 ${
          hammerActive
            ? 'cursor-crosshair'
            : activeIndex !== null
              ? 'cursor-pointer'
              : 'cursor-default'
        }`}
      />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2944] p-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/20 bg-[#163a5f] p-6">
            <h1 className="font-display text-2xl font-bold">WebGL Tidak Tersedia</h1>
            <p className="mt-2 text-sm text-[#b9dcf5]">
              Perangkat atau browser ini belum mendukung grafis 3D WebGL untuk menjalankan Pinguin Blast.
            </p>
          </div>
        </div>
      )}

      {phase === 'title' && (
        <TitleOverlay
          bestScore={stats.bestScore}
          highestLevel={stats.highestLevel}
          muted={muted}
          lightingMood={lightingMood}
          onStart={startNewGame}
          onToggleMute={handleToggleMute}
          onToggleMood={handleToggleMood}
        />
      )}

      {(phase === 'playing' || phase === 'paused' || phase === 'levelmap' || phase === 'gameover') && (
        <GameHud
          stats={stats}
          tray={tray}
          activeIndex={activeIndex}
          draggingIndex={draggingIndex}
          dragPos={dragPos}
          hammerActive={hammerActive}
          muted={muted}
          lightingMood={lightingMood}
          canFitMap={canFitMap}
          onPiecePointerDown={handlePiecePointerDown}
          onToggleHammer={handleToggleHammer}
          onOpenMap={handleOpenMap}
          onToggleMute={handleToggleMute}
          onToggleMood={handleToggleMood}
          onPause={() => setPhase('paused')}
        />
      )}

      <FloatingPopups callouts={callouts} />

      {phase === 'levelmap' && (
        <LevelMapModal
          score={stats.score}
          level={stats.level}
          isLevelUp={mapState.isLevelUp}
          previousLevel={mapState.previousLevel}
          bonusHammerGranted={mapState.bonusHammer}
          onContinue={handleContinueFromMap}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={() => setPhase('playing')}
          onRestart={startNewGame}
          onMenu={returnToMenu}
        />
      )}

      {phase === 'gameover' && (
        <GameOverModal
          stats={stats}
          onRestart={startNewGame}
          onMenu={returnToMenu}
        />
      )}
    </div>
  );
}
