import { Play, Trophy, Volume2, VolumeX, Sun, Moon } from 'lucide-react';
import type { LightingMood } from '../game/types';

interface TitleOverlayProps {
  bestScore: number;
  highestLevel: number;
  muted: boolean;
  lightingMood: LightingMood;
  onStart: () => void;
  onToggleMute: () => void;
  onToggleMood: () => void;
}

export function TitleOverlay({
  bestScore,
  highestLevel,
  muted,
  lightingMood,
  onStart,
  onToggleMute,
  onToggleMood,
}: TitleOverlayProps) {
  const isNight = lightingMood === 'aurora';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
      {/* Subtle utility controls top-right */}
      <div className="flex items-start justify-end gap-2.5">
        <button
          type="button"
          onClick={onToggleMood}
          aria-label={isNight ? 'Ganti ke suasana siang' : 'Ganti ke suasana aurora'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/30 bg-[#112a46]/75 text-white shadow-md transition-transform duration-150 hover:scale-105 hover:bg-[#17395f]/85 active:scale-95"
        >
          {isNight ? <Sun className="h-5 w-5 text-[#ffd166]" /> : <Moon className="h-5 w-5 text-[#cbe7ff]" />}
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/30 bg-[#112a46]/75 text-white shadow-md transition-transform duration-150 hover:scale-105 hover:bg-[#17395f]/85 active:scale-95"
        >
          {muted ? <VolumeX className="h-5 w-5 text-[#ffa192]" /> : <Volume2 className="h-5 w-5 text-white" />}
        </button>
      </div>

      {/* Title lockup floating cleanly above/bottom leaving the live 3D board & penguin as the focal star */}
      <div className="mx-auto flex w-full max-w-md flex-col items-center pb-4 text-center sm:pb-6">
        {/* Bespoke SVG Title Lockup */}
        <svg
          viewBox="0 0 420 112"
          className="mb-1 h-auto w-[280px] drop-shadow-[0_6px_14px_rgba(12,35,64,0.45)] sm:w-[370px]"
          aria-label="Pinguin Blast"
        >
          <defs>
            <linearGradient id="titleIceGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#d8f1ff" />
              <stop offset="100%" stopColor="#7cc8ff" />
            </linearGradient>
            <linearGradient id="titleGoldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="60%" stopColor="#ffbe2e" />
              <stop offset="100%" stopColor="#e67e00" />
            </linearGradient>
          </defs>
          {/* Minimal ice crystal emblem crown */}
          <g transform="translate(210, 18)">
            <polygon
              points="0,-14 6,-4 18,-3 8,4 11,14 0,8 -11,14 -8,4 -18,-3 -6,-4"
              fill="url(#titleGoldGrad)"
              stroke="#12304f"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
          <text
            x="210"
            y="72"
            textAnchor="middle"
            fontFamily="Fredoka, ui-rounded, sans-serif"
            fontSize="54"
            fontWeight="700"
            fill="url(#titleIceGrad)"
            stroke="#102b48"
            strokeWidth="10"
            paintOrder="stroke fill"
            letterSpacing="1"
          >
            Pinguin
          </text>
          <text
            x="210"
            y="104"
            textAnchor="middle"
            fontFamily="Fredoka, ui-rounded, sans-serif"
            fontSize="36"
            fontWeight="700"
            fill="url(#titleGoldGrad)"
            stroke="#102b48"
            strokeWidth="8"
            paintOrder="stroke fill"
            letterSpacing="4"
          >
            BLAST
          </text>
        </svg>

        {bestScore > 0 && (
          <div className="mb-4 flex items-center gap-1.5 text-sm font-bold text-[#102b48] tabular-nums drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)]">
            <Trophy className="h-4 w-4 text-[#e67e00]" />
            <span className={isNight ? 'text-[#e2f2ff] drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]' : 'text-[#102b48]'}>
              Terbaik · {bestScore.toLocaleString('id-ID')} · Lv {highestLevel}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onStart}
          className="pointer-events-auto font-display flex items-center gap-2.5 rounded-2xl border-2 border-[#fff3b0]/70 bg-[#ef6351] px-9 py-3.5 text-xl font-bold text-white shadow-[0_8px_0_#a63223,0_14px_26px_rgba(12,35,64,0.38)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#f47160] active:translate-y-1 active:shadow-[0_3px_0_#a63223] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="h-6 w-6 fill-current" />
          Mulai Bermain
        </button>

        <p
          className={`mt-4 text-xs font-semibold tracking-wide sm:text-sm ${
            isNight
              ? 'text-[#d4ebff] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
              : 'text-[#143352] drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]'
          }`}
        >
          Seret balok ke papan · R Ulang · Esc Jeda
        </p>
      </div>
    </div>
  );
}
