import { BLOCK_PALETTE, type PieceInstance } from '../game/types';

interface PiecePreviewProps {
  piece: PieceInstance;
  cellPx?: number;
  dimmed?: boolean;
  className?: string;
}

function EmblemIcon({
  emblem,
  hasFish,
  cx,
  cy,
  size,
}: {
  emblem: (typeof BLOCK_PALETTE)['glacier']['emblem'];
  hasFish: boolean;
  cx: number;
  cy: number;
  size: number;
}) {
  if (hasFish) {
    return (
      <g transform={`translate(${cx}, ${cy})`}>
        <circle r={size * 0.42} fill="#ffe57f" opacity={0.95} />
        <ellipse
          cx={-size * 0.06}
          cy={0}
          rx={size * 0.24}
          ry={size * 0.15}
          fill="#fffdf0"
          stroke="#9a5400"
          strokeWidth={Math.max(1.2, size * 0.055)}
        />
        <polygon
          points={`${size * 0.13},0 ${size * 0.31},${-size * 0.13} ${size * 0.31},${size * 0.13}`}
          fill="#fffdf0"
          stroke="#9a5400"
          strokeWidth={Math.max(1.1, size * 0.05)}
          strokeLinejoin="round"
        />
        <circle cx={-size * 0.16} cy={-size * 0.03} r={size * 0.04} fill="#3b1d00" />
      </g>
    );
  }

  const stroke = 'rgba(255,255,255,0.48)';
  const fill = 'rgba(255,255,255,0.22)';
  const sw = Math.max(1.2, size * 0.06);
  const r = size * 0.24;

  if (emblem === 'diamond') {
    return (
      <polygon
        points={`${cx},${cy - r} ${cx + r * 0.85},${cy} ${cx},${cy + r} ${cx - r * 0.85},${cy}`}
        fill={fill}
        stroke={stroke}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
    );
  }
  if (emblem === 'star') {
    return (
      <path
        d={`M ${cx} ${cy - r} L ${cx + r * 0.28} ${cy - r * 0.28} L ${cx + r} ${cy} L ${cx + r * 0.28} ${cy + r * 0.28} L ${cx} ${cy + r} L ${cx - r * 0.28} ${cy + r * 0.28} L ${cx - r} ${cy} L ${cx - r * 0.28} ${cy - r * 0.28} Z`}
        fill={fill}
        stroke={stroke}
        strokeWidth={sw * 0.85}
        strokeLinejoin="round"
      />
    );
  }
  if (emblem === 'snowflake') {
    return (
      <g stroke={stroke} strokeWidth={sw} strokeLinecap="round">
        <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} />
        <line x1={cx - r * 0.86} y1={cy - r * 0.5} x2={cx + r * 0.86} y2={cy + r * 0.5} />
        <line x1={cx + r * 0.86} y1={cy - r * 0.5} x2={cx - r * 0.86} y2={cy + r * 0.5} />
      </g>
    );
  }
  if (emblem === 'wave') {
    return (
      <path
        d={`M ${cx - r} ${cy + r * 0.2} Q ${cx - r * 0.4} ${cy - r * 0.75} ${cx} ${cy} T ${cx + r} ${cy - r * 0.15}`}
        fill="none"
        stroke={stroke}
        strokeWidth={sw}
        strokeLinecap="round"
      />
    );
  }
  if (emblem === 'crystal') {
    return (
      <polygon
        points={`${cx},${cy - r} ${cx + r * 0.75},${cy - r * 0.25} ${cx + r * 0.52},${cy + r} ${cx - r * 0.52},${cy + r} ${cx - r * 0.75},${cy - r * 0.25}`}
        fill={fill}
        stroke={stroke}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
    );
  }
  return (
    <g fill={fill} stroke={stroke} strokeWidth={sw * 0.85}>
      <ellipse cx={cx - r * 0.2} cy={cy} rx={r * 0.65} ry={r * 0.45} />
      <polygon points={`${cx + r * 0.35},${cy} ${cx + r * 0.9},${cy - r * 0.4} ${cx + r * 0.9},${cy + r * 0.4}`} />
    </g>
  );
}

export function PiecePreview({
  piece,
  cellPx = 24,
  dimmed = false,
  className = '',
}: PiecePreviewProps) {
  const gap = Math.max(2, Math.round(cellPx * 0.1));
  const width = piece.cols * cellPx + (piece.cols - 1) * gap + 4;
  const height = piece.rows * cellPx + (piece.rows - 1) * gap + 4;
  const palette = BLOCK_PALETTE[piece.color];
  const radius = Math.max(4, Math.round(cellPx * 0.22));
  const gradId = `blk-${piece.uid}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible transition-opacity duration-150 ${dimmed ? 'opacity-35 saturate-50' : 'opacity-100'} ${className}`}
      aria-label={palette.label}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.lightHex} />
          <stop offset="28%" stopColor={palette.hex} />
          <stop offset="100%" stopColor={palette.darkHex} />
        </linearGradient>
      </defs>
      {piece.cells.map((cell, idx) => {
        const x = 2 + cell.c * (cellPx + gap);
        const y = 2 + cell.r * (cellPx + gap);
        const hasFish = idx === piece.fishCellIndex;
        return (
          <g key={`${cell.r}-${cell.c}`}>
            {/* Drop depth bevel */}
            <rect
              x={x}
              y={y + 2}
              width={cellPx}
              height={cellPx}
              rx={radius}
              fill={palette.darkHex}
              opacity={0.78}
            />
            {/* Main block body */}
            <rect
              x={x}
              y={y}
              width={cellPx}
              height={cellPx}
              rx={radius}
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth={1}
            />
            {/* Inner frosted highlight */}
            <rect
              x={x + 2}
              y={y + 2}
              width={cellPx - 4}
              height={Math.max(4, cellPx * 0.34)}
              rx={Math.max(2, radius - 2)}
              fill="rgba(255,255,255,0.28)"
            />
            <EmblemIcon
              emblem={palette.emblem}
              hasFish={hasFish}
              cx={x + cellPx / 2}
              cy={y + cellPx / 2}
              size={cellPx}
            />
          </g>
        );
      })}
    </svg>
  );
}
