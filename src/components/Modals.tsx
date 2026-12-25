import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import type { GameStats } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export function PauseModal({ onResume, onRestart, onMenu }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#091c31]/62 p-4">
      <div className="animate-modal-enter w-full max-w-xs rounded-3xl border border-white/25 bg-[#112d4a]/96 p-6 text-center text-white shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-tight">Jeda</h2>
        <p className="mt-1 text-sm text-[#a6d5f7]">
          Pipi menunggu langkahmu berikutnya.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="font-display flex w-full items-center justify-center gap-2 rounded-2xl bg-[#29a3e8] py-3 text-lg font-bold text-white shadow-[0_5px_0_#156499] transition-transform duration-150 hover:bg-[#3cb0f0] active:translate-y-0.5 cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" />
            Lanjutkan
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-[#1a3e63] py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#22507e] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Ulangi Permainan
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold text-[#b8ddf7] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Ke Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  stats: GameStats;
  onRestart: () => void;
  onMenu: () => void;
}

export function GameOverModal({ stats, onRestart, onMenu }: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#091c31]/68 p-4">
      <div className="animate-modal-enter w-full max-w-sm rounded-3xl border border-white/28 bg-[#112d4a]/96 p-6 text-center text-white shadow-2xl">
        {stats.isNewBest && (
          <div className="mb-2 flex items-center justify-center gap-1.5 text-sm font-bold text-[#ffd166]">
            <Trophy className="h-4 w-4" />
            <span>Rekor Baru</span>
          </div>
        )}
        <h2 className="font-display text-3xl font-bold tracking-tight">
          Permainan Selesai
        </h2>
        <p className="mt-1 text-sm text-[#a6d5f7]">
          Tidak ada ruang tersisa untuk balok berikutnya.
        </p>

        {/* Primary score display */}
        <div className="mt-5 rounded-2xl border border-white/12 bg-[#0b1f36] py-4">
          <div className="text-xs font-semibold text-[#9fd4fa]">Skor Akhir</div>
          <div className="font-display text-5xl font-bold tabular-nums text-white">
            {stats.score.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#ffd77d] tabular-nums">
            <span>Terbaik · {stats.bestScore.toLocaleString('id-ID')}</span>
          </div>
        </div>

        {/* Clean secondary stats row without pill boxes */}
        <div className="mt-4 grid grid-cols-4 divide-x divide-white/12 text-center">
          <div className="px-1.5">
            <div className="font-display text-xl font-bold tabular-nums text-[#7cc8ff]">
              Lv {stats.level}
            </div>
            <div className="text-[10px] font-medium text-[#9cc9eb]">Level</div>
          </div>
          <div className="px-1.5">
            <div className="font-display text-xl font-bold tabular-nums text-white">
              {stats.linesCleared}
            </div>
            <div className="text-[10px] font-medium text-[#9cc9eb]">Baris</div>
          </div>
          <div className="px-1.5">
            <div className="font-display text-xl font-bold tabular-nums text-[#ffbf69]">
              ×{Math.max(1, stats.maxCombo)}
            </div>
            <div className="text-[10px] font-medium text-[#9cc9eb]">Kombo</div>
          </div>
          <div className="px-1.5">
            <div className="font-display text-xl font-bold tabular-nums text-[#ffe066]">
              {stats.fishCollected}
            </div>
            <div className="text-[10px] font-medium text-[#9cc9eb]">Ikan</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="font-display flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#fff3b0]/65 bg-[#ef6351] py-3.5 text-xl font-bold text-white shadow-[0_6px_0_#a63223] transition-transform duration-150 hover:bg-[#f47160] active:translate-y-0.5 cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold text-[#b8ddf7] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Ke Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
}
