/**
 * Strict 5-family Decodify winter palette:
 * Dark navy, ice blue, white, cyan accent, and one red reserved ONLY for danger.
 */
export const PALETTE = {
  // Dark navy shades (dim, low-contrast backgrounds & UI panels)
  navyDeep: 0x050a14,
  navyDark: 0x0a1426,
  navyMid: 0x11203a,
  navyLight: 0x1a3052,
  navyDusk: 0x243f6b,

  // Ice blue shades (daytime sky, borders, icy masks, UI controls)
  iceBlueDark: 0x355c87,
  iceBlue: 0x5c8ab8,
  iceBlueLight: 0x9ec8eb,

  // White
  white: 0xffffff,

  // Cyan accent
  cyan: 0x00e5ff,

  // Danger red (ONLY for damage flash, boss warning/pips, locked/defeat states)
  dangerRed: 0xef3340,
} as const;

export const PALETTE_CSS = {
  navyDeep: '#050a14',
  navyDark: '#0a1426',
  navyMid: '#11203a',
  navyLight: '#1a3052',
  navyDusk: '#243f6b',
  iceBlueDark: '#355c87',
  iceBlue: '#5c8ab8',
  iceBlueLight: '#9ec8eb',
  white: '#ffffff',
  cyan: '#00e5ff',
  dangerRed: '#ef3340',
} as const;
