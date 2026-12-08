import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Parallel HUD scene driven by the global event bus.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private prismsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private dashText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x090f1b, 0.65)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(26, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(44, 27, '', { fontFamily: GAME.FONT, fontSize: '16px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.prismsText = this.add
      .text(92, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#00f5d4' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(152, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.comboText = this.add
      .text(262, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.timerText = this.add
      .text(GAME.WIDTH / 2, 37, '00.0s', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(DEPTH.hud);

    this.dashText = this.add
      .text(GAME.WIDTH - 255, 27, '⚡ DASH', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#00f5d4',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 190, 27, 'HINT (H)', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffd166',
        backgroundColor: '#1e293b',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const gameScene = this.scene.get(SCENES.GAME) as GameScene | undefined;
        void gameScene?.triggerAiHint();
      });

    this.muteText = this.add
      .text(GAME.WIDTH - 134, 27, audio.muted ? 'MUTE' : 'SFX', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: audio.muted ? '#ff8ba5' : '#7ef2d0',
        backgroundColor: '#1e293b',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        audio.toggleMute();
        this.refreshMuteLabel();
      });

    this.livesText = this.add
      .text(GAME.WIDTH - 52, 27, '', { fontFamily: GAME.FONT, fontSize: '19px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 22, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 74, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220dd',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.refreshMuteLabel();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('prisms:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('dash:changed', ({ ready }) => {
        this.dashText.setColor(ready ? '#00f5d4' : '#475569');
      }),
      bus.on('toast', ({ text }) => {
        this.refreshMuteLabel();
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(350, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    const secs = (gameState.levelElapsedMs / 1000).toFixed(1);
    this.timerText.setText(`${secs.padStart(5, '0')}s`);
  }

  private refreshMuteLabel(): void {
    this.muteText
      .setText(audio.muted ? 'MUTE' : 'SFX')
      .setColor(audio.muted ? '#ff8ba5' : '#7ef2d0');
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.prismsText.setText(`◈${gameState.levelPrisms}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    this.comboText.setText(gameState.combo > 1 ? `x${gameState.combo}` : '');

    if (gameState.settings.assistMode) {
      this.livesText.setText('∞ ASSIST').setFontSize(13).setColor('#7ef2d0');
    } else {
      const filled = '♥'.repeat(gameState.lives);
      const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
      this.livesText.setText(filled + empty).setFontSize(19).setColor('#ff8ba5');
    }
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          if (!this.toast.active) return;
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
