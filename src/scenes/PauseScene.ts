import Phaser from 'phaser';
import { PIXEL_FONT } from '@/config/constants';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import { audio } from '@/core/audio';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';

/**
 * Pause overlay with controls reference (E attack, R parry, Shift dash)
 * plus Resume / Restart / Quit buttons.
 */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private audioText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, PALETTE.navyDeep, 0.84)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 2);

    const panel = this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 500, 420, PALETTE.navyDark, 0.96)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);
    panel.setStrokeStyle(2, PALETTE.iceBlue, 1);

    this.add
      .text(GAME.WIDTH / 2, 102, 'PAUSED', {
        fontFamily: PIXEL_FONT,
        fontSize: '32px',
        color: PALETTE_CSS.white,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    // Controls reference
    this.add
      .text(GAME.WIDTH / 2, 152, 'CONTROLS', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.cyan,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const controls = [
      'E        ATTACK',
      'R        PARRY',
      'SHIFT    DASH',
      'A / D    MOVE',
      'SPACE    JUMP',
    ];
    this.add
      .text(GAME.WIDTH / 2, 174, controls.join('\n'), {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.iceBlueLight,
        align: 'left',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 286, 'RESUME', {
      width: 280,
      height: 44,
      fontSize: '16px',
      primary: true,
      onClick: () => this.resume(),
    }).setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 342, 'RESTART', {
      width: 280,
      height: 44,
      fontSize: '16px',
      onClick: () => this.restart(),
    }).setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 398, 'QUIT', {
      width: 280,
      height: 44,
      fontSize: '16px',
      onClick: () => this.quit(),
    }).setDepth(DEPTH.overlay);

    this.audioText = this.add
      .text(GAME.WIDTH / 2, 444, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.cyan,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        audio.toggleMute();
        this.refreshAudioLabel();
      });
    this.refreshAudioLabel();

    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 24, 'ESC RESUME  ·  R RESTART  ·  U LEVEL SELECT  ·  M MUTE  ·  Q QUIT', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.iceBlueLight,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-U', () => this.toLevelSelect());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
    this.input.keyboard?.on('keydown-M', () => {
      audio.toggleMute();
      this.refreshAudioLabel();
    });
  }

  private refreshAudioLabel(): void {
    this.audioText.setText(audio.muted ? 'AUDIO: MUTED (M)' : 'AUDIO: ON (M)');
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const firstId = '1-1';
    save.lockToFirstLevel();
    gameState.startRun(firstId);
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: firstId });
  }

  private toLevelSelect(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.TITLE);
  }
}
