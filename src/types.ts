/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'night' | 'frost' | 'cyber';

/** Theme colours + optional atmospheric details. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  starDensity?: number;
  horizonGlow?: number;
  musicMood?: 'bright' | 'mystery' | 'driving';
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'cells:changed': { cells: number };
  'prisms:changed': { prisms: number; levelPrisms: number };
  'lives:changed': { lives: number };
  'hp:changed': { hp: number; maxHp: number };
  'player:damaged': { hp: number; maxHp: number };
  'score:changed': { score: number; combo: number };
  'dash:changed': { ready: boolean };
  'parry:changed': { ready: boolean; cooldownPct?: number };
  'parry:success': { count?: number };
  'kills:changed': { kills: number };
  'checkpoint:activated': { x: number; y: number };
  'phase:toggled': { channel: string; active: boolean };
  'boss:started': { name: string; hp?: number; maxHp?: number; maxParries?: number };
  'boss:parry': { parries: number; maxParries: number };
  'boss:hit': { hp: number; maxHp: number; name: string };
  'boss:telegraph': { active: boolean };
  'boss:defeated': { name: string };
  'ai:status': { online: boolean; label: string };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
    prisms: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number; prisms: number; timeMs: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  score: number;
  lives: number;
  prisms?: number;
  timeMs?: number;
  isNewBest?: boolean;
  kills?: number;
  parryCount?: number;
  frostCells?: number;
  deaths?: number;
  bossDefeated?: boolean;
}
