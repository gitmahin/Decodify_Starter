import { LEVEL_COUNT } from '@/config/constants';
import level11 from './world1/1-1.json';
import level12 from './world1/1-2.json';
import level13 from './world1/1-3.json';
import type { LevelDef } from '@/types';

/**
 * Exactly LEVEL_COUNT (3) authored levels: Snow Forest, Frozen Castle, Ice Cave.
 * Runtime-registered levels (e.g. AI Forge) remain supported via registerLevel().
 */

export interface World {
  id: number;
  name: string;
  levels: LevelDef[];
}

const CORE_LEVELS: LevelDef[] = [
  level11 as unknown as LevelDef,
  level12 as unknown as LevelDef,
  level13 as unknown as LevelDef,
].slice(0, LEVEL_COUNT);

export const WORLDS: World[] = [
  {
    id: 1,
    name: 'Winter Realm',
    levels: CORE_LEVELS,
  },
];

const runtimeLevels = new Map<string, LevelDef>();

/** Register a level that was built at runtime. Replaces any level with the same id. */
export function registerLevel(level: LevelDef): void {
  runtimeLevels.set(level.id, level);
}

export function allLevels(): LevelDef[] {
  return [...WORLDS.flatMap((world) => world.levels), ...runtimeLevels.values()];
}

export function getLevel(id: string): LevelDef | undefined {
  return allLevels().find((level) => level.id === id);
}

export function nextLevel(id: string): LevelDef | undefined {
  const levels = allLevels();
  const index = levels.findIndex((level) => level.id === id);
  return index >= 0 ? levels[index + 1] : undefined;
}

export function levelNumber(id: string): number {
  return allLevels().findIndex((level) => level.id === id) + 1;
}
