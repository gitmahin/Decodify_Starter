import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { PALETTE } from '@/config/palette';
import { TUNING } from '@/config/physics';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { hitStop, shakeCamera, spawnAfterimage, squashStretch } from '@/core/juice';
import { TEX } from '@/core/textures';
import type { Enemy } from '@/entities/Enemy';
import type { EnemyProjectile } from '@/entities/EnemyProjectile';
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
    death: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0, 1],
    run: [2, 3, 4, 5],
    jump: [6],
    fall: [7],
    hurt: [8],
    death: [9, 10, 11],
  },
  runFrameRate: 12,
};

const ATTACK_SWING_MS = 120;
const ATTACK_COOLDOWN_MS = 240;
const COMBO_WINDOW_MS = 420;
const PARRY_WINDOW_MS = 340;
const PARRY_COOLDOWN_MS = 650;
const DASH_GHOST_POOL_SIZE = 4;

/**
 * Hooded Assassin hero (with existing Decodify movement physics & hitbox):
 * - Double Jump & Wall-Slide / Wall-Jump
 * - Dash (Shift) with 4 pooled cyan ghosts, start snow/dust puff, and angled sword
 * - Sword Attack (E) with 120ms swing, 2-hit combo direction, slash arc trail, and lean
 * - Sword Parry (R) with raised guard pose, cyan ring flash, and clash feedback
 */
export class CipherPlayer extends Player {
  private airJumps = 1;
  private canDash = true;
  private dashUntil = 0;
  private dashDir = 1;
  private nextGhostAt = 0;
  private wallSliding = false;

  // Sword & combat visual state
  private sword: Phaser.GameObjects.Sprite;
  private swordAngleState = { value: -22 };
  private attackUntil = 0;
  private attackCooldownUntil = 0;
  private comboStep = 0;
  private lastAttackAt = 0;

  private parryUntil = 0;
  private parryGraceUntil = 0;
  private parryCooldownStart = 0;
  private parryCooldownUntil = 0;
  private parryReadyState = true;
  private lastClashAt = -1000;

  // Pooled dash afterimage ghosts (no per-frame sprite/texture allocation)
  private ghostPool: Phaser.GameObjects.Sprite[] = [];
  private ghostIndex = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec);

    this.sword = scene.add
      .sprite(x, y, TEX.sword)
      .setOrigin(0.15, 0.5)
      .setDepth(DEPTH.player + 1);

    for (let i = 0; i < DASH_GHOST_POOL_SIZE; i++) {
      const ghost = scene.add
        .sprite(x, y, spec.texture, 0)
        .setDepth(DEPTH.player - 1)
        .setTint(PALETTE.cyan)
        .setVisible(false)
        .setActive(false);
      this.ghostPool.push(ghost);
    }

    this.once('destroy', () => {
      this.sword.destroy();
      this.ghostPool.forEach((g) => g.destroy());
      this.ghostPool = [];
    });
  }

  /** True while the R parry window (or brief multi-hit deflect grace) is open. */
  isParryActive(time: number): boolean {
    return !this.dead && (time < this.parryUntil || time < this.parryGraceUntil);
  }

  /** Dashing grants brief i-frames (+80ms exit grace) to pass safely through bosses and enemies. */
  override isInvulnerable(time: number): boolean {
    return super.isInvulnerable(time) || time < this.dashUntil + 80;
  }

  /** Called when an enemy strike or projectile is parried with R. */
  triggerParryClash(enemy?: Enemy): void {
    const now = this.scene.time.now;
    const isFreshClash = now - this.lastClashAt >= 90;
    this.lastClashAt = now;

    // Keep brief deflect grace & i-frames so multi-orb spreads or boss lunges never leak damage
    this.parryGraceUntil = Math.max(this.parryGraceUntil, now + 160);
    this.invulnUntil = Math.max(this.invulnUntil, now + 320);
    this.parryCooldownUntil = 0;
    this.syncParryHud(true, 1);

    const tipX = this.x + this.facing * 20;
    const tipY = this.y - 4;

    if (isFreshClash) {
      // Bright cyan ring flash at sword tip
      const flash = this.scene.add
        .sprite(tipX, tipY, TEX.parryRing)
        .setDepth(DEPTH.effects + 2)
        .setScale(0.6)
        .setTint(PALETTE.white);
      this.scene.tweens.add({
        targets: flash,
        scale: 1.55,
        alpha: 0,
        duration: 200,
        ease: 'Cubic.easeOut',
        onComplete: () => flash.destroy(),
      });

      // Quick sword clash shake
      this.scene.tweens.killTweensOf(this.swordAngleState);
      this.swordAngleState.value = -95;
      this.scene.tweens.add({
        targets: this.swordAngleState,
        value: -55,
        duration: 90,
        yoyo: true,
        ease: 'Bounce.easeOut',
      });

      // Small cyan/white spark particles
      const sparks = this.scene.add.particles(tipX, tipY, TEX.particle, {
        speed: { min: 90, max: 220 },
        angle: { min: 0, max: 360 },
        lifespan: 260,
        scale: { start: 0.9, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [PALETTE.cyan, PALETTE.white],
        emitting: false,
      });
      sparks.setDepth(DEPTH.effects + 3);
      sparks.explode(12);
      this.scene.time.delayedCall(350, () => sparks.destroy());

      audio.play('prism', 1.25);
      shakeCamera(this.scene, 80, 0.004);
      hitStop(this.scene, 50, 0.08);
      gameState.recordParry();
    }

    // Light knockback separation on parried enemy without altering enemy logic
    if (enemy && enemy.alive && enemy.body) {
      const pushDir = enemy.x >= this.x ? 1 : -1;
      enemy.setVelocityX(pushDir * 140);
      enemy.setVelocityY(-120);
    }
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    this.updateParryCooldown(time);

    const onGround = this.body.blocked.down;

    // Trigger dash (Shift) if requested and ready
    if (input.consumeDash() && (this.canDash || gameState.settings.assistMode) && time >= this.dashUntil) {
      this.startDash(time);
    }

    // Trigger parry (R) if requested and off cooldown (can cancel attack wind-down)
    if (input.consumeParry() && time >= this.parryCooldownUntil && time >= this.dashUntil) {
      this.attackUntil = 0;
      this.setAngle(0);
      this.startParry(time);
    }

    // Trigger sword attack (E) if requested and off cooldown
    if (input.consumeAttack() && time >= this.attackCooldownUntil && time >= this.parryUntil && time >= this.dashUntil) {
      this.startAttack(time);
    }

    // Active dash overrides normal physics briefly (existing physics preserved)
    if (time < this.dashUntil) {
      this.body.setAllowGravity(false);
      this.body.setMaxVelocity(TUNING.dashSpeed * 1.2, TUNING.maxFall);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      this.play(PLAYER_ANIM.jump, true);
      this.setAlpha(0.75);
      if (time >= this.nextGhostAt) {
        this.nextGhostAt = time + 34;
        this.spawnPooledGhost();
      }
      this.wasOnGround = onGround;
      this.prevVelY = 0;
      this.syncSword(time);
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

    super.update(time, delta);

    if (this.wallSliding && this.body.velocity.y > TUNING.wallSlideMaxFall) {
      this.body.setVelocityY(TUNING.wallSlideMaxFall);
    }

    // Guard pose freezes body on idle frame during parry window
    if (time < this.parryUntil) {
      this.play(PLAYER_ANIM.idle, true);
    }

    // Slight body lean during sword swing
    if (time >= this.attackUntil && this.angle !== 0) {
      this.setAngle(0);
    }

    this.syncSword(time);
  }

  override hurt(fromX: number, time: number): boolean {
    const took = super.hurt(fromX, time);
    if (!took) return false;
    // Brief white flash on both sprite and sword
    this.setTintFill(PALETTE.white);
    this.sword.setTintFill(PALETTE.white);
    this.scene.time.delayedCall(120, () => {
      if (this.active) this.clearTint();
      if (this.sword.active) this.sword.clearTint();
    });
    return true;
  }

  override kill(): void {
    if (this.dead) return;
    super.kill();
    // Sword drops and fades on death
    this.scene.tweens.killTweensOf(this.swordAngleState);
    this.scene.tweens.add({
      targets: this.sword,
      y: this.sword.y + 18,
      angle: this.sword.angle + this.facing * 65,
      alpha: 0,
      duration: 360,
      ease: 'Quad.easeIn',
    });
  }

  /* ------------------------------------------------------------- actions */

  private startAttack(time: number): void {
    this.attackUntil = time + ATTACK_SWING_MS;
    this.attackCooldownUntil = time + ATTACK_COOLDOWN_MS;

    const withinCombo = time - this.lastAttackAt <= COMBO_WINDOW_MS;
    this.comboStep = withinCombo ? (this.comboStep + 1) % 2 : 0;
    this.lastAttackAt = time;

    // Subtle forward lunge & lean during swing
    if (Math.abs(this.body.velocity.x) < TUNING.maxRun) {
      this.body.setVelocityX(this.body.velocity.x + this.facing * 55);
    }
    this.setAngle(this.facing * 8);

    // 2-hit swing direction alternation
    const startAngle = this.comboStep === 0 ? -105 : 65;
    const endAngle = this.comboStep === 0 ? 58 : -102;
    this.scene.tweens.killTweensOf(this.swordAngleState);
    this.swordAngleState.value = startAngle;
    this.scene.tweens.add({
      targets: this.swordAngleState,
      value: endAngle,
      duration: ATTACK_SWING_MS,
      ease: 'Cubic.easeOut',
    });

    // White-cyan slash arc trail in front of player
    const arc = this.scene.add
      .sprite(this.x + this.facing * 18, this.y + 1, TEX.slashArc)
      .setDepth(DEPTH.effects)
      .setFlipX(this.facing < 0)
      .setFlipY(this.comboStep === 1)
      .setAlpha(0.95);
    this.scene.tweens.add({
      targets: arc,
      x: arc.x + this.facing * 8,
      scaleX: 1.18,
      scaleY: 1.12,
      alpha: 0,
      duration: 140,
      ease: 'Cubic.easeOut',
      onComplete: () => arc.destroy(),
    });

    audio.play('dash', 1.45);

    // Sync slash with existing enemy stompHit() without altering enemy logic
    const gameScene = this.scene as GameScene;
    const hitX = this.x + this.facing * 22;
    const hitY = this.y;
    for (const child of gameScene.groups?.enemies.getChildren() ?? []) {
      const enemy = child as Enemy;
      if (!enemy.alive) continue;
      if (Math.abs(enemy.x - hitX) <= 30 && Math.abs(enemy.y - hitY) <= 28) {
        const res = enemy.stompHit(time);
        if (res.accepted) {
          audio.play('stomp');
          hitStop(this.scene, 40, 0.12);
          shakeCamera(this.scene, 75, 0.004);
          if (res.defeated) {
            gameState.addKill();
            gameState.addScore(enemy.points, true);
          }
        }
      }
    }

    // Sword slash can also cut down incoming unreflected projectiles
    for (const child of gameScene.groups?.projectiles?.getChildren() ?? []) {
      const proj = child as EnemyProjectile;
      if (!proj.active || proj.reflected) continue;
      if (Math.abs(proj.x - hitX) <= 30 && Math.abs(proj.y - hitY) <= 28) {
        proj.shatter();
      }
    }
  }

  private startParry(time: number): void {
    this.parryUntil = time + PARRY_WINDOW_MS;
    this.parryCooldownStart = time;
    this.parryCooldownUntil = time + PARRY_COOLDOWN_MS;
    this.syncParryHud(false, 0);

    // Guard pose angle
    this.scene.tweens.killTweensOf(this.swordAngleState);
    this.swordAngleState.value = -72;

    // Cyan ring flash when parry window opens
    const ring = this.scene.add
      .sprite(this.x + this.facing * 12, this.y - 2, TEX.parryRing)
      .setDepth(DEPTH.effects)
      .setScale(0.45)
      .setAlpha(0.95);
    this.scene.tweens.add({
      targets: ring,
      scale: 1.25,
      alpha: 0,
      duration: 220,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    audio.play('uiMove', 1.35);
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
    this.spawnDashPuff();
  }

  private spawnDashPuff(): void {
    for (let i = 0; i < 4; i++) {
      const puff = this.scene.add
        .sprite(this.x - this.dashDir * (4 + i * 3), this.y + 9 - i * 2, TEX.dashPuff)
        .setDepth(DEPTH.effects)
        .setScale(0.75 + i * 0.1)
        .setAlpha(0.85);
      this.scene.tweens.add({
        targets: puff,
        x: puff.x - this.dashDir * (12 + i * 4),
        y: puff.y - 4,
        scale: 0.25,
        alpha: 0,
        duration: 210,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private spawnPooledGhost(): void {
    if (this.ghostPool.length === 0) return;
    const ghost = this.ghostPool[this.ghostIndex];
    this.ghostIndex = (this.ghostIndex + 1) % this.ghostPool.length;

    this.scene.tweens.killTweensOf(ghost);
    ghost
      .setTexture(this.texture.key, this.frame.name)
      .setPosition(this.x, this.y)
      .setFlipX(this.flipX)
      .setScale(this.scaleX, this.scaleY)
      .setTint(PALETTE.cyan)
      .setAlpha(0.55)
      .setVisible(true)
      .setActive(true);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: 0.86,
      scaleY: 0.86,
      duration: 200,
      onComplete: () => {
        if (ghost.active) ghost.setVisible(false).setActive(false);
      },
    });
  }

  private updateParryCooldown(time: number): void {
    if (time >= this.parryCooldownUntil) {
      if (!this.parryReadyState) {
        this.syncParryHud(true, 1);
      }
      return;
    }
    const span = Math.max(1, this.parryCooldownUntil - this.parryCooldownStart);
    const pct = Phaser.Math.Clamp((time - this.parryCooldownStart) / span, 0, 1);
    this.syncParryHud(false, pct);
  }

  private syncParryHud(ready: boolean, cooldownPct: number): void {
    this.parryReadyState = ready;
    gameState.parryReady = ready;
    gameState.parryCooldownPct = cooldownPct;
    this.scene.registry.set('parryReady', ready);
    this.scene.registry.set('parryCooldownPct', cooldownPct);
  }

  private syncSword(time: number): void {
    const facing = this.facing;
    let localAngle = -22;
    let handOffsetX = facing * 5;
    let handOffsetY = 4;

    if (time < this.dashUntil) {
      // Sword angles backward during dash
      localAngle = -155;
      handOffsetX = -facing * 4;
      handOffsetY = 3;
    } else if (time < this.parryUntil) {
      // Raised guard pose in front of body
      localAngle = -72;
      handOffsetX = facing * 8;
      handOffsetY = 2;
    } else if (time < this.attackUntil) {
      localAngle = this.swordAngleState.value;
      handOffsetX = facing * 7;
      handOffsetY = 3;
    } else {
      // Subtle bob in idle/walk
      const bob = Math.sin(time / 180) * 1.2;
      handOffsetY = 4 + bob;
    }

    this.sword.setPosition(this.x + handOffsetX, this.y + handOffsetY);
    this.sword.setFlipY(facing < 0);
    this.sword.setAngle(facing === 1 ? localAngle : 180 - localAngle);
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
    spawnAfterimage(this.scene, this, PALETTE.iceBlueLight);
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
    spawnAfterimage(this.scene, this, PALETTE.cyan);
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new CipherPlayer(scene, x, y, PLAYER_SPEC);
}
