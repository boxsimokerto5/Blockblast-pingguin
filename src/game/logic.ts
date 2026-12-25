import {
  BOARD_SIZE,
  type BoardGrid,
  type BlockColorId,
  type ClearEvent,
  type GridCoord,
  type PieceInstance,
  type ShapeOffset,
} from './types';

export function createEmptyGrid(): BoardGrid {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );
}

/** Decorative snowflake / penguin-island pattern displayed live on the Title Screen */
export function createTitleShowcaseGrid(): BoardGrid {
  const grid = createEmptyGrid();
  const pattern: (BlockColorId | null)[][] = [
    [null, null, null, 'glacier', 'glacier', null, null, null],
    [null, null, 'glacier', 'teal', 'teal', 'glacier', null, null],
    [null, 'glacier', 'teal', 'amber', 'amber', 'teal', 'glacier', null],
    ['glacier', 'aurora', 'amber', 'coral', 'coral', 'amber', 'aurora', 'glacier'],
    ['glacier', 'aurora', 'berry', 'coral', 'coral', 'berry', 'aurora', 'glacier'],
    [null, 'glacier', 'berry', 'teal', 'teal', 'berry', 'glacier', null],
    [null, null, 'glacier', 'glacier', 'glacier', 'glacier', null, null],
    [null, null, null, 'amber', 'amber', null, null, null],
  ];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const color = pattern[r][c];
      if (color) {
        grid[r][c] = {
          color,
          hasFish: (r === 2 && c === 3) || (r === 7 && c === 4),
        };
      }
    }
  }
  return grid;
}

export function cloneGrid(grid: BoardGrid): BoardGrid {
  return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function canPlacePiece(
  grid: BoardGrid,
  cells: ShapeOffset[],
  anchorR: number,
  anchorC: number
): boolean {
  for (const offset of cells) {
    const r = anchorR + offset.r;
    const c = anchorC + offset.c;
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
    if (grid[r][c] !== null) return false;
  }
  return true;
}

export function getFullLinesAfterPlace(
  grid: BoardGrid,
  cells: ShapeOffset[],
  anchorR: number,
  anchorC: number
): { clearRows: number[]; clearCols: number[] } {
  const placed = new Set<string>();
  for (const off of cells) {
    placed.add(`${anchorR + off.r},${anchorC + off.c}`);
  }

  const clearRows: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    let full = true;
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (grid[r][c] === null && !placed.has(`${r},${c}`)) {
        full = false;
        break;
      }
    }
    if (full) clearRows.push(r);
  }

  const clearCols: number[] = [];
  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (grid[r][c] === null && !placed.has(`${r},${c}`)) {
        full = false;
        break;
      }
    }
    if (full) clearCols.push(c);
  }

  return { clearRows, clearCols };
}

export function applyPlacement(
  grid: BoardGrid,
  piece: PieceInstance,
  anchorR: number,
  anchorC: number,
  currentCombo: number
): {
  nextGrid: BoardGrid;
  placedCells: GridCoord[];
  clearEvent: ClearEvent | null;
  placePoints: number;
} {
  const nextGrid = cloneGrid(grid);
  const placedCells: GridCoord[] = [];

  piece.cells.forEach((off, idx) => {
    const r = anchorR + off.r;
    const c = anchorC + off.c;
    nextGrid[r][c] = {
      color: piece.color,
      hasFish: idx === piece.fishCellIndex,
    };
    placedCells.push({ r, c });
  });

  const placePoints = piece.cells.length;

  const fullRows: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    if (nextGrid[r].every((cell) => cell !== null)) fullRows.push(r);
  }

  const fullCols: number[] = [];
  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (nextGrid[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) fullCols.push(c);
  }

  if (fullRows.length === 0 && fullCols.length === 0) {
    return { nextGrid, placedCells, clearEvent: null, placePoints };
  }

  const clearSet = new Set<string>();
  const clearedCells: ClearEvent['clearedCells'] = [];
  let fishCount = 0;

  for (const r of fullRows) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const key = `${r},${c}`;
      if (!clearSet.has(key)) {
        clearSet.add(key);
        const cell = nextGrid[r][c];
        if (cell) {
          if (cell.hasFish) fishCount++;
          clearedCells.push({ r, c, color: cell.color, hasFish: Boolean(cell.hasFish) });
        }
      }
    }
  }
  for (const c of fullCols) {
    for (let r = 0; r < BOARD_SIZE; r++) {
      const key = `${r},${c}`;
      if (!clearSet.has(key)) {
        clearSet.add(key);
        const cell = nextGrid[r][c];
        if (cell) {
          if (cell.hasFish) fishCount++;
          clearedCells.push({ r, c, color: cell.color, hasFish: Boolean(cell.hasFish) });
        }
      }
    }
  }

  for (const item of clearedCells) {
    nextGrid[item.r][item.c] = null;
  }

  const allClear = nextGrid.every((row) => row.every((cell) => cell === null));
  const lineCount = fullRows.length + fullCols.length;
  const combo = currentCombo + 1;
  const baseLinePoints = lineCount * lineCount * 10;
  const comboMult = 1 + (combo - 1) * 0.5;
  const fishBonus = fishCount * 25;
  const allClearBonus = allClear ? 300 : 0;
  const points = Math.round(baseLinePoints * comboMult) + fishBonus + allClearBonus;

  return {
    nextGrid,
    placedCells,
    placePoints,
    clearEvent: {
      clearedCells,
      rows: fullRows,
      cols: fullCols,
      allClear,
      combo,
      points,
      fishCount,
    },
  };
}

export function getHammerCells(centerR: number, centerC: number): GridCoord[] {
  const cells: GridCoord[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = centerR + dr;
      const c = centerC + dc;
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        cells.push({ r, c });
      }
    }
  }
  return cells;
}

export function applyHammer(
  grid: BoardGrid,
  centerR: number,
  centerC: number
): {
  nextGrid: BoardGrid;
  clearedCells: { r: number; c: number; color: BlockColorId; hasFish: boolean }[];
  fishCount: number;
  points: number;
} {
  const nextGrid = cloneGrid(grid);
  const targets = getHammerCells(centerR, centerC);
  const clearedCells: { r: number; c: number; color: BlockColorId; hasFish: boolean }[] = [];
  let fishCount = 0;

  for (const { r, c } of targets) {
    const cell = nextGrid[r][c];
    if (cell) {
      if (cell.hasFish) fishCount++;
      clearedCells.push({ r, c, color: cell.color, hasFish: Boolean(cell.hasFish) });
      nextGrid[r][c] = null;
    }
  }

  const points = clearedCells.length * 4 + fishCount * 25;
  return { nextGrid, clearedCells, fishCount, points };
}

export function canAnyPieceFit(grid: BoardGrid, tray: PieceInstance[]): boolean {
  for (const piece of tray) {
    if (piece.used) continue;
    for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
      for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
        if (canPlacePiece(grid, piece.cells, r, c)) return true;
      }
    }
  }
  return false;
}

export function countValidPlacements(grid: BoardGrid, tray: PieceInstance[]): number {
  let count = 0;
  for (const piece of tray) {
    if (piece.used) continue;
    for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
      for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
        if (canPlacePiece(grid, piece.cells, r, c)) count++;
      }
    }
  }
  return count;
}

export function getFillRatio(grid: BoardGrid): number {
  let filled = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (grid[r][c] !== null) filled++;
    }
  }
  return filled / (BOARD_SIZE * BOARD_SIZE);
}
