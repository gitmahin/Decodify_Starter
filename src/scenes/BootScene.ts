import Phaser from 'phaser';
import { PIXEL_FONT } from '@/config/constants';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import { loadTuningOverrides } from '@/config/physics';
import { PLAYER_SPEC } from '@/content/player';
import { registerAnimations } from '@/core/animations';
import { audio } from '@/core/audio';
import { BackgroundManager } from '@/core/BackgroundManager';
import { createGameTextures } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { ensureHudTextures } from '@/ui/HudTextures';

async function loadPixelFont(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    const timeout = new Promise<void>((resolve) => setTimeout(resolve, 1500));
    await Promise.race([document.fonts.load('16px "Press Start 2P"').then(() => undefined), timeout]);
  } catch {
    // Fallback gracefully if font network fetch fails offline
  }
}

/**
 * Boot: build generated textures and restore tuning, then move to Preload.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    ensureHudTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: registers animations and ensures Press Start 2P font is loaded before Title.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // External spritesheets or audio can also be queued here.
  }

  async create(): Promise<void> {
    registerAnimations(this, PLAYER_SPEC);
    await loadPixelFont();
    if (!this.scene.isActive()) return;
    this.scene.start(SCENES.TITLE);
  }
}

// Identity: DECODIFY
export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;
  private bg?: BackgroundManager;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    this.resetArmed = false;
    this.bg = new BackgroundManager(this);
    this.bg.create(1);

    const centerX = GAME.WIDTH / 2;

    // Exact title: "Decodify"
    this.add
      .text(centerX, 104, 'Decodify', {
        fontFamily: PIXEL_FONT,
        fontSize: '48px',
        color: PALETTE_CSS.white,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setShadow(0, 4, PALETTE_CSS.cyan, 8);

    // Small tagline below
    this.add
      .text(centerX, 158, 'FROST & STEEL · HOLLOW WINTER', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.cyan,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    // Rime idle animation in background
    const rime = this.add
      .sprite(centerX, 246, PLAYER_SPEC.texture, 0)
      .setScale(4)
      .setDepth(DEPTH.player);
    rime.play('player-idle');
    this.tweens.add({
      targets: rime,
      y: 238,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Pixel-style blue menu buttons with hover/press states
    const playBtn = new Button(this, centerX, 344, 'PLAY', {
      width: 288,
      height: 48,
      fontSize: '16px',
      primary: true,
      onClick: () => this.openLevelSelect(),
    });
    playBtn.setDepth(DEPTH.overlay);

    const selectBtn = new Button(this, centerX, 404, 'LEVEL SELECT', {
      width: 288,
      height: 48,
      fontSize: '16px',
      onClick: () => this.openLevelSelect(),
    });
    selectBtn.setDepth(DEPTH.overlay);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 28, 'ENTER PLAY   ·   U LEVEL SELECT   ·   R RESET SAVE', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.iceBlueLight,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => this.openLevelSelect());
    this.input.keyboard?.on('keydown-SPACE', () => this.openLevelSelect());
    this.input.keyboard?.on('keydown-U', () => this.openLevelSelect());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());

    this.events.once('shutdown', () => {
      this.bg?.destroy();
      this.bg = undefined;
    });
  }

  private openLevelSelect(): void {
    audio.unlock();
    audio.play('uiSelect');
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('PRESS R AGAIN TO ERASE SAVE').setColor(PALETTE_CSS.dangerRed);
      this.time.delayedCall(2500, () => {
        if (!this.scene.isActive()) return;
        this.resetArmed = false;
        this.footer
          .setText('ENTER PLAY   ·   U LEVEL SELECT   ·   R RESET SAVE')
          .setColor(PALETTE_CSS.iceBlueLight);
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('SAVE DATA CLEARED').setColor(PALETTE_CSS.cyan);
  }
}
