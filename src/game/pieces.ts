import {
  BLOCK_COLOR_IDS,
  type BoardGrid,
  type PieceInstance,
  type ShapeOffset,
} from './types';
import { canPlacePiece } from './logic';

interface ShapeTemplate {
  id: string;
  cells: ShapeOffset[];
  weight: number;
  tier: 'small' | 'medium' | 'large';
}

function norm(coords: [number, number][]): ShapeOffset[] {
  const minR = Math.min(...coords.map(([r]) => r));
  const minC = Math.min(...coords.map(([, c]) => c));
  return coords.map(([r, c]) => ({ r: r - minR, c: c - minC }));
}

export const SHAPE_TEMPLATES: ShapeTemplate[] = [
  // Small & forgiving connectors
  { id: 'dot', cells: norm([[0, 0]]), weight: 3, tier: 'small' },
  { id: 'h2', cells: norm([[0, 0], [0, 1]]), weight: 5, tier: 'small' },
  { id: 'v2', cells: norm([[0, 0], [1, 0]]), weight: 5, tier: 'small' },
  { id: 'h3', cells: norm([[0, 0], [0, 1], [0, 2]]), weight: 6, tier: 'small' },
  { id: 'v3', cells: norm([[0, 0], [1, 0], [2, 0]]), weight: 6, tier: 'small' },
  { id: 'sq2', cells: norm([[0, 0], [0, 1], [1, 0], [1, 1]]), weight: 7, tier: 'small' },
  { id: 'c2_a', cells: norm([[0, 0], [1, 0], [1, 1]]), weight: 5, tier: 'small' },
  { id: 'c2_b', cells: norm([[0, 1], [1, 0], [1, 1]]), weight: 5, tier: 'small' },
  { id: 'c2_c', cells: norm([[0, 0], [0, 1], [1, 0]]), weight: 5, tier: 'small' },
  { id: 'c2_d', cells: norm([[0, 0], [0, 1], [1, 1]]), weight: 5, tier: 'small' },

  // Medium classic tetrominoes & lines
  { id: 'h4', cells: norm([[0, 0], [0, 1], [0, 2], [0, 3]]), weight: 4.5, tier: 'medium' },
  { id: 'v4', cells: norm([[0, 0], [1, 0], [2, 0], [3, 0]]), weight: 4.5, tier: 'medium' },
  { id: 't_up', cells: norm([[0, 1], [1, 0], [1, 1], [1, 2]]), weight: 4.5, tier: 'medium' },
  { id: 't_dn', cells: norm([[0, 0], [0, 1], [0, 2], [1, 1]]), weight: 4.5, tier: 'medium' },
  { id: 't_lt', cells: norm([[0, 1], [1, 0], [1, 1], [2, 1]]), weight: 4, tier: 'medium' },
  { id: 't_rt', cells: norm([[0, 0], [1, 0], [1, 1], [2, 0]]), weight: 4, tier: 'medium' },
  { id: 'l_a', cells: norm([[0, 0], [1, 0], [2, 0], [2, 1]]), weight: 4.2, tier: 'medium' },
  { id: 'l_b', cells: norm([[0, 1], [1, 1], [2, 0], [2, 1]]), weight: 4.2, tier: 'medium' },
  { id: 'l_c', cells: norm([[0, 0], [0, 1], [1, 0], [2, 0]]), weight: 4.2, tier: 'medium' },
  { id: 'l_d', cells: norm([[0, 0], [0, 1], [1, 1], [2, 1]]), weight: 4.2, tier: 'medium' },
  { id: 'l_h1', cells: norm([[0, 0], [1, 0], [1, 1], [1, 2]]), weight: 4, tier: 'medium' },
  { id: 'l_h2', cells: norm([[0, 2], [1, 0], [1, 1], [1, 2]]), weight: 4, tier: 'medium' },
  { id: 'z_h', cells: norm([[0, 0], [0, 1], [1, 1], [1, 2]]), weight: 3.5, tier: 'medium' },
  { id: 's_h', cells: norm([[0, 1], [0, 2], [1, 0], [1, 1]]), weight: 3.5, tier: 'medium' },
  { id: 'z_v', cells: norm([[0, 1], [1, 0], [1, 1], [2, 0]]), weight: 3.5, tier: 'medium' },
  { id: 's_v', cells: norm([[0, 0], [1, 0], [1, 1], [2, 1]]), weight: 3.5, tier: 'medium' },
  { id: 'r23', cells: norm([[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]), weight: 3.2, tier: 'large' },
  { id: 'r32', cells: norm([[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]), weight: 3.2, tier: 'large' },

  // Large rewarding Block Blast pieces
  { id: 'h5', cells: norm([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]), weight: 3.0, tier: 'large' },
  { id: 'v5', cells: norm([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]), weight: 3.0, tier: 'large' },
  { id: 'sq3', cells: norm([[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]]), weight: 2.5, tier: 'large' },
  { id: 'bl_a', cells: norm([[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]), weight: 3.0, tier: 'large' },
  { id: 'bl_b', cells: norm([[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]]), weight: 3.0, tier: 'large' },
  { id: 'bl_c', cells: norm([[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]]), weight: 3.0, tier: 'large' },
  { id: 'bl_d', cells: norm([[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]]), weight: 3.0, tier: 'large' },
];

let uidCounter = 1;

function pickWeightedTemplate(pool: ShapeTemplate[]): ShapeTemplate {
  const total = pool.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * total;
  for (const t of pool) {
    roll -= t.weight;
    if (roll <= 0) return t;
  }
  return pool[pool.length - 1];
}

function buildPiece(template: ShapeTemplate, allowFish: boolean): PieceInstance {
  const rows = Math.max(...template.cells.map((c) => c.r)) + 1;
  const cols = Math.max(...template.cells.map((c) => c.c)) + 1;
  const color = BLOCK_COLOR_IDS[Math.floor(Math.random() * BLOCK_COLOR_IDS.length)];
  const fishCellIndex =
    allowFish && template.cells.length >= 2 && Math.random() < 0.34
      ? Math.floor(Math.random() * template.cells.length)
      : -1;

  return {
    uid: `p-${uidCounter++}`,
    shapeId: template.id,
    cells: template.cells.map((c) => ({ ...c })),
    rows,
    cols,
    color,
    fishCellIndex,
    used: false,
  };
}

function canTemplateFitAnywhere(grid: BoardGrid, cells: ShapeOffset[]): boolean {
  const rows = Math.max(...cells.map((c) => c.r)) + 1;
  const cols = Math.max(...cells.map((c) => c.c)) + 1;
  for (let r = 0; r <= grid.length - rows; r++) {
    for (let c = 0; c <= grid[0].length - cols; c++) {
      if (canPlacePiece(grid, cells, r, c)) return true;
    }
  }
  return false;
}

/**
 * Generates a balanced 3-piece tray.
 * Gently ramps large piece frequency as score rises, while ensuring
 * at least one piece fits whenever any shape on earth can fit.
 */
export function generateTray(grid: BoardGrid, score: number): PieceInstance[] {
  let filled = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== null) filled++;
    }
  }
  const fillRatio = filled / (grid.length * grid[0].length);
  const ramp = Math.min(1, score / 2500);

  const pool: ShapeTemplate[] = SHAPE_TEMPLATES.map((t) => {
    let w = t.weight;
    if (t.tier === 'large') {
      w *= fillRatio > 0.65 ? 0.35 : 0.7 + ramp * 0.65;
    } else if (t.tier === 'small') {
      w *= fillRatio > 0.62 ? 1.45 : 1.0 - ramp * 0.15;
    }
    return { ...t, weight: w };
  });

  const tray: PieceInstance[] = [];
  const usedIds = new Set<string>();
  const fishSlot = Math.random() < 0.72 ? Math.floor(Math.random() * 3) : -1;

  for (let i = 0; i < 3; i++) {
    let chosen = pickWeightedTemplate(pool);
    // Avoid 3 identical shapes in one tray
    for (let tries = 0; tries < 5 && usedIds.has(chosen.id); tries++) {
      chosen = pickWeightedTemplate(pool);
    }
    usedIds.add(chosen.id);
    tray.push(buildPiece(chosen, i === fishSlot));
  }

  // Guarantee fair play: if none fit yet, replace slot 0 with a fitting piece
  const anyFits = tray.some((p) => canTemplateFitAnywhere(grid, p.cells));
  if (!anyFits) {
    const fitting = SHAPE_TEMPLATES.filter((t) =>
      canTemplateFitAnywhere(grid, t.cells)
    );
    if (fitting.length > 0) {
      // Favor smaller/medium fitting pieces so the player gets a fair comeback
      fitting.sort((a, b) => a.cells.length - b.cells.length);
      const pickRange = Math.min(fitting.length, 6);
      const picked = fitting[Math.floor(Math.random() * pickRange)];
      tray[0] = buildPiece(picked, true);
    }
  }

  return tray;
}
