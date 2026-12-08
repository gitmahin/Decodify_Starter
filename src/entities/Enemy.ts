import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { EnemyProjectile, type ProjectileKind } from '@/entities/EnemyProjectile';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Base class for anything the player can stomp.
 *
 * Subclasses implement `tick(time, delta)` and get physics, multi-hit or
 * single-hit stomp handling, and a squashed "defeated" animation for free.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  /** How fast the enemy patrols, px/s. */
  speed = 60;
  hp = 1;
  maxHp = 1;
  protected hitInvulnUntil = 0;
  protected nextShotAt = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.alive) this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /**
   * Called when the player stomps this enemy.
   * Returns `true` if the stomp was accepted (not invulnerable).
   */
  stompHit(time: number): { accepted: boolean; defeated: boolean } {
    if (!this.alive || time < this.hitInvulnUntil) {
      return { accepted: false, defeated: false };
    }
    this.hp -= 1;
    if (this.hp <= 0) {
      this.kill();
      return { accepted: true, defeated: true };
    }
    this.hitInvulnUntil = time + 450;
    this.onDamaged(time);
    return { accepted: true, defeated: false };
  }

  protected onDamaged(_time: number): void {
    this.setTint(0xffffff);
    this.scene.time.delayedCall(140, () => {
      if (this.active) this.clearTint();
    });
  }

  /**
   * Shared ranged-attack helper for enemies: spawns a projectile if cooldown
   * has elapsed and the player is alive and within range.
   */
  protected tryFireAtPlayer(
    time: number,
    kind: ProjectileKind,
    rangeX: number,
    rangeY: number,
    cooldownMs: number,
    offsetY = 0,
  ): boolean {
    if (!this.alive || time < this.nextShotAt) return false;
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player || player.dead || !gameScene.groups?.projectiles) return false;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    if (Math.abs(dx) > rangeX || Math.abs(dy) > rangeY) return false;

    this.nextShotAt = time + cooldownMs;
    const spawnX = this.x + (dx >= 0 ? 12 : -12);
    new EnemyProjectile(gameScene, spawnX, this.y + offsetY, kind, player.x, player.y);
    return true;
  }

  /** Stomped: flatten, fade, then remove. */
  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.15,
      alpha: 0,
      y: this.y + 10,
      duration: 160,
      onComplete: () => this.destroy(),
    });
  }
}
