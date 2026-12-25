export type GamePhase = 'title' | 'playing' | 'paused' | 'levelmap' | 'gameover';

export type LightingMood = 'day' | 'aurora';

export type BlockColorId =
  | 'glacier'
  | 'coral'
  | 'amber'
  | 'aurora'
  | 'berry'
  | 'teal';

export interface BlockPaletteEntry {
  id: BlockColorId;
  label: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  number: number;
  emissive: number;
  emblem: 'snowflake' | 'diamond' | 'star' | 'wave' | 'crystal' | 'fish';
}

export const BOARD_SIZE = 8;

export const BLOCK_PALETTE: Record<BlockColorId, BlockPaletteEntry> = {
  glacier: {
    id: 'glacier',
    label: 'Biru Gletser',
    hex: '#2b95e8',
    lightHex: '#7cc8ff',
    darkHex: '#155fa0',
    number: 0x2b95e8,
    emissive: 0x0d3b66,
    emblem: 'snowflake',
  },
  coral: {
    id: 'coral',
    label: 'Koral Arktik',
    hex: '#ef6351',
    lightHex: '#ffa192',
    darkHex: '#b23426',
    number: 0xef6351,
    emissive: 0x5c1912,
    emblem: 'diamond',
  },
  amber: {
    id: 'amber',
    label: 'Amber Lentera',
    hex: '#f5a623',
    lightHex: '#ffd77d',
    darkHex: '#b56d07',
    number: 0xf5a623,
    emissive: 0x5c3600,
    emblem: 'star',
  },
  aurora: {
    id: 'aurora',
    label: 'Mint Aurora',
    hex: '#20bf8c',
    lightHex: '#7cf0c8',
    darkHex: '#0d7e5a',
    number: 0x20bf8c,
    emissive: 0x08422f,
    emblem: 'wave',
  },
  berry: {
    id: 'berry',
    label: 'Berry Kutub',
    hex: '#8e63ea',
    lightHex: '#cbb3ff',
    darkHex: '#5932a8',
    number: 0x8e63ea,
    emissive: 0x2f185e,
    emblem: 'crystal',
  },
  teal: {
    id: 'teal',
    label: 'Teal Samudra',
    hex: '#10a6b5',
    lightHex: '#76e0ec',
    darkHex: '#086772',
    number: 0x10a6b5,
    emissive: 0x053a42,
    emblem: 'fish',
  },
};

export const BLOCK_COLOR_IDS: BlockColorId[] = [
  'glacier',
  'coral',
  'amber',
  'aurora',
  'berry',
  'teal',
];

export interface GridCell {
  color: BlockColorId;
  hasFish?: boolean;
}

export type BoardGrid = (GridCell | null)[][];

export interface ShapeOffset {
  r: number;
  c: number;
}

export interface PieceInstance {
  uid: string;
  shapeId: string;
  cells: ShapeOffset[];
  rows: number;
  cols: number;
  color: BlockColorId;
  /** Offset index into cells array carrying a golden fish bonus, if any */
  fishCellIndex: number;
  used: boolean;
}

export interface GridCoord {
  r: number;
  c: number;
}

export interface HoverPreview {
  anchorR: number;
  anchorC: number;
  valid: boolean;
  cells: GridCoord[];
  clearRows: number[];
  clearCols: number[];
  color: BlockColorId;
}

export interface HammerPreview {
  r: number;
  c: number;
  cells: GridCoord[];
}

export interface ClearEvent {
  clearedCells: { r: number; c: number; color: BlockColorId; hasFish: boolean }[];
  rows: number[];
  cols: number[];
  allClear: boolean;
  combo: number;
  points: number;
  fishCount: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  xPct: number;
  yPct: number;
  tone: 'score' | 'combo' | 'fish' | 'allclear' | 'hammer';
}

export interface GameStats {
  score: number;
  bestScore: number;
  level: number;
  highestLevel: number;
  linesCleared: number;
  maxCombo: number;
  combo: number;
  movesSinceClear: number;
  piecesPlaced: number;
  fishCollected: number;
  hammerCharges: number;
  nextHammerScore: number;
  isNewBest: boolean;
}

export const INITIAL_HAMMER_CHARGES = 1;
export const HAMMER_SCORE_INTERVAL = 600;
export const MAX_HAMMER_CHARGES = 3;
export const COMBO_GRACE_MOVES = 3;
