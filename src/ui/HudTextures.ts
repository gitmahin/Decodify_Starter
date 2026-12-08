import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { PALETTE } from '@/config/palette';

export const HUD_TEX = {
  maskFull: 'hud-mask-full',
  maskCracked: 'hud-mask-cracked',
  maskShattered: 'hud-mask-shattered',
  frostCell: 'hud-frost-cell',
  parryIcon: 'hud-parry-icon',
  vignette: 'hud-hit-vignette',
} as const;

function makeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

/**
 * Generates all crisp pixel HUD icons & hit-vignette textures once using
 * Phaser Graphics -> generateTexture() and the strict 5-family palette.
 */
export function ensureHudTextures(scene: Phaser.Scene): void {
  // 1a. Intact Ice-Crystal Mask (24x28)
  makeTexture(scene, HUD_TEX.maskFull, 24, 28, (g) => {
    // Dark navy outer shadow/border
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(12, 0),
        new Phaser.Geom.Point(22, 7),
        new Phaser.Geom.Point(20, 20),
        new Phaser.Geom.Point(12, 27),
        new Phaser.Geom.Point(4, 20),
        new Phaser.Geom.Point(2, 7),
      ],
      true,
    );
    // Ice blue crystal body
    g.fillStyle(PALETTE.iceBlueLight, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(12, 2),
        new Phaser.Geom.Point(20, 8),
        new Phaser.Geom.Point(18, 19),
        new Phaser.Geom.Point(12, 25),
        new Phaser.Geom.Point(6, 19),
        new Phaser.Geom.Point(4, 8),
      ],
      true,
    );
    // White left highlight facet
    g.fillStyle(PALETTE.white, 0.9);
    g.fillTriangle(12, 2, 4, 8, 12, 16);
    // Cyan eye slits
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillRect(7, 11, 4, 5);
    g.fillRect(13, 11, 4, 5);
    g.fillStyle(PALETTE.cyan, 1);
    g.fillRect(8, 12, 2, 3);
    g.fillRect(14, 12, 2, 3);
  });

  // 1b. Cracked Ice-Crystal Mask (24x28)
  makeTexture(scene, HUD_TEX.maskCracked, 24, 28, (g) => {
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(12, 0),
        new Phaser.Geom.Point(22, 7),
        new Phaser.Geom.Point(20, 20),
        new Phaser.Geom.Point(12, 27),
        new Phaser.Geom.Point(4, 20),
        new Phaser.Geom.Point(2, 7),
      ],
      true,
    );
    g.fillStyle(PALETTE.iceBlue, 0.9);
    g.fillPoints(
      [
        new Phaser.Geom.Point(12, 2),
        new Phaser.Geom.Point(20, 8),
        new Phaser.Geom.Point(18, 19),
        new Phaser.Geom.Point(12, 25),
        new Phaser.Geom.Point(6, 19),
        new Phaser.Geom.Point(4, 8),
      ],
      true,
    );
    // Eye sockets dim
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillRect(7, 11, 4, 5);
    g.fillRect(13, 11, 4, 5);
    // Jagged fracture cracks across face
    g.lineStyle(2, PALETTE.navyDeep, 1);
    g.beginPath();
    g.moveTo(12, 2);
    g.lineTo(10, 9);
    g.lineTo(14, 14);
    g.lineTo(9, 21);
    g.moveTo(19, 9);
    g.lineTo(14, 14);
    g.lineTo(17, 19);
    g.strokePath();
  });

  // 1c. Shattered Ice-Crystal Mask (24x28)
  makeTexture(scene, HUD_TEX.maskShattered, 24, 28, (g) => {
    // Hollow dark navy frame
    g.lineStyle(2, PALETTE.iceBlueDark, 0.55);
    g.strokePoints(
      [
        new Phaser.Geom.Point(12, 2),
        new Phaser.Geom.Point(20, 8),
        new Phaser.Geom.Point(18, 19),
        new Phaser.Geom.Point(12, 25),
        new Phaser.Geom.Point(6, 19),
        new Phaser.Geom.Point(4, 8),
      ],
      true,
    );
    // Broken bottom shards
    g.fillStyle(PALETTE.navyMid, 0.85);
    g.fillTriangle(6, 19, 10, 23, 8, 25);
    g.fillTriangle(18, 19, 14, 23, 16, 25);
    g.fillStyle(PALETTE.iceBlueDark, 0.65);
    g.fillRect(10, 21, 4, 3);
  });

  // 2. Frost Cell icon (20x24)
  makeTexture(scene, HUD_TEX.frostCell, 20, 24, (g) => {
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(10, 0),
        new Phaser.Geom.Point(19, 7),
        new Phaser.Geom.Point(19, 17),
        new Phaser.Geom.Point(10, 24),
        new Phaser.Geom.Point(1, 17),
        new Phaser.Geom.Point(1, 7),
      ],
      true,
    );
    g.fillStyle(PALETTE.cyan, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(10, 2),
        new Phaser.Geom.Point(17, 8),
        new Phaser.Geom.Point(17, 16),
        new Phaser.Geom.Point(10, 22),
        new Phaser.Geom.Point(3, 16),
        new Phaser.Geom.Point(3, 8),
      ],
      true,
    );
    g.fillStyle(PALETTE.white, 0.9);
    g.fillTriangle(10, 3, 4, 8, 10, 12);
    g.fillStyle(PALETTE.iceBlueLight, 0.85);
    g.fillRect(8, 10, 4, 6);
  });

  // 3. Parry Shield/Crest icon (22x22)
  makeTexture(scene, HUD_TEX.parryIcon, 22, 22, (g) => {
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(11, 1),
        new Phaser.Geom.Point(20, 5),
        new Phaser.Geom.Point(18, 15),
        new Phaser.Geom.Point(11, 21),
        new Phaser.Geom.Point(4, 15),
        new Phaser.Geom.Point(2, 5),
      ],
      true,
    );
    g.fillStyle(PALETTE.white, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(11, 3),
        new Phaser.Geom.Point(18, 6),
        new Phaser.Geom.Point(16, 14),
        new Phaser.Geom.Point(11, 19),
        new Phaser.Geom.Point(6, 14),
        new Phaser.Geom.Point(4, 6),
      ],
      true,
    );
    g.fillStyle(PALETTE.iceBlue, 1);
    g.fillRect(10, 5, 2, 12);
    g.fillRect(6, 9, 10, 2);
  });

  // 4. Red edge damage vignette (full screen, PALETTE.dangerRed only)
  makeTexture(scene, HUD_TEX.vignette, GAME.WIDTH, GAME.HEIGHT, (g) => {
    const steps = 14;
    const maxThick = 46;
    for (let i = 0; i < steps; i++) {
      const t = 1 - i / steps;
      const alpha = 0.06 * t;
      const inset = i * (maxThick / steps);
      g.fillStyle(PALETTE.dangerRed, alpha);
      // Top, bottom, left, right edge bands
      g.fillRect(0, inset, GAME.WIDTH, maxThick / steps + 1);
      g.fillRect(0, GAME.HEIGHT - inset - maxThick / steps, GAME.WIDTH, maxThick / steps + 1);
      g.fillRect(inset, 0, maxThick / steps + 1, GAME.HEIGHT);
      g.fillRect(GAME.WIDTH - inset - maxThick / steps, 0, maxThick / steps + 1, GAME.HEIGHT);
    }
  });
}
