import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { audio } from '@/core/audio';
import { squashStretch } from '@/core/juice';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
  death: 'player-death',
} as const;

/**
 * The reference character controller with coyote time, jump buffering,
 * variable-height jump, landing squash-and-stretch, one-way drop-through,
 * and clean subclass hooks (`tryAirJump`, `onLanded`, `onRefillAirAbilities`).
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;

  protected coyote = 0;
  protected buffer = 0;
  protected jumpCutDone = true;
  protected invulnUntil = 0;
  protected facing = 1;
  protected wasOnGround = false;
  protected prevVelY = 0;
  protected dropThroughUntil = 0;
  protected horizontalLockUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  /** True when the player intends to drop through a one-way platform. */
  isDroppingThrough(time: number): boolean {
    return input.down || time < this.dropThroughUntil;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;

    if (onGround && !this.wasOnGround) {
      this.onLanded(this.prevVelY);
    }

    if (onGround && input.down) {
      this.dropThroughUntil = time + 190;
    }

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(TUNING.maxRun * 2.5, TUNING.maxFall);

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- horizontal movement -------------------------------------------
    if (time >= this.horizontalLockUntil) {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const target = dir * TUNING.maxRun;
      const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
      this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

      if (dir !== 0) {
        this.facing = dir;
        this.setFlipX(dir < 0);
      }
    }

    // --- jump ------------------------------------------------------------
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
        audio.play('jump');
        squashStretch(this.scene, this, 0.8, 1.24, 140);
      } else if (this.tryAirJump(time)) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop. Only cut once per jump.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);

    this.wasOnGround = onGround;
    this.prevVelY = this.body.velocity.y;
  }

  protected onLanded(impactVy: number): void {
    this.onRefillAirAbilities();
    if (impactVy > 220) {
      audio.play('land');
      squashStretch(this.scene, this, 1.24, 0.78, 130);
    }
  }

  /** Subclasses can override to refill air-jump/dash on ground, stomp, or spring. */
  refillAirAbilities(): void {
    this.onRefillAirAbilities();
  }

  protected onRefillAirAbilities(): void {
    // base player has no extra air abilities
  }

  /** A stomp bounce. Refills air abilities so chaining feels great. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
    this.onRefillAirAbilities();
    squashStretch(this.scene, this, 0.82, 1.22, 130);
  }

  /** Extension hook for wall jumps / air jumps. */
  protected tryAirJump(_time: number): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
    this.onRefillAirAbilities();
    audio.play('spring');
    squashStretch(this.scene, this, 0.75, 1.32, 160);
  }

  /** Take a hit. Returns false when still invulnerable (nothing happened). */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);
    audio.play('hurt');

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => this.clearTint());
    return true;
  }

  /** Repositions the player at a safe spot after a spike/pit hit with brief invulnerability. */
  recoverAt(x: number, y: number, time: number): void {
    this.body.reset(x, y);
    this.body.setVelocity(0, 0);
    this.invulnUntil = time + TUNING.invulnMs;
    this.refillAirAbilities();
    this.play(PLAYER_ANIM.hurt, true);
    audio.play('hurt');
    this.setTint(0xffffff);
    this.scene.time.delayedCall(140, () => {
      if (this.active) this.clearTint();
    });
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    audio.play('hurt');
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.death, true);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 500,
      delay: 260,
    });
  }
}
