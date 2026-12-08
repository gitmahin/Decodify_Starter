/**
 * Core Decodify constants.
 * The game has exactly 3 levels: Snow Forest, Frozen Castle, and Ice Cave.
 */
export const LEVEL_COUNT = 3 as const;

export const MAX_PLAYER_MASKS = 5 as const;
export const BOSS_PARRY_PIPS = 3 as const;

export const PIXEL_FONT = '"Press Start 2P", monospace';

export const LEVEL_IDS = ['1-1', '1-2', '1-3'] as const;

export const LEVEL_META = [
  { id: '1-1', index: 0, name: 'Snow Forest', subtitle: 'DAYTIME WOODS' },
  { id: '1-2', index: 1, name: 'Frozen Castle', subtitle: 'DUSK RUINS' },
  { id: '1-3', index: 2, name: 'Ice Cave', subtitle: 'FINAL · WINTER KNIGHT' },
] as const;

export const LEVEL_NAMES: Record<string, string> = Object.fromEntries(
  LEVEL_META.map((item) => [item.id, item.name]),
);

export const BOSS_DEFAULT_NAME = 'Winter Knight';
