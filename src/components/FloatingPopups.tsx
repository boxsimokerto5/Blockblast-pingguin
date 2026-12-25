import type { FloatingCallout } from '../game/types';

interface FloatingPopupsProps {
  callouts: FloatingCallout[];
}

export function FloatingPopups({ callouts }: FloatingPopupsProps) {
  if (callouts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {callouts.map((c) => {
        const toneClass =
          c.tone === 'allclear'
            ? 'text-[#ffe066]'
            : c.tone === 'combo'
              ? 'text-[#ffbe3b]'
              : c.tone === 'fish'
                ? 'text-[#ffd43b]'
                : c.tone === 'hammer'
                  ? 'text-[#ff8b73]'
                  : 'text-white';
        const textSize =
          c.tone === 'allclear'
            ? 'text-3xl sm:text-4xl'
            : c.tone === 'combo'
              ? 'text-2xl sm:text-3xl'
              : 'text-xl sm:text-2xl';

        return (
          <div
            key={c.id}
            style={{ left: `${c.xPct}%`, top: `${c.yPct}%` }}
            className="animate-popup absolute flex flex-col items-center whitespace-nowrap"
          >
            <span
              className={`font-display font-bold tracking-tight drop-shadow-[0_3px_6px_rgba(12,30,52,0.75)] ${toneClass} ${textSize}`}
            >
              {c.text}
            </span>
            {c.subtext && (
              <span className="font-display text-sm font-semibold text-white drop-shadow-[0_2px_4px_rgba(12,30,52,0.8)]">
                {c.subtext}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
