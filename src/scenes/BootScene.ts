import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { PLAYER_SPEC } from '@/content/player';
import { registerAnimations } from '@/core/animations';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { createGameTextures } from '@/core/textures';
import { save } from '@/systems/SaveManager';

/**
 * Boot: build the generated art and restore tuning, then move on.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: registers animations after custom textures are ready.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // External spritesheets or audio can also be queued here.
  }

  create(): void {
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    const theme = resolveTheme('cyber');
    createBackground(this, theme, GAME.WIDTH);

    const centerX = GAME.WIDTH / 2;

    this.add
      .text(centerX, 138, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0d1117',
        strokeThickness: 12,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#00f5d466', 16);

    this.add
      .text(centerX, 202, 'SIGNAL & CIPHER EDITION', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#00f5d4',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    const hero = this.add.sprite(centerX, 286, PLAYER_SPEC.texture, 0).setScale(3.2);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 268,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const prompt = this.add
      .text(centerX, 376, 'Press ENTER or tap to play', {
        fontFamily: GAME.FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setShadow(0, 3, '#00000088', 6);

    this.tweens.add({
      targets: prompt,
      alpha: 0.6,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(
        centerX,
        428,
        'A/D or ← → move   ·   SPACE jump / double-jump   ·   SHIFT/X air-dash',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dbe7ff',
        },
      )
      .setOrigin(0.5);

    this.add
      .text(
        centerX,
        452,
        'S/↓ drop-through   ·   M mute   ·   H AI hint   ·   ~ tuning   ·   ESC pause',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#9fb4cc',
        },
      )
      .setOrigin(0.5);

    this.footer = this.add
      .text(
        centerX,
        GAME.HEIGHT - 24,
        '2 Worlds · 6 Levels · Boss Battle · AI Forge   |   R resets saved progress',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#c9d6e8',
        },
      )
      .setOrigin(0.5);

    this.input.keyboard?.on('keydown-ENTER', () => this.play());
    this.input.keyboard?.on('keydown-SPACE', () => this.play());
    this.input.once('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
  }

  private play(): void {
    audio.unlock();
    audio.play('uiSelect');
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        if (!this.scene.isActive()) return;
        this.resetArmed = false;
        this.footer
          .setText('2 Worlds · 6 Levels · Boss Battle · AI Forge   |   R resets saved progress')
          .setColor('#c9d6e8');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#b7f0c8');
  }
}
