export type GameScreen = 'START_GRID' | 'LIVE_TRACK' | 'FINISH_PODIUM';

export type CpuTier = 'CRUISE' | 'TURBO' | 'APEX';

export interface CpuPreset {
  tier: CpuTier;
  label: string;
  speedMultiplier: number;
  description: string;
}

export const CPU_PRESETS: Record<CpuTier, CpuPreset> = {
  CRUISE: {
    tier: 'CRUISE',
    label: 'Cruise Pace',
    speedMultiplier: 0.9,
    description: 'Relaxed NPC speeds',
  },
  TURBO: {
    tier: 'TURBO',
    label: 'Turbo Pace',
    speedMultiplier: 1.0,
    description: 'Standard NPC speeds',
  },
  APEX: {
    tier: 'APEX',
    label: 'Apex Pace',
    speedMultiplier: 1.08,
    description: 'Faster pro NPC speeds',
  },
};

export interface NpcRacerSpec {
  id: string;
  name: string;
  shortName: string;
  rank: string;
  color: string;
  baseSpeed: number;
  startLane: number;
  startDist: number;
}

export const NPC_RACERS: NpcRacerSpec[] = [
  {
    id: 'maya',
    name: 'Maya Beginner',
    shortName: 'Maya',
    rank: 'Beginner',
    color: '#0D9488',
    baseSpeed: 138,
    startLane: 0,
    startDist: 14,
  },
  {
    id: 'shubh',
    name: 'Shubh Pro',
    shortName: 'Shubh',
    rank: 'Pro',
    color: '#D97706',
    baseSpeed: 156,
    startLane: 2,
    startDist: 12,
  },
  {
    id: 'shivang',
    name: 'Shivang Proest',
    shortName: 'Shivang',
    rank: 'Proest',
    color: '#E11D48',
    baseSpeed: 174,
    startLane: 1,
    startDist: 10,
  },
];

export interface CarLivery {
  id: string;
  name: string;
  color: string;
}

export const CAR_LIVERIES: CarLivery[] = [
  { id: 'cobalt', name: 'Cobalt Blue', color: '#1D4ED8' },
  { id: 'crimson', name: 'Crimson GP', color: '#BA0035' },
  { id: 'copper', name: 'Sunset Copper', color: '#A73400' },
  { id: 'emerald', name: 'Coastal Emerald', color: '#047857' },
  { id: 'amber', name: 'Solar Amber', color: '#D97706' },
  { id: 'carbon', name: 'Carbon Slate', color: '#1E293B' },
];

export interface RaceConfig {
  driverName: string;
  carColor: string;
  cpuTier: CpuTier;
}

export interface StandingEntry {
  id: string;
  name: string;
  shortName: string;
  rankLabel?: string;
  color: string;
  isPlayer: boolean;
  distance: number;
}

export interface RaceResult {
  id: string;
  driver: string;
  color: string;
  cpuTier: CpuTier;
  cpuLabel: string;
  winner: string;
  isPlayerWinner: boolean;
  playerRank: number;
  overtakes: number;
  timeSeconds: number;
  topSpeed: number;
  quizCorrect: number;
  quizTotal: number;
  playerDist: number;
  cpuDist: number;
  standings: StandingEntry[];
  timestamp: number;
}

export interface MathQuiz {
  question: string;
  answer: number;
  options: number[];
}

export const RACE_DISTANCE = 1000;

export function formatOrdinal(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

const DRIVER_KEY = 'cgp_driver_name';
const COLOR_KEY = 'cgp_car_color';
const TIER_KEY = 'cgp_cpu_tier';
const HISTORY_KEY = 'cgp_race_history';
const LAST_RESULT_KEY = 'cgp_last_result';

export function loadSavedConfig(): RaceConfig {
  let driverName = 'Racer';
  let carColor = '#1D4ED8';
  let cpuTier: CpuTier = 'TURBO';

  try {
    const params = new URLSearchParams(window.location.search);
    const paramDriver = params.get('driver')?.trim();
    const paramColor = params.get('color')?.trim();

    const storedDriver = localStorage.getItem(DRIVER_KEY)?.trim();
    const storedColor = localStorage.getItem(COLOR_KEY)?.trim();
    const storedTier = localStorage.getItem(TIER_KEY) as CpuTier | null;

    if (paramDriver) driverName = paramDriver.slice(0, 14);
    else if (storedDriver) driverName = storedDriver.slice(0, 14);

    if (paramColor && /^#[0-9A-Fa-f]{6}$/.test(paramColor)) carColor = paramColor;
    else if (storedColor && /^#[0-9A-Fa-f]{6}$/.test(storedColor)) carColor = storedColor;

    if (storedTier && storedTier in CPU_PRESETS) cpuTier = storedTier;
  } catch {
    // Ignore storage access failures
  }

  return { driverName, carColor, cpuTier };
}

export function saveConfig(config: RaceConfig): void {
  try {
    localStorage.setItem(DRIVER_KEY, config.driverName);
    localStorage.setItem(COLOR_KEY, config.carColor);
    localStorage.setItem(TIER_KEY, config.cpuTier);
  } catch {
    // Ignore storage access failures
  }
}

export function loadRaceHistory(): RaceResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRaceResult(result: RaceResult): RaceResult[] {
  const existing = loadRaceHistory();
  const updated = [result, ...existing].slice(0, 10);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    localStorage.setItem(LAST_RESULT_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage access failures
  }
  return updated;
}
