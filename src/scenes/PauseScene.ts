import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { Button } from '@/ui/Button';

/** Pause overlay with audio & accessibility toggles. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private statusText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 92, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 166, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 222, 'Restart level', { onClick: () => this.restart() });

    new Button(this, GAME.WIDTH / 2 - 130, 286, 'Toggle Audio (M)', {
      width: 240,
      height: 42,
      onClick: () => {
        audio.toggleMute();
        this.refreshStatus();
        bus.emit('toast', { text: audio.muted ? 'Audio muted' : 'Audio enabled' });
      },
    });

    new Button(this, GAME.WIDTH / 2 + 130, 286, 'Toggle Screen Shake', {
      width: 240,
      height: 42,
      onClick: () => {
        gameState.toggleReduceShake();
        this.refreshStatus();
      },
    });

    new Button(this, GAME.WIDTH / 2, 344, 'Toggle Assist Mode (∞ Jump/Lives)', {
      width: 340,
      height: 42,
      onClick: () => {
        gameState.toggleAssistMode();
        bus.emit('lives:changed', { lives: gameState.lives });
        this.refreshStatus();
      },
    });

    new Button(this, GAME.WIDTH / 2, 404, 'Quit to level select', { onClick: () => this.quit() });

    this.statusText = this.add
      .text(GAME.WIDTH / 2, 452, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);
    this.refreshStatus();

    this.add
      .text(GAME.WIDTH / 2, 488, 'ESC / P  resume      R  restart      Q  quit      M  mute', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
    this.input.keyboard?.on('keydown-M', () => {
      audio.toggleMute();
      this.refreshStatus();
    });
  }

  private refreshStatus(): void {
    const audioLabel = audio.muted ? 'MUTED' : 'ON';
    const shakeLabel = gameState.settings.reduceShake ? 'REDUCED' : 'FULL';
    const assistLabel = gameState.settings.assistMode ? 'ON' : 'OFF';
    this.statusText.setText(
      `Audio: ${audioLabel}   ·   Screen Shake: ${shakeLabel}   ·   Assist Mode: ${assistLabel}`,
    );
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    gameState.clearCheckpoint();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
