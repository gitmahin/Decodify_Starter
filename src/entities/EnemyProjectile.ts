import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { PALETTE } from '@/config/palette';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export type ProjectileKind = 'knife' | 'flare' | 'snowball';

interface ProjectileSpec {
  texture: string;
  speed: number;
  gravityY: number;
  bodySize: number;
  lifespanMs: number;
  spinSpeed: number;
}

const SPECS: Record<ProjectileKind, ProjectileSpec> = {
  knife: {
    texture: TEX.projKnife,
    speed: 265,
    gravityY: 0,
    bodySize: 10,
    lifespanMs: 2400,
    spinSpeed: 0,
  },
  flare: {
    texture: TEX.projFlare,
    speed: 205,
    gravityY: 0,
    bodySize: 10,
    lifespanMs: 2800,
    spinSpeed: 240,
  },
  snowball: {
    texture: TEX.projSnowball,
    speed: 195,
    gravityY: 340,
    bodySize: 8,
    lifespanMs: 2600,
    spinSpeed: 180,
  },
};

/**
 * Enemy ranged projectile: knife, flare, or snowball.
 * Can be parried (R) to reflect back at enemies, or destroyed on solid impact.
 */
export class EnemyProjectile extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly kind: ProjectileKind;
  reflected = false;
  private expiresAt: number;
  private spinSpeed: number;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    kind: ProjectileKind,
    targetX: number,
    targetY: number,
  ) {
    const spec = SPECS[kind];
    super(scene, x, y, spec.texture);

    this.kind = kind;
    this.spinSpeed = spec.spinSpeed;
    this.expiresAt = scene.time.now + spec.lifespanMs;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.projectiles.add(this);

    this.setDepth(DEPTH.effects - 1);

    // Configure body AFTER adding to group (group.add resets body defaults)
    this.body.setSize(spec.bodySize, spec.bodySize);
    this.body.setCollideWorldBounds(false);

    const dx = targetX - x;
    const dy = targetY - y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    if (kind === 'snowball') {
      const dir = dx >= 0 ? 1 : -1;
      const vx = dir * spec.speed;
      const vy = -145 + Phaser.Math.Clamp(dy * 0.4, -70, 40);
      this.body.setAllowGravity(true);
      this.body.setGravityY(spec.gravityY - scene.physics.world.gravity.y);
      this.body.setVelocity(vx, vy);
    } else if (kind === 'knife') {
      const dir = dx >= 0 ? 1 : -1;
      this.body.setAllowGravity(false);
      this.body.setVelocity(dir * spec.speed, Phaser.Math.Clamp((dy / dist) * 45, -35, 35));
      this.setRotation(Math.atan2(this.body.velocity.y, this.body.velocity.x));
    } else {
      // Flare aims directly toward player
      this.body.setAllowGravity(false);
      this.body.setVelocity((dx / dist) * spec.speed, (dy / dist) * spec.speed);
    }
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.active) return;

    if (time >= this.expiresAt) {
      this.shatter();
      return;
    }

    if (this.spinSpeed !== 0) {
      this.angle += (this.spinSpeed * delta) / 1000;
    } else if (this.body) {
      this.setRotation(Math.atan2(this.body.velocity.y, this.body.velocity.x));
    }
  }

  /** Called when parried with R: reverses velocity and empowers it in cyan. */
  reflect(): void {
    if (this.reflected || !this.active) return;
    this.reflected = true;
    this.expiresAt = this.scene.time.now + 1800;
    this.setTint(PALETTE.cyan);
    this.body.setAllowGravity(false);
    this.body.setVelocity(-this.body.velocity.x * 1.4, -this.body.velocity.y * 1.4);
    this.setRotation(Math.atan2(this.body.velocity.y, this.body.velocity.x));
  }

  /** Clean particle impact & destroy. */
  shatter(): void {
    if (!this.active) return;
    const tint =
      this.reflected
        ? PALETTE.cyan
        : this.kind === 'flare'
          ? PALETTE.dangerRed
          : this.kind === 'snowball'
            ? PALETTE.white
            : PALETTE.iceBlueLight;

    const emitter = this.scene.add.particles(this.x, this.y, TEX.particle, {
      speed: { min: 40, max: 140 },
      angle: { min: 0, max: 360 },
      lifespan: 220,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(6);
    this.scene.time.delayedCall(300, () => emitter.destroy());

    this.destroy();
  }
}
