import { TUNING } from '@/config/physics';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { shakeCamera, spawnAfterimage, squashStretch } from '@/core/juice';
import { Player, PLAYER_ANIM } from '@/entities/Player';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import type { GameScene } from '@/scenes/GameScene';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * Cipher: Decodify's signature agile hero.
 * - Double Jump (unlimited in Assist Mode)
 * - Air / Ground Dash (Shift / X / E) with afterimage trail
 * - Wall Slide & Wall Jump when clinging to vertical walls
 */
export class CipherPlayer extends Player {
  private airJumps = 1;
  private canDash = true;
  private dashUntil = 0;
  private dashDir = 1;
  private nextGhostAt = 0;
  private wallSliding = false;
  private wallNormal = 0;

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const onGround = this.body.blocked.down;

    // Trigger dash if requested and ready
    if (input.consumeDash() && (this.canDash || gameState.settings.assistMode) && time >= this.dashUntil) {
      this.startDash(time);
    }

    // Active dash overrides normal physics briefly
    if (time < this.dashUntil) {
      this.body.setAllowGravity(false);
      this.body.setMaxVelocity(TUNING.dashSpeed * 1.2, TUNING.maxFall);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      this.play(PLAYER_ANIM.jump, true);
      if (time >= this.nextGhostAt) {
        this.nextGhostAt = time + 36;
        spawnAfterimage(this.scene, this, 0x00f5d4);
      }
      this.wasOnGround = onGround;
      this.prevVelY = 0;
      return;
    }

    if (!this.body.allowGravity) {
      this.body.setAllowGravity(true);
      this.body.setVelocityX(this.dashDir * Math.min(TUNING.maxRun, TUNING.dashSpeed * 0.55));
    }

    // Wall slide detection (falling against a wall while holding toward it)
    const touchingLeft = this.body.blocked.left;
    const touchingRight = this.body.blocked.right;
    this.wallSliding =
      !onGround &&
      this.body.velocity.y > 40 &&
      ((touchingLeft && input.left) || (touchingRight && input.right));
    this.wallNormal = touchingLeft ? 1 : touchingRight ? -1 : 0;

    super.update(time, delta);

    if (this.wallSliding && this.body.velocity.y > TUNING.wallSlideMaxFall) {
      this.body.setVelocityY(TUNING.wallSlideMaxFall);
    }
  }

  private startDash(time: number): void {
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.dashDir = moveDir !== 0 ? moveDir : this.facing;
    this.facing = this.dashDir;
    this.setFlipX(this.dashDir < 0);

    this.dashUntil = time + TUNING.dashMs;
    this.nextGhostAt = time;
    if (!gameState.settings.assistMode) {
      this.canDash = false;
      bus.emit('dash:changed', { ready: false });
    }
    audio.play('dash');
    squashStretch(this.scene, this, 1.32, 0.72, 130);
    shakeCamera(this.scene, 60, 0.0025);
  }

  protected override onRefillAirAbilities(): void {
    this.airJumps = 1;
    if (!this.canDash) {
      this.canDash = true;
      bus.emit('dash:changed', { ready: true });
    }
  }

  protected override tryAirJump(time: number): boolean {
    // Wall jump takes priority when pressing against a wall
    if (!this.body.blocked.down && (this.body.blocked.left || this.body.blocked.right)) {
      const normal = this.body.blocked.left ? 1 : -1;
      this.body.setVelocity(normal * TUNING.maxRun * 1.15, -TUNING.jumpVelocity * 0.92);
      this.facing = normal;
      this.setFlipX(normal < 0);
      this.horizontalLockUntil = time + 115;
      audio.play('jump', 1.12);
      squashStretch(this.scene, this, 0.78, 1.24, 140);
      return true;
    }

    if (this.airJumps <= 0 && !gameState.settings.assistMode) return false;
    if (!gameState.settings.assistMode) this.airJumps -= 1;
    this.body.setVelocityY(-TUNING.jumpVelocity * 0.88);
    audio.play('airJump');
    squashStretch(this.scene, this, 0.82, 1.22, 140);
    spawnAfterimage(this.scene, this, 0xffd166);
    return true;
  }

  /** Used by DashPad to give a directional velocity boost and refresh air tools. */
  boost(vx: number, vy: number, time: number): void {
    this.dashUntil = 0;
    this.body.setAllowGravity(true);
    this.body.setVelocity(vx, vy);
    this.horizontalLockUntil = time + 140;
    this.onRefillAirAbilities();
    squashStretch(this.scene, this, 1.3, 0.75, 160);
    spawnAfterimage(this.scene, this, 0x00f5d4);
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new CipherPlayer(scene, x, y, PLAYER_SPEC);
}
