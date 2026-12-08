import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { shakeCamera } from '@/core/juice';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { EnemyProjectile } from '@/entities/EnemyProjectile';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The Decoded Core Boss: 3-HP Warden mech that patrols, leaps toward the
 * player, enrages at low HP, and unlocks `"boss"` PhaseGates when defeated.
 */
export class Warden extends Enemy {
  readonly bossName = 'Signal Warden';
  private dir = -1;
  private nextJumpAt = 0;
  private shotAlternator = 0;
  private hpBarBg: Phaser.GameObjects.Rectangle;
  private hpBarFill: Phaser.GameObjects.Rectangle;
  private nameLabel: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, hp = 3) {
    super(scene, x, y - 8, TEX.warden, 0);
    this.hp = hp;
    this.maxHp = hp;
    this.speed = 85;
    this.points = 1000;

    scene.groups.enemies.add(this);
    this.body.setSize(38, 40);
    this.body.setOffset(5, 8);
    this.play('warden-pulse');

    this.hpBarBg = scene.add
      .rectangle(x, y - 40, 52, 7, 0x0f172a, 0.9)
      .setStrokeStyle(1, 0xffffff, 0.4)
      .setDepth(DEPTH.effects);
    this.hpBarFill = scene.add
      .rectangle(x - 24, y - 40, 48, 4, 0xef476f, 1)
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.effects + 1);
    this.nameLabel = scene.add
      .text(x, y - 50, 'WARDEN', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#ffd166',
        stroke: '#0d1117',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 1);

    this.once('destroy', () => {
      this.hpBarBg.destroy();
      this.hpBarFill.destroy();
      this.nameLabel.destroy();
    });
  }

  protected tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    const level = gameScene.level;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 6);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    const enraged = this.hp === 1 ? 1.45 : this.hp === 2 ? 1.2 : 1;
    this.setVelocityX(this.dir * this.speed * enraged);

    if (this.body.blocked.down && time >= this.nextJumpAt) {
      this.nextJumpAt = time + (this.hp === 1 ? 1300 : 1900);
      if (player && !player.dead && Math.abs(player.x - this.x) < 380) {
        this.dir = player.x >= this.x ? 1 : -1;
        this.setVelocityY(-440);
      }
    }

    this.setFlipX(this.dir > 0);
    this.hpBarBg.setPosition(this.x, this.y - 34);
    this.hpBarFill.setPosition(this.x - 24, this.y - 34);
    this.hpBarFill.width = Math.max(0, (48 * this.hp) / this.maxHp);
    this.nameLabel.setPosition(this.x, this.y - 45);

    // Boss ranged attack: alternates fast knife & aimed flare (plus extra flare when enraged)
    if (player && !player.dead) {
      const kind = this.shotAlternator % 2 === 0 ? 'knife' : 'flare';
      const cooldown = this.hp === 1 ? 1450 : 1900;
      if (this.tryFireAtPlayer(time, kind, 420, 240, cooldown, -4)) {
        this.shotAlternator += 1;
        if (this.hp === 1 && gameScene.groups?.projectiles) {
          new EnemyProjectile(
            gameScene,
            this.x + (player.x >= this.x ? 12 : -12),
            this.y - 14,
            'flare',
            player.x,
            player.y - 44,
          );
        }
      }
    }
  }

  protected override onDamaged(_time: number): void {
    super.onDamaged(_time);
    audio.play('bossHit');
    shakeCamera(this.scene, 140, 0.008);
    this.setVelocityY(-240);
    bus.emit('boss:hit', { hp: this.hp, maxHp: this.maxHp, name: this.bossName });
  }

  override kill(): void {
    if (!this.alive) return;
    audio.play('bossHit');
    shakeCamera(this.scene, 260, 0.014);
    bus.emit('boss:defeated', { name: this.bossName });
    super.kill();
  }
}
