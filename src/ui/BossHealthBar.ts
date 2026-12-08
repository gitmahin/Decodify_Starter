import Phaser from 'phaser';
import { BOSS_DEFAULT_NAME, PIXEL_FONT } from '@/config/constants';
import { DEPTH, GAME } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';

const BAR_WIDTH = 340;
const BAR_HEIGHT = 12;

/**
 * Fixed HUD life bar for Winter Knight:
 * - Dark navy frame, ice-blue main fill, delayed white lag-bar
 * - Small shake on hit, turns danger-red during big attack telegraph warning
 * - Empties smoothly when boss is defeated
 */
export class BossHealthBar {
  private container: Phaser.GameObjects.Container;
  private frame: Phaser.GameObjects.Rectangle;
  private lagFill: Phaser.GameObjects.Rectangle;
  private mainFill: Phaser.GameObjects.Rectangle;
  private nameLabel: Phaser.GameObjects.Text;

  private baseX = GAME.WIDTH / 2;
  private baseY = GAME.HEIGHT - 28;
  private currentRatio = 1;
  private lagRatio = 1;
  private lagTween?: Phaser.Tweens.Tween;

  constructor(private scene: Phaser.Scene) {
    this.container = scene.add
      .container(this.baseX, this.baseY)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    const bg = scene.add
      .rectangle(0, 0, BAR_WIDTH + 24, 38, PALETTE.navyDeep, 0.88)
      .setOrigin(0.5);
    bg.setStrokeStyle(2, PALETTE.iceBlueDark, 0.9);

    this.nameLabel = scene.add
      .text(0, -11, BOSS_DEFAULT_NAME.toUpperCase(), {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.white,
      })
      .setOrigin(0.5);

    this.frame = scene.add
      .rectangle(0, 6, BAR_WIDTH + 4, BAR_HEIGHT + 4, PALETTE.navyMid, 1)
      .setOrigin(0.5);
    this.frame.setStrokeStyle(2, PALETTE.iceBlue, 1);

    const leftX = -BAR_WIDTH / 2;
    this.lagFill = scene.add
      .rectangle(leftX, 6, BAR_WIDTH, BAR_HEIGHT, PALETTE.white, 0.9)
      .setOrigin(0, 0.5);

    this.mainFill = scene.add
      .rectangle(leftX, 6, BAR_WIDTH, BAR_HEIGHT, PALETTE.iceBlue, 1)
      .setOrigin(0, 0.5);

    this.container.add([bg, this.nameLabel, this.frame, this.lagFill, this.mainFill]);
    this.container.setVisible(false);
  }

  show(name: string, hp: number, maxHp: number): void {
    this.nameLabel.setText(name.toUpperCase());
    this.currentRatio = Phaser.Math.Clamp(hp / Math.max(1, maxHp), 0, 1);
    this.lagRatio = this.currentRatio;
    this.applyWidths();
    this.container.setVisible(true);
  }

  setHealth(hp: number, maxHp: number): void {
    const next = Phaser.Math.Clamp(hp / Math.max(1, maxHp), 0, 1);
    const tookDamage = next < this.currentRatio;
    this.currentRatio = next;
    this.mainFill.width = BAR_WIDTH * this.currentRatio;

    if (tookDamage) {
      this.shake();
      this.lagTween?.stop();
      this.lagTween = this.scene.tweens.addCounter({
        from: this.lagRatio,
        to: this.currentRatio,
        delay: 140,
        duration: 380,
        ease: 'Cubic.easeOut',
        onUpdate: (tween) => {
          this.lagRatio = tween.getValue() ?? this.currentRatio;
          this.lagFill.width = BAR_WIDTH * this.lagRatio;
        },
      });
    } else {
      this.lagRatio = next;
      this.lagFill.width = BAR_WIDTH * this.lagRatio;
    }
  }

  setTelegraphWarning(active: boolean): void {
    this.mainFill.setFillStyle(active ? PALETTE.dangerRed : PALETTE.iceBlue, 1);
    this.frame.setStrokeStyle(2, active ? PALETTE.dangerRed : PALETTE.iceBlue, 1);
  }

  hide(delayMs = 0): void {
    if (delayMs <= 0) {
      this.container.setVisible(false);
      return;
    }
    this.scene.time.delayedCall(delayMs, () => {
      if (this.container.active) this.container.setVisible(false);
    });
  }

  destroy(): void {
    this.lagTween?.stop();
    this.container.destroy();
  }

  private applyWidths(): void {
    this.mainFill.width = BAR_WIDTH * this.currentRatio;
    this.lagFill.width = BAR_WIDTH * this.lagRatio;
  }

  private shake(): void {
    this.scene.tweens.killTweensOf(this.container);
    this.container.setPosition(this.baseX, this.baseY);
    this.scene.tweens.add({
      targets: this.container,
      x: this.baseX + 4,
      y: this.baseY + 2,
      duration: 45,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        if (this.container.active) this.container.setPosition(this.baseX, this.baseY);
      },
    });
  }
}
