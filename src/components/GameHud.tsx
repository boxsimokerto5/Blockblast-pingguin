import {
  Hammer,
  MapPin,
  Moon,
  Pause,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  HAMMER_SCORE_INTERVAL,
  type GameStats,
  type LightingMood,
  type PieceInstance,
} from '../game/types';
import { getLevelInfo } from '../game/levels';
import { PiecePreview } from './PiecePreview';

interface GameHudProps {
  stats: GameStats;
  tray: PieceInstance[];
  activeIndex: number | null;
  draggingIndex: number | null;
  dragPos: { x: number; y: number } | null;
  hammerActive: boolean;
  muted: boolean;
  lightingMood: LightingMood;
  canFitMap: boolean[];
  onPiecePointerDown: (index: number, e: React.PointerEvent<HTMLButtonElement>) => void;
  onToggleHammer: () => void;
  onOpenMap: () => void;
  onToggleMute: () => void;
  onToggleMood: () => void;
  onPause: () => void;
}

export function GameHud({
  stats,
  tray,
  activeIndex,
  draggingIndex,
  dragPos,
  hammerActive,
  muted,
  lightingMood,
  canFitMap,
  onPiecePointerDown,
  onToggleHammer,
  onOpenMap,
  onToggleMute,
  onToggleMood,
  onPause,
}: GameHudProps) {
  const isNight = lightingMood === 'aurora';
  const progressIntoHammer =
    (stats.score % HAMMER_SCORE_INTERVAL) / HAMMER_SCORE_INTERVAL;
  const levelInfo = getLevelInfo(stats.score);

  return (
    <>
      {/* Top Perimeter HUD — zero backdrop-filter over WebGL */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2.5 p-3 sm:gap-3 sm:p-5">
        {/* Left: Score, Best Score & Clickable Level Target Progress */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/25 bg-[#0f2944]/82 px-3.5 py-2 text-white shadow-lg sm:px-4">
            <div className="flex flex-col leading-none">
              <span className="text-[11px] font-semibold tracking-wide text-[#9fd4fa]">
                Skor
              </span>
              <span className="font-display text-2xl font-bold tabular-nums sm:text-3xl">
                {stats.score.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="h-8 w-px bg-white/18" />
            <div className="flex flex-col leading-none">
              <span className="flex items-center gap-1 text-[11px] font-semibold text-[#ffd77d]">
                <Trophy className="h-3 w-3" />
                Terbaik
              </span>
              <span className="font-display text-lg font-bold tabular-nums text-[#fff0c2] sm:text-xl">
                {stats.bestScore.toLocaleString('id-ID')}
              </span>
            </div>
            {stats.combo >= 2 && (
              <>
                <div className="h-8 w-px bg-white/18" />
                <div className="flex flex-col leading-none">
                  <span className="text-[11px] font-semibold text-[#ffbf69]">
                    Kombo
                  </span>
                  <span className="font-display text-xl font-bold tabular-nums text-[#ff9f1c]">
                    ×{stats.combo}
                  </span>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenMap}
            aria-label={`Buka peta perjalanan Level ${levelInfo.level}`}
            className="pointer-events-auto flex flex-col justify-center gap-1 rounded-2xl border border-white/25 bg-[#0f2944]/82 px-3.5 py-2 text-left text-white shadow-lg transition-transform duration-150 hover:scale-[1.03] hover:bg-[#163a5f]/90 active:scale-[0.98] cursor-pointer"
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap leading-none">
              <MapPin className="h-3.5 w-3.5 text-[#ef6351]" />
              <span className="font-display text-sm font-bold text-white sm:text-base">
                Lv {levelInfo.level}
              </span>
              <span className="hidden text-xs font-semibold text-[#a8d6f7] sm:inline">
                · {levelInfo.name}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#091c31] sm:w-28">
                <div
                  className="h-full rounded-full bg-[#ffd166] transition-all duration-300"
                  style={{ width: `${Math.round(levelInfo.progress * 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-bold tabular-nums text-[#ffd77d]">
                {levelInfo.targetScore.toLocaleString('id-ID')}
              </span>
            </div>
          </button>
        </div>

        {/* Right: Action Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleHammer}
            disabled={stats.hammerCharges <= 0 && !hammerActive}
            aria-label="Gunakan Palu Es 3×3"
            className={`pointer-events-auto relative flex h-11 items-center gap-1.5 overflow-hidden rounded-xl border px-3 text-sm font-bold shadow-md transition-transform duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              hammerActive
                ? 'border-[#ffe57f] bg-[#ef6351] text-white scale-105'
                : stats.hammerCharges > 0
                  ? 'border-white/30 bg-[#0f2944]/82 text-white hover:bg-[#163a5f]/90 hover:scale-105 active:scale-95'
                  : 'border-white/15 bg-[#0f2944]/55 text-white/45 cursor-not-allowed'
            }`}
          >
            {/* Subtle charge progress strip along bottom */}
            {stats.hammerCharges < 3 && (
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-[#38bdf8]/85"
                style={{ width: `${Math.round(progressIntoHammer * 100)}%` }}
              />
            )}
            <Hammer className="h-4 w-4 text-[#ffd166]" />
            <span className="hidden sm:inline">Palu Es</span>
            <span className="font-display tabular-nums text-xs sm:text-sm">
              {stats.hammerCharges}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMood}
            aria-label={isNight ? 'Mode Siang' : 'Mode Aurora'}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-[#0f2944]/82 text-white shadow-md transition-transform duration-150 hover:scale-105 hover:bg-[#163a5f]/90 active:scale-95 cursor-pointer"
          >
            {isNight ? (
              <Sun className="h-5 w-5 text-[#ffd166]" />
            ) : (
              <Moon className="h-5 w-5 text-[#cbe7ff]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-[#0f2944]/82 text-white shadow-md transition-transform duration-150 hover:scale-105 hover:bg-[#163a5f]/90 active:scale-95 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-[#ffa192]" />
            ) : (
              <Volume2 className="h-5 w-5 text-white" />
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Jeda permainan"
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-[#0f2944]/82 text-white shadow-md transition-transform duration-150 hover:scale-105 hover:bg-[#163a5f]/90 active:scale-95 cursor-pointer"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Hammer Mode Banner */}
      {hammerActive && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex justify-center px-4">
          <div className="rounded-xl border border-[#ffe57f]/70 bg-[#b83728]/92 px-4 py-1.5 text-xs font-bold text-white shadow-lg sm:text-sm">
            Ketuk kotak di papan untuk memecahkan area 3×3 · Esc batal
          </div>
        </div>
      )}

      {/* Bottom Compact 3-Piece Tray Dock — zero backdrop-filter */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-3 sm:p-4">
        <div className="pointer-events-auto flex w-full max-w-[540px] items-stretch justify-between gap-2.5 rounded-2xl border border-white/28 bg-[#0f2944]/84 p-2.5 shadow-[0_12px_30px_rgba(9,25,44,0.42)] sm:gap-3 sm:p-3">
          {tray.map((piece, idx) => {
            const isSelected = activeIndex === idx && draggingIndex === null;
            const isDragged = draggingIndex === idx;
            const fits = canFitMap[idx] ?? true;

            // Scale cell preview down nicely for large 3x3 or 1x5 shapes
            const maxDim = Math.max(piece.rows, piece.cols);
            const cellPx = maxDim >= 5 ? 16 : maxDim === 4 ? 19 : maxDim === 3 ? 21 : 24;

            return (
              <button
                key={piece.uid}
                type="button"
                disabled={piece.used || hammerActive}
                onPointerDown={(e) => onPiecePointerDown(idx, e)}
                aria-label={`Balok ${idx + 1}${!fits ? ' (tidak muat)' : ''}`}
                className={`relative flex h-[92px] flex-1 items-center justify-center rounded-xl border transition-transform duration-150 sm:h-[104px] ${
                  piece.used
                    ? 'border-white/5 bg-[#0a1d31]/35 cursor-default'
                    : isSelected
                      ? 'border-[#ffd166] bg-[#1c456e]/92 -translate-y-1 shadow-[0_0_0_2px_rgba(255,209,102,0.5)] cursor-grab'
                      : isDragged
                        ? 'border-white/15 bg-[#0c233b]/55 opacity-30 cursor-grabbing'
                        : !fits
                          ? 'border-white/10 bg-[#142c47]/65 cursor-not-allowed'
                          : 'border-white/18 bg-[#163656]/80 hover:border-white/40 hover:bg-[#1b4168]/90 hover:-translate-y-0.5 cursor-grab'
                }`}
              >
                {!piece.used && (
                  <PiecePreview
                    piece={piece}
                    cellPx={cellPx}
                    dimmed={!fits && !isDragged}
                  />
                )}
                {!piece.used && !fits && (
                  <span className="absolute bottom-1 text-[10px] font-bold text-[#ffad9e]">
                    Penuh
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating drag follower (only subtle offset while dragging outside/over board) */}
      {draggingIndex !== null && dragPos && tray[draggingIndex] && !tray[draggingIndex].used && (
        <div
          className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-1/2 opacity-85 drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]"
          style={{ left: dragPos.x, top: dragPos.y }}
        >
          <PiecePreview piece={tray[draggingIndex]} cellPx={28} />
        </div>
      )}
    </>
  );
}
