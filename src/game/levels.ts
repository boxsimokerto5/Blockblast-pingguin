export interface LevelWaypoint {
  level: number;
  name: string;
  startScore: number;
  targetScore: number;
  /** Normalized map position (0..100%) on the overhead snowy forest map */
  xPct: number;
  yPct: number;
  /** Optional subtle environment tint cue for the waypoint pin */
  accent: string;
}

export const LEVEL_WAYPOINTS: LevelWaypoint[] = [
  {
    level: 1,
    name: 'Pantai Salju',
    startScore: 0,
    targetScore: 200,
    xPct: 14,
    yPct: 78,
    accent: '#2998e8',
  },
  {
    level: 2,
    name: 'Lembah Cemara',
    startScore: 200,
    targetScore: 500,
    xPct: 26,
    yPct: 58,
    accent: '#20bf8c',
  },
  {
    level: 3,
    name: 'Jembatan Es',
    startScore: 500,
    targetScore: 900,
    xPct: 38,
    yPct: 71,
    accent: '#10a6b5',
  },
  {
    level: 4,
    name: 'Danau Kristal',
    startScore: 900,
    targetScore: 1400,
    xPct: 50,
    yPct: 55,
    accent: '#2b95e8',
  },
  {
    level: 5,
    name: 'Bukit Lentera',
    startScore: 1400,
    targetScore: 2000,
    xPct: 63,
    yPct: 62,
    accent: '#f5a623',
  },
  {
    level: 6,
    name: 'Hutan Pinus',
    startScore: 2000,
    targetScore: 2750,
    xPct: 73,
    yPct: 45,
    accent: '#8e63ea',
  },
  {
    level: 7,
    name: 'Gua Aurora',
    startScore: 2750,
    targetScore: 3600,
    xPct: 82,
    yPct: 32,
    accent: '#20bf8c',
  },
  {
    level: 8,
    name: 'Puncak Kutub',
    startScore: 3600,
    targetScore: 4600,
    xPct: 69,
    yPct: 16,
    accent: '#ef6351',
  },
];

export const ENDLESS_STEP_SCORE = 1200;

export interface LevelProgressInfo {
  level: number;
  name: string;
  startScore: number;
  targetScore: number;
  progress: number; // 0..1
  nextName: string;
  waypointIndex: number; // clamped 0..LEVEL_WAYPOINTS.length-1
  isSummit: boolean;
}

export function getLevelInfo(score: number): LevelProgressInfo {
  const safeScore = Math.max(0, Math.floor(score));

  for (let i = 0; i < LEVEL_WAYPOINTS.length; i++) {
    const wp = LEVEL_WAYPOINTS[i];
    if (safeScore < wp.targetScore) {
      const span = Math.max(1, wp.targetScore - wp.startScore);
      const nextName =
        i + 1 < LEVEL_WAYPOINTS.length
          ? LEVEL_WAYPOINTS[i + 1].name
          : 'Puncak Kutub+';
      return {
        level: wp.level,
        name: wp.name,
        startScore: wp.startScore,
        targetScore: wp.targetScore,
        progress: Math.min(1, Math.max(0, (safeScore - wp.startScore) / span)),
        nextName,
        waypointIndex: i,
        isSummit: false,
      };
    }
  }

  // Beyond final waypoint: endless summit expedition stages
  const lastWp = LEVEL_WAYPOINTS[LEVEL_WAYPOINTS.length - 1];
  const extra = safeScore - lastWp.targetScore;
  const extraTier = Math.floor(extra / ENDLESS_STEP_SCORE);
  const startScore = lastWp.targetScore + extraTier * ENDLESS_STEP_SCORE;
  const targetScore = startScore + ENDLESS_STEP_SCORE;
  const level = lastWp.level + 1 + extraTier;

  return {
    level,
    name: `Puncak Kutub +${extraTier + 1}`,
    startScore,
    targetScore,
    progress: Math.min(1, Math.max(0, (safeScore - startScore) / ENDLESS_STEP_SCORE)),
    nextName: `Puncak Kutub +${extraTier + 2}`,
    waypointIndex: LEVEL_WAYPOINTS.length - 1,
    isSummit: true,
  };
}
