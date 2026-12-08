import Phaser from 'phaser';
import { LEVEL_COUNT } from '@/config/constants';
import { DEPTH, GAME } from '@/config/game';
import { PALETTE } from '@/config/palette';

const LAYER_WIDTH = 512;
const LAYER_HEIGHT = GAME.HEIGHT;

const PARALLAX_FACTORS = {
  far: 0.2,
  mid: 0.5,
  near: 0.8,
} as const;

const BG_DEPTH = {
  sky: DEPTH.background,
  far: DEPTH.background + 10,
  mid: DEPTH.background + 25,
  near: DEPTH.background + 40,
  particles: DEPTH.background + 55,
} as const;

const TEX_SNOW = 'bg-particle-snow';
const TEX_GLOW = 'bg-particle-glow';

interface LevelBgSpec {
  skyTop: number;
  skyBottom: number;
  farColor: number;
  farAlpha: number;
  midColor: number;
  midAlpha: number;
  nearColor: number;
  nearAlpha: number;
  particleKind: 'snow' | 'glow';
}

const LEVEL_SPECS: readonly LevelBgSpec[] = [
  // Level 0: Snow Forest (light blue daytime sky, distant mountains, pine silhouettes, snow)
  {
    skyTop: PALETTE.iceBlueDark,
    skyBottom: PALETTE.iceBlue,
    farColor: PALETTE.navyMid,
    farAlpha: 0.55,
    midColor: PALETTE.navyMid,
    midAlpha: 0.72,
    nearColor: PALETTE.navyDark,
    nearAlpha: 0.85,
    particleKind: 'snow',
  },
  // Level 1: Frozen Castle (dusty blue dusk, distant castle outline, broken stone pillars, snow)
  {
    skyTop: PALETTE.navyMid,
    skyBottom: PALETTE.navyDusk,
    farColor: PALETTE.navyLight,
    farAlpha: 0.58,
    midColor: PALETTE.navyMid,
    midAlpha: 0.76,
    nearColor: PALETTE.navyDark,
    nearAlpha: 0.88,
    particleKind: 'snow',
  },
  // Level 2: Ice Cave (very dark navy-black boss mood, stalactites, glowing ice crystals, cyan glow)
  {
    skyTop: PALETTE.navyDeep,
    skyBottom: PALETTE.navyDark,
    farColor: PALETTE.navyMid,
    farAlpha: 0.82,
    midColor: PALETTE.navyLight,
    midAlpha: 0.45,
    nearColor: PALETTE.navyDark,
    nearAlpha: 0.9,
    particleKind: 'glow',
  },
];

/**
 * Reusable 3-level parallax background system.
 * Generates textures once with Phaser Graphics -> generateTexture(), then
 * renders a gradient sky, 3 scrollFactor(0) tileSprites (0.2x, 0.5x, 0.8x),
 * and a particle emitter below all gameplay objects.
 */
export class BackgroundManager {
  private sky?: Phaser.GameObjects.TileSprite;
  private farLayer?: Phaser.GameObjects.TileSprite;
  private midLayer?: Phaser.GameObjects.TileSprite;
  private nearLayer?: Phaser.GameObjects.TileSprite;
  private particles?: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private scene: Phaser.Scene) {}

  create(levelIndex: number): void {
    this.destroy();

    const idx = Phaser.Math.Clamp(Math.floor(levelIndex), 0, LEVEL_COUNT - 1);
    const spec = LEVEL_SPECS[idx];

    this.ensureLevelTextures(idx, spec);
    this.ensureParticleTextures();

    this.scene.cameras.main.setBackgroundColor(spec.skyTop);

    this.sky = this.scene.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, `bg-sky-${idx}`)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(BG_DEPTH.sky);

    this.farLayer = this.scene.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, `bg-far-${idx}`)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(BG_DEPTH.far);

    this.midLayer = this.scene.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, `bg-mid-${idx}`)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(BG_DEPTH.mid);

    this.nearLayer = this.scene.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, `bg-near-${idx}`)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(BG_DEPTH.near);

    this.particles = this.createParticles(spec.particleKind);
  }

  update(): void {
    const scrollX = this.scene.cameras.main.scrollX;
    if (this.farLayer) this.farLayer.tilePositionX = scrollX * PARALLAX_FACTORS.far;
    if (this.midLayer) this.midLayer.tilePositionX = scrollX * PARALLAX_FACTORS.mid;
    if (this.nearLayer) this.nearLayer.tilePositionX = scrollX * PARALLAX_FACTORS.near;
  }

  destroy(): void {
    this.sky?.destroy();
    this.farLayer?.destroy();
    this.midLayer?.destroy();
    this.nearLayer?.destroy();
    this.particles?.destroy();
    this.sky = undefined;
    this.farLayer = undefined;
    this.midLayer = undefined;
    this.nearLayer = undefined;
    this.particles = undefined;
  }

  /* ------------------------------------------------------ particle emitter */

  private createParticles(kind: 'snow' | 'glow'): Phaser.GameObjects.Particles.ParticleEmitter {
    if (kind === 'glow') {
      const emitter = this.scene.add.particles(0, 0, TEX_GLOW, {
        x: { min: 16, max: GAME.WIDTH - 16 },
        y: { min: 40, max: GAME.HEIGHT - 24 },
        lifespan: { min: 3200, max: 5200 },
        speedY: { min: -30, max: -10 },
        speedX: { min: -12, max: 12 },
        scale: { start: 0.6, end: 1.15 },
        alpha: { start: 0.15, end: 0.55 },
        frequency: 150,
        quantity: 1,
        tint: PALETTE.cyan,
      });
      emitter.setScrollFactor(0).setDepth(BG_DEPTH.particles);
      emitter.fastForward(3500);
      return emitter;
    }

    const emitter = this.scene.add.particles(0, 0, TEX_SNOW, {
      x: { min: -30, max: GAME.WIDTH + 40 },
      y: -12,
      lifespan: 9500,
      speedY: { min: 42, max: 88 },
      speedX: { min: -18, max: 14 },
      scale: { min: 0.6, max: 1.25 },
      alpha: { start: 0.72, end: 0.15 },
      frequency: 95,
      quantity: 1,
      tint: PALETTE.white,
    });
    emitter.setScrollFactor(0).setDepth(BG_DEPTH.particles);
    emitter.fastForward(5000);
    return emitter;
  }

  /* --------------------------------------------------- one-time generation */

  private ensureParticleTextures(): void {
    if (!this.scene.textures.exists(TEX_SNOW)) {
      const g = this.scene.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(PALETTE.white, 1);
      g.fillRect(0, 0, 3, 3);
      g.generateTexture(TEX_SNOW, 3, 3);
      g.destroy();
    }

    if (!this.scene.textures.exists(TEX_GLOW)) {
      const g = this.scene.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(PALETTE.cyan, 0.3);
      g.fillCircle(4, 4, 4);
      g.fillStyle(PALETTE.cyan, 0.85);
      g.fillCircle(4, 4, 2);
      g.fillStyle(PALETTE.white, 0.9);
      g.fillRect(3, 3, 2, 2);
      g.generateTexture(TEX_GLOW, 8, 8);
      g.destroy();
    }
  }

  private ensureLevelTextures(idx: number, spec: LevelBgSpec): void {
    this.buildOnce(`bg-sky-${idx}`, 32, LAYER_HEIGHT, (g) => {
      const bands = 36;
      const bandH = Math.ceil(LAYER_HEIGHT / bands);
      const top = Phaser.Display.Color.IntegerToColor(spec.skyTop);
      const bot = Phaser.Display.Color.IntegerToColor(spec.skyBottom);
      for (let i = 0; i < bands; i++) {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bot, bands - 1, i);
        g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
        g.fillRect(0, i * bandH, 32, bandH + 1);
      }
    });

    this.buildOnce(`bg-far-${idx}`, LAYER_WIDTH, LAYER_HEIGHT, (g) => {
      g.fillStyle(spec.farColor, spec.farAlpha);
      if (idx === 0) drawMountainSilhouettes(g);
      else if (idx === 1) drawCastleSilhouettes(g);
      else drawStalactites(g);
    });

    this.buildOnce(`bg-mid-${idx}`, LAYER_WIDTH, LAYER_HEIGHT, (g) => {
      g.fillStyle(spec.midColor, spec.midAlpha);
      if (idx === 0) drawForestRidge(g);
      else if (idx === 1) drawFortressWalls(g);
      else drawCaveArches(g);
    });

    this.buildOnce(`bg-near-${idx}`, LAYER_WIDTH, LAYER_HEIGHT, (g) => {
      g.fillStyle(spec.nearColor, spec.nearAlpha);
      if (idx === 0) drawPineSilhouettes(g);
      else if (idx === 1) drawBrokenPillars(g);
      else drawIceCrystals(g);
    });
  }

  private buildOnce(
    key: string,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ): void {
    if (this.scene.textures.exists(key)) return;
    const g = this.scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }
}

/* ------------------------------------------------ procedural silhouettes */

function drawMountainSilhouettes(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  const peaks = [
    [0, 340],
    [76, 220],
    [152, 310],
    [244, 178],
    [340, 300],
    [428, 210],
    [LAYER_WIDTH, 340],
  ];
  g.beginPath();
  g.moveTo(0, base);
  for (const [x, y] of peaks) g.lineTo(x, y);
  g.lineTo(LAYER_WIDTH, base);
  g.closePath();
  g.fillPath();
}

function drawForestRidge(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  const ridge = [
    [0, 390],
    [64, 355],
    [128, 378],
    [200, 336],
    [276, 372],
    [352, 346],
    [432, 376],
    [LAYER_WIDTH, 390],
  ];
  g.beginPath();
  g.moveTo(0, base);
  for (const [x, y] of ridge) g.lineTo(x, y);
  g.lineTo(LAYER_WIDTH, base);
  g.closePath();
  g.fillPath();
}

function drawPineSilhouettes(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  g.fillRect(0, base - 44, LAYER_WIDTH, 44);
  const trees = [
    { x: 36, h: 150, w: 56 },
    { x: 108, h: 188, w: 68 },
    { x: 184, h: 136, w: 50 },
    { x: 256, h: 204, w: 72 },
    { x: 334, h: 162, w: 58 },
    { x: 408, h: 190, w: 66 },
    { x: 476, h: 144, w: 52 },
  ];
  for (const t of trees) {
    const top = base - t.h;
    for (let tier = 0; tier < 3; tier++) {
      const ty = top + tier * (t.h * 0.24);
      const tw = t.w * (0.48 + tier * 0.26);
      const th = t.h * 0.36;
      g.fillTriangle(t.x, ty, t.x - tw / 2, ty + th, t.x + tw / 2, ty + th);
    }
    g.fillRect(t.x - 4, base - 56, 8, 20);
  }
}

function drawCastleSilhouettes(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  g.fillRect(0, 350, LAYER_WIDTH, base - 350);

  // Main keep + battlements
  g.fillRect(140, 210, 120, 150);
  for (let bx = 142; bx < 256; bx += 22) {
    g.fillRect(bx, 196, 12, 14);
  }
  // Left spire tower
  g.fillRect(68, 240, 44, 120);
  g.fillTriangle(90, 184, 64, 240, 116, 240);

  // Tall right citadel tower
  g.fillRect(348, 176, 54, 184);
  g.fillTriangle(375, 118, 342, 176, 408, 176);

  // Connecting curtain wall with merlons
  g.fillRect(260, 286, 88, 74);
  for (let bx = 266; bx < 342; bx += 20) {
    g.fillRect(bx, 274, 10, 12);
  }
}

function drawFortressWalls(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  g.fillRect(0, 412, LAYER_WIDTH, base - 412);
  const blocks = [
    [16, 330, 76, 90],
    [124, 356, 96, 64],
    [264, 316, 88, 104],
    [392, 344, 100, 76],
  ];
  for (const [x, y, w, h] of blocks) {
    g.fillRect(x, y, w, h);
    g.fillRect(x + 8, y - 14, 16, 14);
    g.fillRect(x + w - 24, y - 14, 16, 14);
  }
}

function drawBrokenPillars(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  g.fillRect(0, base - 26, LAYER_WIDTH, 26);

  const pillars = [
    { x: 32, w: 34, h: 170, slant: 18 },
    { x: 136, w: 40, h: 230, slant: -22 },
    { x: 244, w: 32, h: 145, slant: 14 },
    { x: 342, w: 42, h: 210, slant: -16 },
    { x: 448, w: 34, h: 165, slant: 20 },
  ];

  for (const p of pillars) {
    const topY = base - p.h;
    // Plinth
    g.fillRect(p.x - 6, base - 44, p.w + 12, 20);
    // Shaft with jagged broken top
    g.beginPath();
    g.moveTo(p.x, base - 44);
    g.lineTo(p.x, topY + Math.max(0, p.slant));
    g.lineTo(p.x + p.w * 0.45, topY + 6);
    g.lineTo(p.x + p.w, topY + Math.max(0, -p.slant));
    g.lineTo(p.x + p.w, base - 44);
    g.closePath();
    g.fillPath();
  }
}

function drawStalactites(g: Phaser.GameObjects.Graphics): void {
  // Ceiling crust
  g.fillRect(0, 0, LAYER_WIDTH, 32);
  const icicles = [
    [0, 128],
    [44, 190],
    [92, 98],
    [138, 224],
    [192, 134],
    [244, 240],
    [304, 118],
    [356, 204],
    [412, 146],
    [464, 212],
  ];
  for (let i = 0; i < icicles.length; i++) {
    const [x, len] = icicles[i];
    const nextX = i + 1 < icicles.length ? icicles[i + 1][0] : LAYER_WIDTH;
    const mid = (x + nextX) / 2;
    g.fillTriangle(x, 28, nextX, 28, mid, len);
  }
  // Subtle floor ridge
  g.fillRect(0, LAYER_HEIGHT - 38, LAYER_WIDTH, 38);
}

function drawCaveArches(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  g.fillRect(0, 0, LAYER_WIDTH, 16);
  g.fillRect(0, base - 28, LAYER_WIDTH, 28);
  const columns = [
    { x: 84, w: 36 },
    { x: 268, w: 44 },
    { x: 432, w: 32 },
  ];
  for (const col of columns) {
    g.fillRect(col.x, 12, col.w, base - 36);
    g.fillTriangle(col.x - 18, 12, col.x + col.w + 18, 12, col.x + col.w / 2, 120);
    g.fillTriangle(col.x - 16, base - 24, col.x + col.w + 16, base - 24, col.x + col.w / 2, base - 110);
  }
}

function drawIceCrystals(g: Phaser.GameObjects.Graphics): void {
  const base = LAYER_HEIGHT;
  g.fillStyle(PALETTE.navyDark, 0.9);
  g.fillRect(0, base - 26, LAYER_WIDTH, 26);

  const clusters = [
    { x: 48, h: 132, w: 28 },
    { x: 68, h: 92, w: 22 },
    { x: 176, h: 158, w: 32 },
    { x: 198, h: 108, w: 24 },
    { x: 312, h: 142, w: 30 },
    { x: 436, h: 168, w: 34 },
    { x: 460, h: 104, w: 22 },
  ];

  for (const c of clusters) {
    const topY = base - 24 - c.h;
    // Dark navy crystal body
    g.fillStyle(PALETTE.navyDark, 0.92);
    g.beginPath();
    g.moveTo(c.x - c.w / 2, base - 24);
    g.lineTo(c.x - c.w * 0.35, topY + 28);
    g.lineTo(c.x, topY);
    g.lineTo(c.x + c.w * 0.35, topY + 28);
    g.lineTo(c.x + c.w / 2, base - 24);
    g.closePath();
    g.fillPath();

    // Dim, low-contrast glowing cyan & ice-blue facet edges
    g.fillStyle(PALETTE.iceBlue, 0.24);
    g.fillTriangle(c.x, topY, c.x - c.w * 0.35, topY + 28, c.x, base - 24);

    g.lineStyle(1, PALETTE.cyan, 0.28);
    g.beginPath();
    g.moveTo(c.x - c.w * 0.35, topY + 28);
    g.lineTo(c.x, topY);
    g.lineTo(c.x + c.w * 0.35, topY + 28);
    g.strokePath();
  }
}
