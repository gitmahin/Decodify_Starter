import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Heavy armored stalker: patrols calmly until spotting the player on the same
 * platform, telegraphs with an amber flash & `!`, then charges aggressively!
 */
export class Charger extends Enemy {
  private dir = -1;
  private mode: 'patrol' | 'windup' | 'charge' = 'patrol';
  private modeUntil = 0;
  private alertText?: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.charger, 0);
    this.speed = 55;
    this.points = 200;

    scene.groups.enemies.add(this);
    this.body.setSize(28, 24);
    this.body.setOffset(4, 7);
    this.play('charger-run');

    this.once('destroy', () => {
      this.alertText?.destroy();
    });
  }

  protected tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    const level = gameScene.level;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    // Ledge check keeps charger on its platform
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 5);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) {
        this.dir *= -1;
        if (this.mode === 'charge') this.endCharge();
      }
    }

    if (this.mode === 'patrol') {
      this.setVelocityX(this.dir * this.speed);
      if (player && !player.dead && this.body.blocked.down) {
        const dx = player.x - this.x;
        const dy = Math.abs(player.y - this.y);
        if (Math.abs(dx) < 230 && dy < 48) {
          this.dir = dx >= 0 ? 1 : -1;
          this.mode = 'windup';
          this.modeUntil = time + 340;
          this.setVelocityX(0);
          this.setTint(0xfde047);
          this.showAlert();
        } else if (Math.abs(dx) <= 340 && dy < 96) {
          this.tryFireAtPlayer(time, 'knife', 340, 96, 2100, -2);
        }
      }
    } else if (this.mode === 'windup') {
      this.setVelocityX(0);
      if (time >= this.modeUntil) {
        this.clearTint();
        this.alertText?.destroy();
        this.alertText = undefined;
        this.mode = 'charge';
        this.modeUntil = time + 680;
      }
    } else if (this.mode === 'charge') {
      this.setVelocityX(this.dir * 245);
      if (time >= this.modeUntil) {
        this.endCharge();
      }
    }

    this.setFlipX(this.dir > 0);
    if (this.alertText) {
      this.alertText.setPosition(this.x, this.y - 24);
    }
  }

  private endCharge(): void {
    this.mode = 'patrol';
    this.clearTint();
    this.alertText?.destroy();
    this.alertText = undefined;
  }

  private showAlert(): void {
    this.alertText?.destroy();
    this.alertText = this.scene.add
      .text(this.x, this.y - 24, '!', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0d1117',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
  }
}
