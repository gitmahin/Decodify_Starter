import Phaser from 'phaser';
import { PALETTE } from '@/config/palette';
import { seededRandom } from '@/utils/math';

/**
 * Runtime procedural canvas art for Decodify.
 * All sprites and tiles are crisp, high-contrast, and theme-ready with zero
 * external asset licensing risks.
 */

export const TEX = {
  hero: 'hero',
  skeleton: 'skeleton',
  flyer: 'flyer',
  bomber: 'bomber',
  charger: 'charger',
  warden: 'warden',
  wardenGlow: 'warden-blade-glow',
  frostMist: 'warden-frost-mist',
  bossSlash: 'boss-slash-arc',
  bossSnowOrb: 'boss-snow-orb',
  bossGroundWarn: 'boss-ground-warn',
  bossShard: 'boss-crystal-shard',
  npc: 'npc',
  coin: 'coin',
  prism: 'prism',
  heart: 'heart',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  crumble: 'crumble',
  checkpoint: 'checkpoint',
  phaseSwitch: 'phase-switch',
  phaseGate: 'phase-gate',
  dashPad: 'dash-pad',
  particle: 'particle',
  sword: 'player-sword',
  slashArc: 'player-slash-arc',
  parryRing: 'player-parry-ring',
  dashPuff: 'player-dash-puff',
  projKnife: 'proj-knife',
  projFlare: 'proj-flare',
  projSnowball: 'proj-snowball',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
} as const;

/**
 * Hooded Assassin sheet: 12 frames of 32×32 laid out left to right:
 * 0-1 idle | 2-5 walk | 6 jump | 7 fall | 8 hurt | 9-11 death
 */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 12;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  // Frozen permafrost stone sub-tile
  ctx.fillStyle = '#1a3052';
  ctx.fillRect(0, 0, 32, 32);

  // Subtle dark lower frost shadow
  ctx.fillStyle = '#11203a';
  ctx.fillRect(0, 20, 32, 12);

  // Subtle frozen stone block seams
  ctx.fillStyle = '#0a1426';
  ctx.fillRect(0, 15, 32, 2);
  ctx.fillRect(15, 0, 2, 15);
  ctx.fillRect(6, 17, 2, 15);
  ctx.fillRect(24, 17, 2, 15);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(158, 200, 235, 0.22)';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 24), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 3 + Math.floor(rand() * 14), 2, 1);
  }

  ctx.strokeStyle = '#050a14';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  // Thick winter snow & ice crust on top (bright so floors pop over dark navy backgrounds)
  ctx.fillStyle = '#5c8ab8';
  ctx.fillRect(0, 0, 32, 10);
  ctx.fillStyle = '#9ec8eb';
  ctx.fillRect(0, 0, 32, 7);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 10, 32, 1);

  // Chilled icicles / snow drips along the lip
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillStyle = '#9ec8eb';
    ctx.fillRect(x, 10, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1, 10, 1, 4);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // Crisp frosted ice-bridge platform
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 5, 32, 10);
  ctx.fillStyle = '#355c87';
  ctx.fillRect(1, 6, 30, 8);
  ctx.fillStyle = '#9ec8eb';
  ctx.fillRect(1, 6, 30, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 6, 30, 2);

  // Ice support struts
  ctx.fillStyle = '#5c8ab8';
  ctx.fillRect(5, 15, 3, 4);
  ctx.fillRect(24, 15, 3, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(6, 15, 1, 3);
  ctx.fillRect(25, 15, 1, 3);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 11);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ff6b6b';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 13, 1, 5);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#334155';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#00f5d4';
  ctx.fillRect(4, 3, 88, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#94a3b8';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

function drawCrumble(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 16);
  ctx.fillStyle = '#475569';
  rounded(ctx, 0, 0, 32, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(2, 1, 28, 3);
  // Crack lines
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 2);
  ctx.lineTo(13, 8);
  ctx.lineTo(11, 13);
  ctx.moveTo(22, 2);
  ctx.lineTo(19, 9);
  ctx.stroke();
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawPrism(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  // Outer glow diamond
  ctx.fillStyle = 'rgba(0, 245, 212, 0.28)';
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.lineTo(23, 12);
  ctx.lineTo(12, 23);
  ctx.lineTo(1, 12);
  ctx.closePath();
  ctx.fill();
  // Crystal body
  ctx.fillStyle = '#00f5d4';
  ctx.beginPath();
  ctx.moveTo(12, 3);
  ctx.lineTo(20, 12);
  ctx.lineTo(12, 21);
  ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();
  // Highlight facet
  ctx.fillStyle = '#b8fff3';
  ctx.beginPath();
  ctx.moveTo(12, 3);
  ctx.lineTo(17, 12);
  ctx.lineTo(12, 13);
  ctx.lineTo(7, 12);
  ctx.closePath();
  ctx.fill();
  // Inner core
  ctx.fillStyle = '#ffffff';
  circle(ctx, 12, 12, 2.2);
  ctx.fill();
}

function drawHeart(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(12, 20);
  ctx.bezierCurveTo(3, 14, 2, 7, 7, 5);
  ctx.bezierCurveTo(10, 4, 12, 7, 12, 8);
  ctx.bezierCurveTo(12, 7, 14, 4, 17, 5);
  ctx.bezierCurveTo(22, 7, 21, 14, 12, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff9eb5';
  circle(ctx, 8, 8.5, 2.2);
  ctx.fill();
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(13, 6, 2, 90);
  circle(ctx, 16, 6, 5);
  ctx.fillStyle = '#00f5d4';
  ctx.fill();
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawCheckpoint(ctx: Ctx): void {
  // 2 frames of 32x48: frame 0 inactive, frame 1 active
  ctx.clearRect(0, 0, 64, 48);
  const drawFrame = (ox: number, active: boolean) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox + 10, 42, 12, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox + 14, 10, 4, 34);
    circle(ctx, ox + 16, 9, 4);
    ctx.fillStyle = active ? '#00f5d4' : '#64748b';
    ctx.fill();
    // Banner
    ctx.fillStyle = active ? '#00f5d4' : '#475569';
    ctx.beginPath();
    ctx.moveTo(ox + 18, 13);
    ctx.lineTo(ox + 30, 18);
    ctx.lineTo(ox + 18, 24);
    ctx.closePath();
    ctx.fill();
    if (active) {
      ctx.fillStyle = 'rgba(0, 245, 212, 0.35)';
      circle(ctx, ox + 16, 9, 7);
      ctx.fill();
    }
  };
  drawFrame(0, false);
  drawFrame(32, true);
}

function drawPhaseSwitch(ctx: Ctx): void {
  // 2 frames of 32x32: frame 0 cyan (off), frame 1 magenta (on)
  ctx.clearRect(0, 0, 64, 32);
  const drawFrame = (ox: number, on: boolean) => {
    ctx.fillStyle = '#1e293b';
    rounded(ctx, ox + 4, 24, 24, 8, 2);
    ctx.fill();
    ctx.fillStyle = on ? '#ef476f' : '#00f5d4';
    rounded(ctx, ox + 8, 8, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 16, 16, 4);
    ctx.fill();
  };
  drawFrame(0, false);
  drawFrame(32, true);
}

function drawPhaseGate(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = 'rgba(239, 71, 111, 0.35)';
  ctx.fillRect(4, 0, 24, 32);
  ctx.strokeStyle = '#ff6b9d';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 1, 22, 30);
  ctx.fillStyle = '#ffd1dc';
  for (let y = 4; y < 30; y += 8) {
    ctx.fillRect(8, y, 16, 2);
  }
}

function drawDashPad(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 24);
  ctx.fillStyle = '#1e293b';
  rounded(ctx, 2, 16, 28, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#00f5d4';
  // Chevrons pointing right
  [6, 15].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x + 7, 11);
    ctx.lineTo(x, 16);
    ctx.lineTo(x + 3, 11);
    ctx.closePath();
    ctx.fill();
  });
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawSkeleton(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, step: number) => {
    const bob = step > 0 ? 1 : 0;
    // Skull (white & pale ice-blue with dark navy outline)
    ctx.fillStyle = '#050a14';
    rounded(ctx, ox + 8, 3 + bob, 16, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    rounded(ctx, ox + 9, 4 + bob, 14, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#9ec8eb';
    ctx.fillRect(ox + 10, 11 + bob, 12, 3);
    // Jaw teeth
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 12, 13 + bob, 2, 2);
    ctx.fillRect(ox + 15, 13 + bob, 2, 2);
    ctx.fillRect(ox + 18, 13 + bob, 2, 2);
    // Cyan eye sockets
    ctx.fillStyle = '#050a14';
    ctx.fillRect(ox + 11, 7 + bob, 4, 4);
    ctx.fillRect(ox + 17, 7 + bob, 4, 4);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(ox + 12, 8 + bob, 2, 2);
    ctx.fillRect(ox + 18, 8 + bob, 2, 2);

    // Spine & ribcage
    ctx.fillStyle = '#050a14';
    ctx.fillRect(ox + 10, 16 + bob, 12, 9);
    ctx.fillStyle = '#9ec8eb';
    ctx.fillRect(ox + 15, 16 + bob, 2, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 11, 17 + bob, 10, 2);
    ctx.fillRect(ox + 12, 20 + bob, 8, 2);
    ctx.fillRect(ox + 13, 23 + bob, 6, 2);

    // Walking bone legs
    ctx.fillStyle = '#050a14';
    ctx.fillRect(ox + 10 + step, 25, 4, 6);
    ctx.fillRect(ox + 18 - step, 25, 4, 6);
    ctx.fillStyle = '#9ec8eb';
    ctx.fillRect(ox + 11 + step, 25, 2, 5);
    ctx.fillRect(ox + 19 - step, 25, 2, 5);
  };
  frame(0, 0);
  frame(32, 2);
}

function drawFlyer(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, wingUp: boolean) => {
    const wy = wingUp ? 7 : 16;
    const tipY = wingUp ? 4 : 23;

    // Pale ice-blue/white Frost Bat wings with dark navy outline
    ctx.fillStyle = '#050a14';
    ctx.beginPath();
    ctx.moveTo(ox + 12, 15);
    ctx.lineTo(ox + 2, tipY);
    ctx.lineTo(ox + 5, wy + 5);
    ctx.lineTo(ox + 11, 19);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 20, 15);
    ctx.lineTo(ox + 30, tipY);
    ctx.lineTo(ox + 27, wy + 5);
    ctx.lineTo(ox + 21, 19);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#9ec8eb';
    ctx.beginPath();
    ctx.moveTo(ox + 12, 15);
    ctx.lineTo(ox + 4, tipY + (wingUp ? 2 : -2));
    ctx.lineTo(ox + 11, 18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 20, 15);
    ctx.lineTo(ox + 28, tipY + (wingUp ? 2 : -2));
    ctx.lineTo(ox + 21, 18);
    ctx.closePath();
    ctx.fill();

    // Ears
    ctx.fillStyle = '#5c8ab8';
    ctx.beginPath();
    ctx.moveTo(ox + 11, 10);
    ctx.lineTo(ox + 10, 5);
    ctx.lineTo(ox + 14, 9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 21, 10);
    ctx.lineTo(ox + 22, 5);
    ctx.lineTo(ox + 18, 9);
    ctx.closePath();
    ctx.fill();

    // Ice-wisp body
    ctx.fillStyle = '#050a14';
    circle(ctx, ox + 16, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#1a3052';
    circle(ctx, ox + 16, 15, 5.5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 13, 11, 6, 2);

    // Glowing cyan eyes
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(ox + 13, 14, 2, 2);
    ctx.fillRect(ox + 17, 14, 2, 2);
  };
  frame(0, true);
  frame(32, false);
}

function drawBomber(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, step: number) => {
    // Danger-red frost bomb / fuse orb held on top
    ctx.fillStyle = '#050a14';
    circle(ctx, ox + 16, 7, 5);
    ctx.fill();
    ctx.fillStyle = '#ef3340';
    circle(ctx, ox + 16, 7, 3.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 15, 4, 2, 2);

    // Heavy ice-armored body
    ctx.fillStyle = '#050a14';
    rounded(ctx, ox + 5, 11, 22, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#355c87';
    rounded(ctx, ox + 6, 12, 20, 14, 4);
    ctx.fill();
    // Pale ice-blue/white shoulder plates
    ctx.fillStyle = '#9ec8eb';
    rounded(ctx, ox + 7, 12, 18, 5, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 9, 13, 14, 2);

    // Dark visor + cyan core eye
    ctx.fillStyle = '#050a14';
    ctx.fillRect(ox + 9, 18, 14, 5);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(ox + 11, 19, 4, 3);
    ctx.fillRect(ox + 17, 19, 4, 3);

    // Boots
    ctx.fillStyle = '#050a14';
    rounded(ctx, ox + 7 + step, 26, 7, 5, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - step, 26, 7, 5, 2);
    ctx.fill();
    ctx.fillStyle = '#9ec8eb';
    ctx.fillRect(ox + 8 + step, 27, 5, 2);
    ctx.fillRect(ox + 19 - step, 27, 5, 2);
  };
  frame(0, 0);
  frame(32, 2);
}

function drawCharger(ctx: Ctx): void {
  ctx.clearRect(0, 0, 72, 32);
  const frame = (ox: number, step: number) => {
    // Armored body
    ctx.fillStyle = '#dc2626';
    rounded(ctx, ox + 5, 8, 26, 19, 6);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    rounded(ctx, ox + 8, 10, 20, 6, 4);
    ctx.fill();
    // Horns
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(ox + 5, 13);
    ctx.lineTo(ox + 1, 7);
    ctx.lineTo(ox + 8, 10);
    ctx.closePath();
    ctx.fill();
    // Angry visor
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(ox + 8, 15, 16, 5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ox + 10, 16, 5, 3);
    // Heavy legs
    ctx.fillStyle = '#7f1d1d';
    rounded(ctx, ox + 7 + step, 25, 8, 6, 2);
    ctx.fill();
    rounded(ctx, ox + 21 - step, 25, 8, 6, 2);
    ctx.fill();
  };
  frame(0, 0);
  frame(36, 2);
}

/**
 * Winter Knight (Hooded Knight) sheet: 7 frames of 64×64 laid out left to right:
 * 0-1 idle | 2-3 walk | 4 hit | 5-6 death
 */
export const BOSS_FRAME_SIZE = 64;
export const BOSS_FRAME_COUNT = 7;

function drawWarden(ctx: Ctx): void {
  // Winter Knight palette: dark navy cape/armor, ice-blue/white crown & sword, cyan visor glow
  const outline = '#050a14';
  const capeDark = '#0a1426';
  const capeMid = '#1a3052';
  const capeRim = '#5c8ab8';
  const armorDark = '#11203a';
  const armorLight = '#5c8ab8';
  const crown = '#9ec8eb';
  const bladeCore = '#9ec8eb';
  const bladeEdge = '#ffffff';
  const cyan = '#00e5ff';

  const drawFrame = (index: number) => {
    const ox = index * BOSS_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, BOSS_FRAME_SIZE, BOSS_FRAME_SIZE);

    if (index >= 5) {
      // Death frames (5 = kneeling collapse, 6 = fallen cloak & sword)
      if (index === 5) {
        ctx.fillStyle = capeDark;
        rounded(ctx, ox + 14, 28, 30, 30, 6);
        ctx.fill();
        ctx.strokeStyle = capeRim;
        ctx.lineWidth = 1;
        rounded(ctx, ox + 14, 28, 30, 30, 6);
        ctx.stroke();
        // Fallen diagonal sword
        ctx.strokeStyle = bladeEdge;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ox + 26, 46);
        ctx.lineTo(ox + 54, 34);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = capeDark;
        rounded(ctx, ox + 10, 46, 38, 12, 4);
        ctx.fill();
        ctx.fillStyle = crown;
        ctx.fillRect(ox + 20, 44, 10, 4);
        ctx.fillStyle = bladeCore;
        ctx.fillRect(ox + 30, 50, 26, 3);
      }
      ctx.restore();
      return;
    }

    const bob = index === 1 || index === 3 ? 1 : 0;
    const walkStep = index === 2 ? -3 : index === 3 ? 3 : 0;
    const hitBack = index === 4 ? -3 : 0;

    // 1. Flowing tattered dark-navy cape with ice-blue rim (behind legs)
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.moveTo(ox + 22 + hitBack, 16 + bob);
    ctx.lineTo(ox + 34 + hitBack, 16 + bob);
    ctx.lineTo(ox + 36 + hitBack, 54);
    ctx.lineTo(ox + 10 + hitBack, 56);
    ctx.lineTo(ox + 16 + hitBack, 34 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = capeMid;
    ctx.beginPath();
    ctx.moveTo(ox + 23 + hitBack, 17 + bob);
    ctx.lineTo(ox + 33 + hitBack, 17 + bob);
    ctx.lineTo(ox + 34 + hitBack, 52);
    ctx.lineTo(ox + 13 + hitBack, 54);
    ctx.lineTo(ox + 18 + hitBack, 34 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = capeRim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox + 22 + hitBack, 17 + bob);
    ctx.lineTo(ox + 12 + hitBack, 54);
    ctx.stroke();

    // 2. Armored legs & boots
    ctx.fillStyle = outline;
    ctx.fillRect(ox + 21 + walkStep, 40, 7, 20);
    ctx.fillRect(ox + 30 - walkStep, 40, 7, 20);
    ctx.fillStyle = armorDark;
    ctx.fillRect(ox + 22 + walkStep, 41, 5, 11);
    ctx.fillRect(ox + 31 - walkStep, 41, 5, 11);
    ctx.fillStyle = armorLight;
    ctx.fillRect(ox + 21 + walkStep, 52, 8, 7);
    ctx.fillRect(ox + 30 - walkStep, 52, 8, 7);

    // 3. Chestplate & pauldron
    ctx.fillStyle = outline;
    rounded(ctx, ox + 20 + hitBack, 21 + bob, 16, 20, 4);
    ctx.fill();
    ctx.fillStyle = armorDark;
    rounded(ctx, ox + 21 + hitBack, 22 + bob, 14, 18, 3);
    ctx.fill();
    // Shoulder pauldron
    ctx.fillStyle = armorLight;
    rounded(ctx, ox + 17 + hitBack, 21 + bob, 10, 8, 3);
    ctx.fill();
    ctx.fillStyle = bladeEdge;
    ctx.fillRect(ox + 19 + hitBack, 22 + bob, 6, 2);

    // 4. Hooded visor helmet + frost crown
    ctx.fillStyle = outline;
    rounded(ctx, ox + 22 + hitBack, 10 + bob, 13, 13, 3);
    ctx.fill();
    ctx.fillStyle = capeMid;
    rounded(ctx, ox + 23 + hitBack, 11 + bob, 11, 11, 2);
    ctx.fill();
    // Visor slits (cyan glow, or red/white on hit)
    ctx.fillStyle = outline;
    ctx.fillRect(ox + 25 + hitBack, 14 + bob, 8, 6);
    ctx.fillStyle = index === 4 ? bladeEdge : cyan;
    ctx.fillRect(ox + 27 + hitBack, 15 + bob, 2, 4);
    ctx.fillRect(ox + 30 + hitBack, 15 + bob, 2, 4);

    // Crown on hood
    ctx.fillStyle = crown;
    ctx.fillRect(ox + 23 + hitBack, 8 + bob, 11, 3);
    ctx.fillRect(ox + 23 + hitBack, 5 + bob, 2, 3);
    ctx.fillRect(ox + 27 + hitBack, 4 + bob, 3, 4);
    ctx.fillRect(ox + 32 + hitBack, 5 + bob, 2, 3);

    // 5. Baked-in large two-handed greatsword held diagonally upward
    const swX = ox + 30 + hitBack;
    const swY = 30 + bob;
    const tipX = ox + 59 + hitBack;
    const tipY = 5 + bob;

    // Dark outline
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(swX, swY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Ice-blue blade body
    ctx.strokeStyle = bladeCore;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(swX, swY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Bright white edge highlight
    ctx.strokeStyle = bladeEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(swX - 1, swY - 1);
    ctx.lineTo(tipX - 1, tipY - 1);
    ctx.stroke();

    // Crossguard & hilt
    ctx.strokeStyle = crown;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(swX - 5, swY - 4);
    ctx.lineTo(swX + 5, swY + 4);
    ctx.stroke();
    ctx.fillStyle = outline;
    ctx.fillRect(swX - 5, swY + 1, 4, 4);

    ctx.restore();
  };

  for (let i = 0; i < BOSS_FRAME_COUNT; i++) drawFrame(i);
}

function drawHero(ctx: Ctx): void {
  // Black-and-blue Hooded Assassin palette (ice blue/cyan scarf & trim for dark background readability)
  const cloak = '#0b101d';
  const cloakShade = '#060911';
  const hoodRim = '#5c8ab8';
  const scarf = '#00e5ff';
  const scarfShade = '#355c87';
  const boot = '#141e33';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    // Death frames (9, 10, 11)
    if (index >= 9) {
      const stage = index - 9; // 0 = kneeling, 1 = collapsing, 2 = fallen cloak + fading cyan sparks
      const alpha = stage === 2 ? 0.65 : 1;
      ctx.globalAlpha = alpha;

      if (stage === 0) {
        ctx.fillStyle = cloak;
        rounded(ctx, ox + 7, 13, 17, 15, 5);
        ctx.fill();
        ctx.strokeStyle = hoodRim;
        ctx.lineWidth = 1;
        rounded(ctx, ox + 7, 13, 17, 15, 5);
        ctx.stroke();
        ctx.fillStyle = scarf;
        ctx.fillRect(ox + 9, 20, 13, 3);
      } else if (stage === 1) {
        ctx.fillStyle = cloak;
        rounded(ctx, ox + 5, 20, 22, 9, 4);
        ctx.fill();
        ctx.strokeStyle = hoodRim;
        ctx.lineWidth = 1;
        rounded(ctx, ox + 5, 20, 22, 9, 4);
        ctx.stroke();
        ctx.fillStyle = scarf;
        ctx.fillRect(ox + 8, 22, 12, 2);
      } else {
        ctx.fillStyle = cloakShade;
        rounded(ctx, ox + 4, 24, 24, 5, 2);
        ctx.fill();
        ctx.fillStyle = scarf;
        ctx.fillRect(ox + 7, 25, 10, 2);
        ctx.fillRect(ox + 10, 18, 2, 2);
        ctx.fillRect(ox + 19, 15, 2, 2);
        ctx.fillRect(ox + 15, 11, 2, 2);
      }
      ctx.restore();
      return;
    }

    const isIdle = index <= 1;
    const isWalk = index >= 2 && index <= 5;
    const phase = isWalk ? index - 2 : 0;
    const bob = (isIdle && index === 1) || (isWalk && phase % 2 === 1) ? 1 : 0;
    const isJump = index === 6;
    const isFall = index === 7;
    const isHurt = index === 8;

    let footA = 27;
    let footB = 27;
    let offA = -5;
    let offB = 2;

    if (isWalk) {
      const swing = [0, 3, 0, -3][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -5 + swing;
      offB = 2 - swing;
      footA = 27 - lift;
      footB = 27 - (1 - lift);
    } else if (isJump) {
      footA = 24;
      footB = 25;
      offA = -4;
      offB = 2;
    } else if (isFall || isHurt) {
      footA = 26;
      footB = 26;
      offA = -7;
      offB = 3;
    }

    // Flowing ice-blue/cyan scarf tail behind cloak
    ctx.fillStyle = scarfShade;
    ctx.fillRect(ox + 2, 16 + bob, 7, 3);
    ctx.fillStyle = scarf;
    ctx.fillRect(ox + 3, 15 + bob, 6, 3);
    if (isWalk || isJump || isFall) {
      ctx.fillRect(ox + 1, 16 + bob + (isFall ? -2 : 0), 4, 2);
    }

    // Boots
    ctx.fillStyle = boot;
    rounded(ctx, ox + 15 + offA, footA, 5, 4, 1);
    ctx.fill();
    rounded(ctx, ox + 15 + offB, footB, 5, 4, 1);
    ctx.fill();

    // Cloak torso
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(ox + 9, 13 + bob);
    ctx.lineTo(ox + 23, 13 + bob);
    ctx.lineTo(ox + 25, 26 + bob);
    ctx.lineTo(ox + 7, 26 + bob);
    ctx.closePath();
    ctx.fill();

    // Dark lower cloak fold
    ctx.fillStyle = cloakShade;
    ctx.fillRect(ox + 9, 20 + bob, 14, 6);

    // Pointed Assassin Hood
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(ox + 15, 4 + bob);
    ctx.lineTo(ox + 24, 9 + bob);
    ctx.lineTo(ox + 23, 17 + bob);
    ctx.lineTo(ox + 8, 17 + bob);
    ctx.lineTo(ox + 9, 9 + bob);
    ctx.closePath();
    ctx.fill();

    // Ice-blue rim highlight on hood & shoulders (keeps silhouette readable on dark caves)
    ctx.strokeStyle = hoodRim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox + 9, 17 + bob);
    ctx.lineTo(ox + 9, 9 + bob);
    ctx.lineTo(ox + 15, 4 + bob);
    ctx.lineTo(ox + 24, 9 + bob);
    ctx.lineTo(ox + 23, 17 + bob);
    ctx.stroke();

    // Hood shadow face mask
    ctx.fillStyle = '#04070e';
    rounded(ctx, ox + 12, 10 + bob, 10, 6, 2);
    ctx.fill();

    // Eyes (bright cyan or danger flash on hurt)
    if (isHurt) {
      ctx.fillStyle = '#ef3340';
      ctx.fillRect(ox + 14, 12 + bob, 2, 2);
      ctx.fillRect(ox + 19, 12 + bob, 2, 2);
    } else {
      ctx.fillStyle = scarf;
      ctx.fillRect(ox + 15, 12 + bob, 2, 2);
      ctx.fillRect(ox + 19, 12 + bob, 2, 2);
    }

    // Recolored ice-blue/cyan scarf collar
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 9, 16 + bob, 14, 3, 1);
    ctx.fill();
    ctx.fillStyle = '#9ec8eb';
    ctx.fillRect(ox + 11, 16 + bob, 8, 1);

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

function makeGraphicTexture(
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

function createCombatTextures(scene: Phaser.Scene): void {
  // Small pixel sword pointing right (hilt left, white/ice-blue blade right)
  makeGraphicTexture(scene, TEX.sword, 22, 10, (g) => {
    // Pommel & grip (dark navy)
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillRect(0, 3, 5, 4);
    g.fillStyle(PALETTE.navyMid, 1);
    g.fillRect(1, 4, 3, 2);
    // Crossguard (ice blue)
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillRect(5, 1, 3, 8);
    g.fillStyle(PALETTE.iceBlue, 1);
    g.fillRect(5, 2, 2, 6);
    // Blade outline (dark navy so readable on bright & dark bgs)
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillRect(8, 2, 12, 6);
    g.fillRect(20, 3, 2, 4);
    // Ice-blue lower blade + bright white top edge
    g.fillStyle(PALETTE.iceBlueLight, 1);
    g.fillRect(8, 4, 11, 3);
    g.fillStyle(PALETTE.white, 1);
    g.fillRect(8, 3, 12, 2);
    g.fillRect(20, 4, 1, 2);
  });

  // Crescent slash arc trail (white core + cyan edge)
  makeGraphicTexture(scene, TEX.slashArc, 44, 44, (g) => {
    g.lineStyle(5, PALETTE.cyan, 0.75);
    g.beginPath();
    g.arc(14, 22, 18, -Math.PI * 0.44, Math.PI * 0.44, false);
    g.strokePath();

    g.lineStyle(2, PALETTE.white, 0.95);
    g.beginPath();
    g.arc(15, 22, 18, -Math.PI * 0.4, Math.PI * 0.4, false);
    g.strokePath();
  });

  // Cyan parry window / clash ring
  makeGraphicTexture(scene, TEX.parryRing, 36, 36, (g) => {
    g.lineStyle(3, PALETTE.cyan, 0.9);
    g.strokeCircle(18, 18, 14);
    g.lineStyle(1, PALETTE.white, 0.95);
    g.strokeCircle(18, 18, 11);
  });

  // Snow/ice puff at dash start
  makeGraphicTexture(scene, TEX.dashPuff, 16, 16, (g) => {
    g.fillStyle(PALETTE.iceBlueLight, 0.75);
    g.fillCircle(6, 9, 4);
    g.fillCircle(11, 8, 3);
    g.fillStyle(PALETTE.white, 0.9);
    g.fillCircle(8, 6, 3);
  });

  // Boss blade cyan additive glow strip (generated once)
  makeGraphicTexture(scene, TEX.wardenGlow, 38, 12, (g) => {
    g.fillStyle(PALETTE.cyan, 0.22);
    g.fillEllipse(19, 6, 38, 12);
    g.fillStyle(PALETTE.cyan, 0.45);
    g.fillEllipse(19, 6, 28, 6);
    g.fillStyle(PALETTE.white, 0.5);
    g.fillRect(6, 5, 26, 2);
  });

  // Boss foot frost mist puff (generated once)
  makeGraphicTexture(scene, TEX.frostMist, 14, 8, (g) => {
    g.fillStyle(PALETTE.iceBlueLight, 0.28);
    g.fillEllipse(7, 4, 14, 8);
    g.fillStyle(PALETTE.white, 0.22);
    g.fillEllipse(6, 4, 8, 5);
  });

  // Boss melee greatsword slash arc (generated once)
  makeGraphicTexture(scene, TEX.bossSlash, 56, 56, (g) => {
    g.lineStyle(6, PALETTE.cyan, 0.8);
    g.beginPath();
    g.arc(16, 28, 26, -Math.PI * 0.45, Math.PI * 0.45, false);
    g.strokePath();
    g.lineStyle(3, PALETTE.white, 0.98);
    g.beginPath();
    g.arc(18, 28, 26, -Math.PI * 0.42, Math.PI * 0.42, false);
    g.strokePath();
  });

  // Boss ranged snow-ice burst projectile (bright over dark cave, generated once)
  makeGraphicTexture(scene, TEX.bossSnowOrb, 14, 14, (g) => {
    g.fillStyle(PALETTE.cyan, 0.35);
    g.fillCircle(7, 7, 7);
    g.fillStyle(PALETTE.iceBlueLight, 1);
    g.fillCircle(7, 7, 5);
    g.fillStyle(PALETTE.white, 1);
    g.fillCircle(6, 6, 3);
  });

  // Boss ground crystal telegraph crack/marker (danger red ONLY, generated once)
  makeGraphicTexture(scene, TEX.bossGroundWarn, 28, 12, (g) => {
    g.fillStyle(PALETTE.dangerRed, 0.35);
    g.fillEllipse(14, 8, 26, 8);
    g.lineStyle(2, PALETTE.dangerRed, 0.95);
    g.beginPath();
    g.moveTo(3, 9);
    g.lineTo(10, 5);
    g.lineTo(15, 9);
    g.lineTo(22, 4);
    g.lineTo(26, 8);
    g.strokePath();
  });

  // Boss erupting ice crystal shard (generated once)
  makeGraphicTexture(scene, TEX.bossShard, 20, 44, (g) => {
    // Dark navy outline
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(10, 0),
        new Phaser.Geom.Point(19, 16),
        new Phaser.Geom.Point(17, 43),
        new Phaser.Geom.Point(3, 43),
        new Phaser.Geom.Point(1, 16),
      ],
      true,
    );
    // Ice-blue body
    g.fillStyle(PALETTE.iceBlueLight, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(10, 3),
        new Phaser.Geom.Point(17, 17),
        new Phaser.Geom.Point(15, 42),
        new Phaser.Geom.Point(5, 42),
        new Phaser.Geom.Point(3, 17),
      ],
      true,
    );
    // Bright white left facet & cyan edge
    g.fillStyle(PALETTE.white, 0.95);
    g.fillTriangle(10, 3, 3, 17, 10, 42);
    g.lineStyle(1, PALETTE.cyan, 0.85);
    g.beginPath();
    g.moveTo(3, 17);
    g.lineTo(10, 3);
    g.lineTo(17, 17);
    g.strokePath();
  });

  // Enemy projectile: throwing knife (pointing right +X)
  makeGraphicTexture(scene, TEX.projKnife, 16, 6, (g) => {
    g.fillStyle(PALETTE.navyDeep, 1);
    g.fillRect(0, 1, 14, 4);
    g.fillRect(14, 2, 2, 2);
    g.fillStyle(PALETTE.navyMid, 1);
    g.fillRect(1, 2, 4, 2);
    g.fillStyle(PALETTE.iceBlueLight, 1);
    g.fillRect(5, 3, 8, 1);
    g.fillStyle(PALETTE.white, 1);
    g.fillRect(5, 2, 9, 1);
    g.fillRect(14, 2, 1, 2);
  });

  // Enemy projectile: danger flare orb
  makeGraphicTexture(scene, TEX.projFlare, 12, 12, (g) => {
    g.fillStyle(PALETTE.dangerRed, 0.45);
    g.fillCircle(6, 6, 6);
    g.fillStyle(PALETTE.dangerRed, 1);
    g.fillCircle(6, 6, 4);
    g.fillStyle(PALETTE.white, 0.95);
    g.fillCircle(6, 6, 2);
  });

  // Enemy projectile: snowball
  makeGraphicTexture(scene, TEX.projSnowball, 10, 10, (g) => {
    g.fillStyle(PALETTE.navyDeep, 0.85);
    g.fillCircle(5, 5, 5);
    g.fillStyle(PALETTE.iceBlueLight, 1);
    g.fillCircle(5, 5, 4);
    g.fillStyle(PALETTE.white, 1);
    g.fillCircle(4, 4, 3);
  });
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.crumble, 32, 16, drawCrumble);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.prism, 24, 24, drawPrism);
  makeCanvas(scene, TEX.heart, 24, 24, drawHeart);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.phaseGate, 32, 32, drawPhaseGate);
  makeCanvas(scene, TEX.dashPad, 32, 24, drawDashPad);

  makeCanvas(scene, TEX.checkpoint, 64, 48, drawCheckpoint);
  addStripFrames(scene, TEX.checkpoint, 2, 32, 48);

  makeCanvas(scene, TEX.phaseSwitch, 64, 32, drawPhaseSwitch);
  addStripFrames(scene, TEX.phaseSwitch, 2, 32, 32);

  makeCanvas(scene, TEX.skeleton, 64, 32, drawSkeleton);
  addStripFrames(scene, TEX.skeleton, 2, 32, 32);

  makeCanvas(scene, TEX.flyer, 64, 32, drawFlyer);
  addStripFrames(scene, TEX.flyer, 2, 32, 32);

  makeCanvas(scene, TEX.bomber, 64, 32, drawBomber);
  addStripFrames(scene, TEX.bomber, 2, 32, 32);

  makeCanvas(scene, TEX.charger, 72, 32, drawCharger);
  addStripFrames(scene, TEX.charger, 2, 36, 32);

  makeCanvas(scene, TEX.warden, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE, drawWarden);
  addStripFrames(scene, TEX.warden, BOSS_FRAME_COUNT, BOSS_FRAME_SIZE, BOSS_FRAME_SIZE);

  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE, HERO_FRAME_SIZE);
  createCombatTextures(scene);
}

function addStripFrames(
  scene: Phaser.Scene,
  key: string,
  count: number,
  width: number,
  height: number,
): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * width, 0, width, height);
  }
}
