import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * Multi-layer parallax backdrop with sun/moon glow, twinkling stars on dark
 * themes, horizon band, two parallax hill silhouettes, and drifting clouds.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Subtle horizon glow band
  if (theme.horizonGlow !== undefined) {
    const glow = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background + 1);
    glow.fillStyle(theme.horizonGlow, 0.14);
    glow.fillRect(0, GAME.HEIGHT - 220, GAME.WIDTH, 220);
    glow.fillStyle(theme.horizonGlow, 0.08);
    glow.fillRect(0, GAME.HEIGHT - 300, GAME.WIDTH, 80);
  }

  // Twinkling stars for night/cave/cyber/frost themes
  const starCount = theme.starDensity ?? 0;
  if (starCount > 0) {
    const rand = seededRandom(42 + starCount);
    const stars = scene.add.graphics().setScrollFactor(0.05).setDepth(DEPTH.background + 2);
    const starSpan = widthPx * 0.05 + GAME.WIDTH;
    for (let i = 0; i < starCount; i++) {
      const sx = rand() * starSpan;
      const sy = 20 + rand() * (GAME.HEIGHT * 0.6);
      const r = rand() > 0.8 ? 1.8 : 1.1;
      stars.fillStyle(0xffffff, 0.35 + rand() * 0.55);
      stars.fillCircle(sx, sy, r);
    }
  }

  // Sun / moon, pinned to the camera
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(theme.accent, 0.16);
  sun.fillCircle(GAME.WIDTH - 150, 110, 92);
  sun.fillStyle(0xffffff, 0.22);
  sun.fillCircle(GAME.WIDTH - 150, 110, 62);
  sun.fillStyle(0xffffff, 0.36);
  sun.fillCircle(GAME.WIDTH - 150, 110, 38);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.65);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}
