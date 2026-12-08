import { BOSS_DEFAULT_NAME } from '@/config/constants';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { shakeCamera } from '@/core/juice';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { BossAttacks } from '@/entities/enemies/BossAttacks';
import { BossVisuals } from '@/entities/enemies/BossVisuals';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Winter Knight (Level 3 Ice Cave Boss):
 * Uses the procedurally generated Hooded Knight sheet (baked-in sword),
 * BossVisuals (blade glow, foot mist, tween-faked states, ice shatter death),
 * and unlocks `"boss"` PhaseGates on defeat.
 */
export class Warden extends Enemy {
  readonly bossName = BOSS_DEFAULT_NAME;
  visuals: BossVisuals;
  private attacks: BossAttacks;

  private dir = -1;
  private engaged = false;

  constructor(scene: GameScene, x: number, y: number, hp = 12) {
    super(scene, x, y - 10, TEX.warden, 0);
    this.hp = hp;
    this.maxHp = hp;
    this.speed = 68;
    this.points = 1500;

    scene.groups.enemies.add(this);
    this.body.setSize(30, 50);
    this.body.setOffset(17, 10);

    this.visuals = new BossVisuals(scene, this);
    this.visuals.playIdle();
    this.attacks = new BossAttacks(scene, this);

    scene.registry.set('bossHp', this.hp);
    scene.registry.set('bossMaxHp', this.maxHp);

    this.once('destroy', () => {
      this.attacks.destroy();
      this.visuals.destroy();
    });
  }

  protected tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    const level = gameScene.level;

    // Trigger boss fight intro, life bar, and boss theme when player enters arena
    if (!this.engaged && player && !player.dead && Math.abs(player.x - this.x) < 420) {
      this.engaged = true;
      gameState.startBoss(this.bossName, this.maxHp);
      audio.startMusic('driving');
    }

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 8);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    if (this.engaged && this.attacks.update(time)) {
      this.visuals.update(time, this.body.velocity.x);
      return;
    }

    if (player && !player.dead && this.engaged) {
      const dx = player.x - this.x;
      if (Math.abs(dx) > 48) {
        this.dir = dx >= 0 ? 1 : -1;
        this.setVelocityX(this.dir * this.speed);
        this.visuals.playWalk();
      } else {
        this.setVelocityX(0);
        this.visuals.playIdle();
      }
    } else {
      this.setVelocityX(0);
      this.visuals.playIdle();
    }

    // Sprite is drawn facing right (+1); flipX = true faces left (-1)
    this.setFlipX(this.dir < 0);
    this.visuals.update(time, this.body.velocity.x);
  }

  onParried(time: number): void {
    this.attacks.onParried(time);
  }

  protected override onDamaged(_time: number): void {
    this.visuals.playHitFlash();
    audio.play('bossHit');
    shakeCamera(this.scene, 140, 0.008);
    this.scene.registry.set('bossHp', this.hp);
    bus.emit('boss:hit', { hp: this.hp, maxHp: this.maxHp, name: this.bossName });
  }

  override kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);

    audio.play('bossHit');
    shakeCamera(this.scene, 260, 0.014);
    this.scene.registry.set('bossHp', 0);
    bus.emit('boss:defeated', { name: this.bossName });

    this.attacks.destroy();
    this.visuals.playDeathShatter();
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 500,
      delay: 300,
      onComplete: () => this.destroy(),
    });
  }
}
