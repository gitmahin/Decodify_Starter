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
  walker: 'walker',
  drone: 'drone',
  charger: 'charger',
  warden: 'warden',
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
  ctx.fillStyle = '#5c4130';
  ctx.fillRect(0, 0, 32, 32);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 8 + Math.floor(rand() * 22), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 18), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#38a169';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#68d391';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fillRect(0, 9, 32, 2);

  ctx.fillStyle = '#38a169';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#f6ad55';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(0, 12, 32, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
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

function drawWalker(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawDrone(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, rotorOffset: number) => {
    // Rotor bar
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 6 + rotorOffset, 5, 20 - rotorOffset * 2, 2);
    ctx.fillRect(ox + 15, 6, 2, 4);
    // Pod
    ctx.fillStyle = '#0ea5e9';
    rounded(ctx, ox + 6, 10, 20, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 9, 13, 14, 8, 3);
    ctx.fill();
    // Eye
    ctx.fillStyle = '#f43f5e';
    circle(ctx, ox + 16, 17, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 15, 16, 1);
    ctx.fill();
  };
  frame(0, 0);
  frame(32, 3);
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

function drawWarden(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 48);
  const frame = (ox: number, pulse: number) => {
    // Crown horns
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(ox + 10, 14);
    ctx.lineTo(ox + 6, 3);
    ctx.lineTo(ox + 18, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 38, 14);
    ctx.lineTo(ox + 42, 3);
    ctx.lineTo(ox + 30, 10);
    ctx.closePath();
    ctx.fill();

    // Boss shell
    ctx.fillStyle = '#4c1d95';
    rounded(ctx, ox + 6, 10, 36, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#7c3aed';
    rounded(ctx, ox + 9, 12, 30, 14, 6);
    ctx.fill();

    // Core visor
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 12, 18, 24, 12, 4);
    ctx.fill();
    ctx.fillStyle = pulse ? '#00f5d4' : '#ef476f';
    circle(ctx, ox + 24, 24, 4.5 + pulse);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 22.5, 22.5, 1.5);
    ctx.fill();

    // Feet
    ctx.fillStyle = '#2e1065';
    rounded(ctx, ox + 10, 40, 11, 7, 3);
    ctx.fill();
    rounded(ctx, ox + 27, 40, 11, 7, 3);
    ctx.fill();
  };
  frame(0, 0);
  frame(48, 1);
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

  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  addStripFrames(scene, TEX.walker, 2, 32, 32);

  makeCanvas(scene, TEX.drone, 64, 32, drawDrone);
  addStripFrames(scene, TEX.drone, 2, 32, 32);

  makeCanvas(scene, TEX.charger, 72, 32, drawCharger);
  addStripFrames(scene, TEX.charger, 2, 36, 32);

  makeCanvas(scene, TEX.warden, 96, 48, drawWarden);
  addStripFrames(scene, TEX.warden, 2, 48, 48);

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
