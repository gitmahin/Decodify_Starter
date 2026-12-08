import Phaser from 'phaser';
import { PIXEL_FONT } from '@/config/constants';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Heavy Frost Bomber enemy: patrols open ground, telegraphs with a red warning
 * flash before firing danger flares toward the player.
 */
export class Bomber extends Enemy {
  private dir = -1;
  private primingUntil = 0;
  private warningLabel?: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.bomber, 0);
    this.speed = 46;
    this.points = 250;

    scene.groups.enemies.add(this);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 7);
    this.play('bomber-walk');

    this.once('destroy', () => {
      this.warningLabel?.destroy();
    });
  }

  protected tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    const level = gameScene.level;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 5);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    if (this.primingUntil > 0) {
      this.setVelocityX(0);
      if (time >= this.primingUntil) {
        this.primingUntil = 0;
        this.clearTint();
        this.warningLabel?.destroy();
        this.warningLabel = undefined;
        // Fire high-danger flare toward player
        this.tryFireAtPlayer(time, 'flare', 360, 180, 2200, -10);
      }
    } else {
      this.setVelocityX(this.dir * this.speed);
      if (player && !player.dead && time >= this.nextShotAt) {
        const dx = player.x - this.x;
        const dy = Math.abs(player.y - this.y);
        if (Math.abs(dx) <= 320 && dy <= 140) {
          this.dir = dx >= 0 ? 1 : -1;
          this.primingUntil = time + 260;
          this.setTint(PALETTE.dangerRed);
          this.showWarning();
        }
      }
    }

    this.setFlipX(this.dir > 0);
    if (this.warningLabel) {
      this.warningLabel.setPosition(this.x, this.y - 24);
    }
  }

  private showWarning(): void {
    this.warningLabel?.destroy();
    this.warningLabel = this.scene.add
      .text(this.x, this.y - 24, '!', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.dangerRed,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 4,
      })
      .setOrigin(0.5);
  }
}
