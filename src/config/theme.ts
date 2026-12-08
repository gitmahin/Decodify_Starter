import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cyber"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
    starDensity: 0,
    horizonGlow: 0xbae6fd,
    musicMood: 'bright',
  },
  cave: {
    sky: 0x161829,
    hillFar: 0x262942,
    hillNear: 0x353959,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
    starDensity: 18,
    horizonGlow: 0x5c4d9a,
    musicMood: 'mystery',
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
    starDensity: 22,
    horizonGlow: 0xf4a261,
    musicMood: 'bright',
  },
  night: {
    sky: 0x0d152b,
    hillFar: 0x192848,
    hillNear: 0x263b62,
    cloud: 0x7d99cc,
    accent: 0x7ef2d0,
    starDensity: 65,
    horizonGlow: 0x3b82f6,
    musicMood: 'mystery',
  },
  frost: {
    sky: 0x1c3144,
    hillFar: 0x30536e,
    hillNear: 0x4b7794,
    cloud: 0xdff6ff,
    accent: 0x7dd3fc,
    starDensity: 35,
    horizonGlow: 0xa5f3fc,
    musicMood: 'mystery',
  },
  cyber: {
    sky: 0x0b0f1c,
    hillFar: 0x151e34,
    hillNear: 0x1f2d4d,
    cloud: 0x3b4d7a,
    accent: 0x00f5d4,
    starDensity: 50,
    horizonGlow: 0xef476f,
    musicMood: 'driving',
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
