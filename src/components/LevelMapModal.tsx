import { useEffect, useMemo, useState } from 'react';
import { Check, Flag, Hammer, Lock, MapPin, Play, Trophy } from 'lucide-react';
import { LEVEL_WAYPOINTS, getLevelInfo } from '../game/levels';

const MAP_IMAGE_PATH = '/src/assets/images/arctic_overhead_map_1798207843757.jpg';

interface LevelMapModalProps {
  score: number;
  level: number;
  isLevelUp: boolean;
  previousLevel?: number;
  bonusHammerGranted?: boolean;
  onContinue: () => void;
}

/** Smooth Catmull-Rom-inspired quadratic bezier SVG path through waypoints */
function buildRoutePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const mx = (p0.x + p1.x) / 2;
    const my = (p0.y + p1.y) / 2;
    d += ` Q ${p0.x} ${p0.y} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function PenguinMarkerSvg() {
  return (
    <svg
      viewBox="0 0 48 56"
      className="h-12 w-10 drop-shadow-[0_4px_8px_rgba(9,25,44,0.45)] sm:h-14 sm:w-12"
      aria-hidden="true"
    >
      {/* Pointer pin drop base */}
      <path
        d="M24 54 C24 54 42 36 42 22 C42 11 34 3 24 3 C14 3 6 11 6 22 C6 36 24 54 24 54 Z"
        fill="#ef6351"
        stroke="#fff6e0"
        strokeWidth="3"
      />
      {/* Mini penguin avatar inside pin */}
      <circle cx="24" cy="21" r="11.5" fill="#1d2d44" />
      <ellipse cx="24" cy="24.5" rx="7.6" ry="6.8" fill="#f6f9fc" />
      <circle cx="20.2" cy="19.5" r="2.1" fill="#0f172a" />
      <circle cx="27.8" cy="19.5" r="2.1" fill="#0f172a" />
      <circle cx="20.9" cy="18.7" r="0.8" fill="#ffffff" />
      <circle cx="28.5" cy="18.7" r="0.8" fill="#ffffff" />
      <polygon points="24,20.5 21,23.8 27,23.8" fill="#f5a623" />
    </svg>
  );
}

/** Inline SVG pine-tree & snowdrift fallback if image asset ever fails to load */
function AerialFallbackBackground() {
  const pines = [
    [6, 16, 1.1], [11, 22, 0.9], [18, 12, 1.2], [28, 14, 1.0],
    [41, 22, 0.95], [51, 24, 1.15], [88, 16, 1.2], [93, 28, 1.05],
    [9, 44, 1.0], [8, 68, 1.1], [20, 89, 1.15], [46, 89, 1.0],
    [67, 88, 1.2], [85, 84, 1.05], [91, 66, 1.15],
  ];
  return (
    <div className="absolute inset-0 bg-[#e6f3fb]">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="snowGround" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4f9fd" />
            <stop offset="55%" stopColor="#e2eff8" />
            <stop offset="100%" stopColor="#cfe5f5" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill="url(#snowGround)" />
        {/* Winding frozen river */}
        <path
          d="M 4 98 C 18 76, 36 86, 48 64 C 58 46, 78 62, 82 36 C 85 20, 62 14, 60 0"
          fill="none"
          stroke="#b8ddf2"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M 4 98 C 18 76, 36 86, 48 64 C 58 46, 78 62, 82 36 C 85 20, 62 14, 60 0"
          fill="none"
          stroke="#d9f0fc"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Overhead pine clusters */}
        {pines.map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x}, ${y}) scale(${s})`}>
            <circle cx="0.6" cy="0.8" r="3.6" fill="#9ebcd4" opacity="0.55" />
            <circle r="3.2" fill="#2d4c54" />
            <circle r="2.2" fill="#476e75" />
            <circle cx="-0.4" cy="-0.4" r="1.2" fill="#eef6fb" opacity="0.88" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function LevelMapModal({
  score,
  level,
  isLevelUp,
  previousLevel,
  bonusHammerGranted = false,
  onContinue,
}: LevelMapModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const info = useMemo(() => getLevelInfo(score), [score]);

  // Animate the penguin marker sliding smoothly from the previous waypoint to the new one
  const currentIdx = Math.min(LEVEL_WAYPOINTS.length - 1, Math.max(0, level - 1));
  const startIdx = isLevelUp
    ? Math.max(0, Math.min(LEVEL_WAYPOINTS.length - 1, (previousLevel ?? level - 1) - 1))
    : currentIdx;

  const [markerIdx, setMarkerIdx] = useState(startIdx);

  useEffect(() => {
    if (!isLevelUp) {
      setMarkerIdx(currentIdx);
      return;
    }
    setMarkerIdx(startIdx);
    const timer = window.setTimeout(() => {
      setMarkerIdx(currentIdx);
    }, 180);
    return () => clearTimeout(timer);
  }, [currentIdx, isLevelUp, startIdx]);

  const allPoints = useMemo(
    () => LEVEL_WAYPOINTS.map((wp) => ({ x: wp.xPct, y: wp.yPct })),
    []
  );
  const fullPath = useMemo(() => buildRoutePath(allPoints), [allPoints]);

  // Completed segment connects start up to the active waypoint
  const completedPoints = useMemo(
    () => allPoints.slice(0, Math.max(1, markerIdx + 1)),
    [allPoints, markerIdx]
  );
  const completedPath = useMemo(() => buildRoutePath(completedPoints), [completedPoints]);

  const markerWp = LEVEL_WAYPOINTS[markerIdx] ?? LEVEL_WAYPOINTS[0];
  const currentWp = LEVEL_WAYPOINTS[currentIdx] ?? LEVEL_WAYPOINTS[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#091c31]/74 p-3 sm:p-6">
      <div className="animate-modal-enter relative flex w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/35 bg-[#0f2944] shadow-[0_24px_60px_rgba(4,16,32,0.65)]">
        {/* Top Banner Header (solid surface — no backdrop-filter) */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-[#0f2944] px-5 py-3.5 text-white sm:px-6">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold tracking-wide text-[#7cc8ff]">
              {isLevelUp ? 'Tujuan Baru Tercapai!' : 'Peta Perjalanan Salju'}
            </span>
            <h2 className="font-display flex items-center gap-2 text-2xl font-bold leading-tight sm:text-3xl">
              <span>Level {info.level}</span>
              <span className="text-[#ffd166]">·</span>
              <span className="text-[#fff0c2]">{info.name}</span>
            </h2>
          </div>

          <div className="flex items-center gap-4 text-right">
            {isLevelUp && bonusHammerGranted && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#ffd166]/45 bg-[#294a6e] px-3 py-1.5 text-xs font-bold text-[#ffe57f] sm:text-sm">
                <Hammer className="h-4 w-4 text-[#ffd166]" />
                <span>+1 Palu Es</span>
              </div>
            )}
            <div className="flex flex-col leading-tight">
              <span className="text-[11px] font-semibold text-[#9fd4fa]">
                Target Berikutnya
              </span>
              <span className="font-display text-lg font-bold tabular-nums text-white sm:text-xl">
                {score.toLocaleString('id-ID')} / {info.targetScore.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>

        {/* Overhead Aerial Snowy Pine Forest Map Stage */}
        <div className="relative aspect-[16/9] w-full max-h-[60vh] overflow-hidden bg-[#d8ecf8]">
          {/* Fallback SVG overhead landscape underneath */}
          <AerialFallbackBackground />

          {/* Generated aerial top-down snowy forest photo/illustration */}
          {!imgFailed && (
            <img
              src={MAP_IMAGE_PATH}
              alt="Pemandangan dari atas hutan cemara bersalju dan sungai es"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {/* Soft vignette around edges for crisp pin contrast */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(16,42,70,0.02) 48%, rgba(9,25,44,0.38) 100%)',
            }}
          />

          {/* SVG Winding Expedition Path */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Outer soft halo under full route for legibility on white snow */}
            <path
              d={fullPath}
              fill="none"
              stroke="rgba(16,42,70,0.35)"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            {/* Upcoming dashed snow trail */}
            <path
              d={fullPath}
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.15"
              strokeDasharray="2.2 2.4"
              strokeLinecap="round"
            />
            {/* Completed warm trail */}
            <path
              d={completedPath}
              fill="none"
              stroke="#ef6351"
              strokeWidth="1.6"
              strokeLinecap="round"
              className="transition-all duration-700 ease-out"
            />
          </svg>

          {/* Waypoint Location Nodes */}
          {LEVEL_WAYPOINTS.map((wp, idx) => {
            const isCompleted = idx < markerIdx;
            const isCurrent = idx === currentIdx;
            const isLocked = idx > currentIdx;
            const isFinal = idx === LEVEL_WAYPOINTS.length - 1;

            // Keep labels from clipping top/bottom edges
            const labelAbove = wp.yPct > 65 || isFinal;

            return (
              <div
                key={wp.level}
                style={{ left: `${wp.xPct}%`, top: `${wp.yPct}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                {/* Node Circle */}
                <div
                  className={`flex items-center justify-center rounded-full border-2 shadow-[0_4px_10px_rgba(9,25,44,0.45)] transition-transform duration-300 ${
                    isCurrent
                      ? 'h-9 w-9 border-[#fff5d6] bg-[#ef6351] text-white scale-110 sm:h-10 sm:w-10'
                      : isCompleted
                        ? 'h-7 w-7 border-white bg-[#20bf8c] text-white sm:h-8 sm:w-8'
                        : 'h-7 w-7 border-[#cfe5f5] bg-[#163452]/88 text-[#9fc7e8] sm:h-8 sm:w-8'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4 stroke-[3]" />
                  ) : isFinal && !isCurrent ? (
                    <Flag className="h-3.5 w-3.5 text-[#ffd166]" />
                  ) : isCurrent ? (
                    <MapPin className="h-4 w-4 stroke-[2.5]" />
                  ) : isLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <span className="font-display text-xs font-bold">{wp.level}</span>
                  )}
                </div>

                {/* Location label & score threshold */}
                <div
                  className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg px-2 py-0.5 text-center shadow-md ${
                    labelAbove ? 'bottom-full mb-2' : 'top-full mt-2'
                  } ${
                    isCurrent
                      ? 'border border-[#ffe57f]/80 bg-[#0f2944]/95 text-white'
                      : 'border border-white/20 bg-[#0f2944]/84 text-[#e3f2fd]'
                  }`}
                >
                  <div className="font-display text-[11px] font-bold leading-tight sm:text-xs">
                    {wp.level}. {wp.name}
                  </div>
                  <div className="text-[10px] font-semibold leading-tight text-[#ffd77d] tabular-nums">
                    {wp.startScore === 0
                      ? 'Mulai'
                      : `${wp.startScore.toLocaleString('id-ID')} poin`}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Gliding Penguin Location Marker */}
          <div
            style={{ left: `${markerWp.xPct}%`, top: `${markerWp.yPct}%` }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-[118%] transition-all duration-700 ease-out"
          >
            <PenguinMarkerSvg />
          </div>
        </div>

        {/* Bottom Progress Strip & Action Button */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 bg-[#0f2944] px-5 py-3.5 text-white sm:px-6">
          <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#b8ddf7]">
              <span>
                {info.isSummit
                  ? `Menuju ${info.nextName}`
                  : `Menuju ${info.nextName} (${info.targetScore.toLocaleString('id-ID')} poin)`}
              </span>
              <span className="tabular-nums text-[#ffd77d]">
                {Math.round(info.progress * 100)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#091c31]">
              <div
                className="h-full rounded-full bg-[#ffd166] transition-all duration-500 ease-out"
                style={{ width: `${Math.round(info.progress * 100)}%` }}
              />
            </div>
            {currentWp && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8ebee0]">
                <Trophy className="h-3.5 w-3.5 text-[#ffd166]" />
                <span>
                  {isLevelUp
                    ? `Selamat! Kamu tiba di ${currentWp.name}.`
                    : `Kurang ${Math.max(0, info.targetScore - score).toLocaleString('id-ID')} poin untuk tujuan berikutnya.`}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="font-display flex items-center gap-2 rounded-2xl border-2 border-[#fff3b0]/70 bg-[#ef6351] px-7 py-2.5 text-lg font-bold text-white shadow-[0_5px_0_#a63223] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#f47160] active:translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" />
            {isLevelUp ? 'Lanjut Bermain' : 'Kembali Bermain'}
          </button>
        </div>
      </div>
    </div>
  );
}
