import Phaser from 'phaser';
import { PIXEL_FONT } from '@/config/constants';
import { DEPTH, GAME } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import type { CipherPlayer } from '@/content/player';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { hitStop, shakeCamera } from '@/core/juice';
import { TEX } from '@/core/textures';
import type { Warden } from '@/entities/enemies/Warden';
import type { GameScene } from '@/scenes/GameScene';
import { gameState } from '@/systems/GameState';

export type BossAttackKind = 'sword' | 'snow' | 'shards';
type MachineState = 'approach' | 'telegraph' | 'execute' | 'recover';

interface SnowShot {
  sprite: Phaser.Physics.Arcade.Sprite;
  active: boolean;
  expiresAt: number;
  nextTrailAt: number;
}

interface ShardSlot {
  sprite: Phaser.Physics.Arcade.Sprite;
  warn: Phaser.GameObjects.Image;
  activeHitbox: boolean;
}

const SNOW_POOL_SIZE = 10;
const SHARD_POOL_SIZE = 5;

/**
 * Modular Winter Knight boss attack controller:
 * - State machine: approach -> telegraph (0.4-0.8s) -> execute -> recover
 * - Attacks: Sword melee (parryable), Snow burst (deflectable), Crystal shard wave
 * - Phase 2 at <= 50% HP: faster telegraphs, 5 snow shots, 5-shard wave
 * - All textures generated once; projectiles, warnings, and shards are pooled.
 */
export class BossAttacks {
  private state: MachineState = 'approach';
  private stateUntil = 0;
  private initializedApproach = false;
  private currentAttack: BossAttackKind = 'sword';
  private lastAttack: BossAttackKind | null = null;
  private attackBag: BossAttackKind[] = [];
  private attackDir = -1;

  // Sword strike state
  private strikeActive = false;
  private strikeHitDone = false;
  private slashSprite: Phaser.GameObjects.Sprite;

  // Telegraph UI/FX
  private warnText: Phaser.GameObjects.Text;
  private tipCharge: Phaser.GameObjects.Image;
  private fxEmitter: Phaser.GameObjects.Particles.ParticleEmitter;

  // Pooled snow projectiles
  private snowGroup: Phaser.Physics.Arcade.Group;
  private snowPool: SnowShot[] = [];

  // Pooled ground crystal warnings + shards
  private shardGroup: Phaser.Physics.Arcade.Group;
  private shardSlots: ShardSlot[] = [];
  private pendingShardXs: number[] = [];
  private shardFloorY = 512;

  private destroyed = false;
  private overlapsWired = false;

  constructor(
    private scene: GameScene,
    private boss: Warden,
  ) {
    this.slashSprite = scene.add
      .sprite(boss.x, boss.y, TEX.bossSlash)
      .setDepth(DEPTH.effects + 1)
      .setVisible(false);

    this.warnText = scene.add
      .text(boss.x, boss.y - 42, '!', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.dangerRed,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2)
      .setVisible(false);

    this.tipCharge = scene.add
      .image(boss.x, boss.y, TEX.parryRing)
      .setDepth(DEPTH.effects + 1)
      .setScale(0.5)
      .setVisible(false);

    this.fxEmitter = scene.add.particles(0, 0, TEX.particle, {
      speed: { min: 35, max: 140 },
      angle: { min: 0, max: 360 },
      lifespan: 260,
      scale: { start: 0.85, end: 0 },
      alpha: { start: 0.9, end: 0 },
      emitting: false,
    });
    this.fxEmitter.setDepth(DEPTH.effects + 1);

    // Pooled snow burst projectiles
    this.snowGroup = scene.physics.add.group({ allowGravity: false });
    for (let i = 0; i < SNOW_POOL_SIZE; i++) {
      const sprite = scene.physics.add.sprite(-200, -200, TEX.bossSnowOrb);
      sprite.setDepth(DEPTH.effects).setVisible(false).setActive(false);
      this.snowGroup.add(sprite);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setSize(10, 10);
      body.enable = false;
      this.snowPool.push({ sprite, active: false, expiresAt: 0, nextTrailAt: 0 });
    }

    // Pooled crystal ground warnings & shards
    this.shardGroup = scene.physics.add.group({ allowGravity: false, immovable: true });
    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const warn = scene.add
        .image(-200, -200, TEX.bossGroundWarn)
        .setDepth(DEPTH.hazards)
        .setVisible(false);
      const sprite = scene.physics.add.sprite(-200, -200, TEX.bossShard);
      sprite.setOrigin(0.5, 1).setDepth(DEPTH.effects).setVisible(false).setActive(false);
      this.shardGroup.add(sprite);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setSize(14, 34);
      body.setOffset(3, 8);
      body.enable = false;
      this.shardSlots.push({ sprite, warn, activeHitbox: false });
    }
  }

  /**
   * Drives boss attack state machine. Returns true while an attack overrides
   * standard boss patrol movement.
   */
  update(time: number): boolean {
    if (this.destroyed || !this.boss.alive) return false;

    const player = this.scene.player;
    if (!player || player.dead) {
      this.clearTelegraph();
      return false;
    }

    if (!this.overlapsWired) {
      this.setupOverlaps();
    }

    this.updateSnowPool(time);

    if (this.state === 'approach') {
      if (!this.initializedApproach) {
        this.initializedApproach = true;
        this.stateUntil = time + 900;
        return false;
      }
      if (time >= this.stateUntil && Math.abs(player.x - this.boss.x) <= 440) {
        this.beginTelegraph(time, player.x - this.boss.x);
        return true;
      }
      return false;
    }

    if (this.state === 'telegraph') {
      this.boss.setVelocityX(0);
      this.warnText.setPosition(this.boss.x, this.boss.y - 44);
      if (this.currentAttack === 'snow') {
        this.tipCharge.setPosition(this.boss.x + this.attackDir * 24, this.boss.y - 24);
      }
      if (time >= this.stateUntil) {
        this.executeAttack(time);
      }
      return true;
    }

    if (this.state === 'execute') {
      if (this.currentAttack === 'sword' && this.strikeActive) {
        this.slashSprite.setPosition(this.boss.x + this.attackDir * 30, this.boss.y);
        this.checkSwordMeleeHit(time);
      }
      if (time >= this.stateUntil) {
        this.enterRecover(time, this.isPhase2() ? 750 : 950);
      }
      return true;
    }

    // recover
    this.boss.setVelocityX(0);
    if (time >= this.stateUntil) {
      this.state = 'approach';
      this.stateUntil = time + (this.isPhase2() ? 650 : 900);
    }
    return true;
  }

  /** Called when the player parries the boss's sword strike or lunge. */
  onParried(time: number): void {
    if (this.destroyed || !this.boss.alive) return;
    this.strikeActive = false;
    this.strikeHitDone = true;
    this.slashSprite.setVisible(false);
    this.boss.visuals.playStagger(this.attackDir);
    this.enterRecover(time, 1050);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearTelegraph();

    this.slashSprite.destroy();
    this.warnText.destroy();
    this.tipCharge.destroy();
    this.fxEmitter.destroy();

    for (const shot of this.snowPool) shot.sprite.destroy();
    this.snowPool = [];
    this.snowGroup.destroy(true);

    for (const slot of this.shardSlots) {
      slot.warn.destroy();
      slot.sprite.destroy();
    }
    this.shardSlots = [];
    this.shardGroup.destroy(true);
  }

  /* -------------------------------------------------------- state machine */

  private isPhase2(): boolean {
    return this.boss.hp <= Math.ceil(this.boss.maxHp * 0.5);
  }

  /**
   * Cycles cleanly through all 3 attack types (sword, snow, shards) using a
   * 3-attack bag so no attack repeats back-to-back or spams.
   */
  private pickAttack(dx: number): BossAttackKind {
    if (this.attackBag.length === 0) {
      this.attackBag = ['sword', 'snow', 'shards'];
      // Shuffle lightly
      for (let i = this.attackBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.attackBag[i], this.attackBag[j]] = [this.attackBag[j], this.attackBag[i]];
      }
      // Prevent back-to-back repeat across bag boundary
      if (this.lastAttack && this.attackBag[0] === this.lastAttack) {
        const swapIdx = this.attackBag.length - 1;
        [this.attackBag[0], this.attackBag[swapIdx]] = [this.attackBag[swapIdx], this.attackBag[0]];
      }
    }

    const close = Math.abs(dx) <= 155;
    let pickIdx = 0;
    if (!close && this.attackBag[0] === 'sword' && this.attackBag.length > 1) {
      // Save sword for close range if ranged attack is available in this bag
      pickIdx = 1;
    }

    const [chosen] = this.attackBag.splice(pickIdx, 1);
    this.lastAttack = chosen;
    return chosen;
  }

  private beginTelegraph(time: number, dx: number): void {
    this.currentAttack = this.pickAttack(dx);
    this.attackDir = dx >= 0 ? 1 : -1;
    this.boss.setFlipX(this.attackDir < 0);
    this.boss.setVelocityX(0);
    this.state = 'telegraph';

    const p2 = this.isPhase2();
    const telegraphMs =
      this.currentAttack === 'shards' ? (p2 ? 500 : 700) : p2 ? 430 : 580;
    this.stateUntil = time + telegraphMs;

    bus.emit('boss:telegraph', { active: true });
    this.warnText.setPosition(this.boss.x, this.boss.y - 44).setVisible(true);

    if (this.currentAttack === 'sword') {
      this.boss.visuals.playWindupLean(this.attackDir, telegraphMs);
      this.boss.setTint(PALETTE.dangerRed);
      this.scene.time.delayedCall(150, () => {
        if (!this.destroyed && this.boss.active && this.boss.alive) this.boss.clearTint();
      });
    } else if (this.currentAttack === 'snow') {
      this.boss.visuals.playCastRaise(telegraphMs);
      this.tipCharge
        .setPosition(this.boss.x + this.attackDir * 24, this.boss.y - 24)
        .setScale(0.45)
        .setTint(PALETTE.cyan)
        .setVisible(true);
      this.scene.tweens.killTweensOf(this.tipCharge);
      this.scene.tweens.add({
        targets: this.tipCharge,
        scale: 1.05,
        duration: telegraphMs,
        ease: 'Cubic.easeIn',
      });
    } else {
      // Crystal shard ground attack telegraph
      this.boss.visuals.playCastRaise(telegraphMs);
      this.prepareShardTelegraph();
      shakeCamera(this.scene, 140, 0.003);
    }
  }

  private executeAttack(time: number): void {
    this.clearTelegraph();
    this.state = 'execute';

    if (this.currentAttack === 'sword') {
      this.executeSwordAttack(time);
    } else if (this.currentAttack === 'snow') {
      this.executeSnowBurst(time);
    } else {
      this.executeCrystalShards(time);
    }
  }

  private enterRecover(time: number, durationMs: number): void {
    this.strikeActive = false;
    this.strikeHitDone = false;
    this.slashSprite.setVisible(false);
    this.clearTelegraph();
    this.state = 'recover';
    this.stateUntil = time + durationMs;
  }

  private clearTelegraph(): void {
    bus.emit('boss:telegraph', { active: false });
    this.warnText.setVisible(false);
    this.tipCharge.setVisible(false);
  }

  /* --------------------------------------------------- Attack 1: Sword */

  private executeSwordAttack(time: number): void {
    this.stateUntil = time + 220;
    this.strikeActive = true;
    this.strikeHitDone = false;

    this.boss.setVelocityX(this.attackDir * 235);
    this.boss.visuals.playStrikeLunge(this.attackDir);
    audio.play('dash', 0.85);

    this.slashSprite
      .setPosition(this.boss.x + this.attackDir * 30, this.boss.y)
      .setFlipX(this.attackDir < 0)
      .setAlpha(0.95)
      .setScale(0.9)
      .setVisible(true);

    this.scene.tweens.killTweensOf(this.slashSprite);
    this.scene.tweens.add({
      targets: this.slashSprite,
      scaleX: 1.25,
      scaleY: 1.1,
      alpha: 0,
      duration: 190,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!this.destroyed) {
          this.slashSprite.setVisible(false);
          this.strikeActive = false;
        }
      },
    });
  }

  private checkSwordMeleeHit(time: number): void {
    if (this.strikeHitDone) return;
    const player = this.scene.player;
    if (!player || player.dead) return;

    const cipher = player as CipherPlayer;
    const parrying = typeof cipher.isParryActive === 'function' && cipher.isParryActive(time);

    const hitCenterX = this.boss.x + this.attackDir * 32;
    const dx = Math.abs(player.x - hitCenterX);
    const dy = Math.abs(player.y - this.boss.y);
    const rangeX = parrying ? 46 : 34;
    const rangeY = parrying ? 38 : 32;
    if (dx > rangeX || dy > rangeY) return;

    this.strikeHitDone = true;
    if (parrying) {
      cipher.triggerParryClash(this.boss);
      this.onParried(time);
      return;
    }

    this.damagePlayer(this.boss.x, time);
  }

  /* --------------------------------------------------- Attack 2: Snow Burst */

  private executeSnowBurst(time: number): void {
    this.stateUntil = time + 300;
    const player = this.scene.player;
    if (!player) return;

    const count = this.isPhase2() ? 5 : 3;
    const tipX = this.boss.x + this.attackDir * 24;
    const tipY = this.boss.y - 20;
    const baseAngle = Math.atan2(player.y - tipY, player.x - tipX);
    const spread = 0.24;

    audio.play('dash', 1.25);
    this.fxEmitter.setParticleTint([PALETTE.cyan, PALETTE.white]);
    this.fxEmitter.explode(8, tipX, tipY);

    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spread;
      const angle = baseAngle + offset;
      const speed = this.isPhase2() ? 255 : 225;
      this.spawnSnowShot(tipX, tipY, Math.cos(angle) * speed, Math.sin(angle) * speed, time);
    }
  }

  private spawnSnowShot(x: number, y: number, vx: number, vy: number, time: number): void {
    const slot = this.snowPool.find((s) => !s.active);
    if (!slot) return;

    slot.active = true;
    slot.expiresAt = time + 2600;
    slot.nextTrailAt = time + 50;

    slot.sprite.setPosition(x, y).setVisible(true).setActive(true).clearTint();
    const body = slot.sprite.body as Phaser.Physics.Arcade.Body;
    body.reset(x, y);
    body.enable = true;
    body.setAllowGravity(false);
    body.setVelocity(vx, vy);
  }

  private updateSnowPool(time: number): void {
    const player = this.scene.player as CipherPlayer | undefined;
    const parrying =
      player && !player.dead && typeof player.isParryActive === 'function' && player.isParryActive(time);

    for (const slot of this.snowPool) {
      if (!slot.active) continue;
      if (time >= slot.expiresAt) {
        this.recycleSnowShot(slot, false);
        continue;
      }

      // Proactive sword guard-zone parry check so projectiles deflect cleanly before body hit
      if (parrying && player) {
        const dx = slot.sprite.x - player.x;
        const dy = Math.abs(slot.sprite.y - player.y);
        const inFront = player.direction >= 0 ? dx >= -14 && dx <= 34 : dx <= 14 && dx >= -34;
        if (inFront && dy <= 28) {
          player.triggerParryClash();
          this.fxEmitter.setParticleTint([PALETTE.cyan, PALETTE.white]);
          this.fxEmitter.explode(10, slot.sprite.x, slot.sprite.y);
          this.recycleSnowShot(slot, false);
          continue;
        }
      }

      if (time >= slot.nextTrailAt) {
        slot.nextTrailAt = time + 65;
        this.fxEmitter.setParticleTint([PALETTE.iceBlueLight, PALETTE.white]);
        this.fxEmitter.explode(1, slot.sprite.x, slot.sprite.y);
      }
    }
  }

  private recycleSnowShot(slot: SnowShot, burst = true): void {
    if (!slot.active) return;
    if (burst && !this.destroyed) {
      this.fxEmitter.setParticleTint([PALETTE.white, PALETTE.iceBlueLight]);
      this.fxEmitter.explode(5, slot.sprite.x, slot.sprite.y);
    }
    slot.active = false;
    slot.sprite.setVisible(false).setActive(false);
    const body = slot.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.enable = false;
  }

  /* --------------------------------------------- Attack 3: Crystal Shards */

  private prepareShardTelegraph(): void {
    const level = this.scene.level;
    const player = this.scene.player;
    if (!level || !player) return;

    // Floor surface Y directly under boss feet
    this.shardFloorY = Math.floor(this.boss.body.bottom / GAME.TILE_SIZE) * GAME.TILE_SIZE;
    const count = this.isPhase2() ? 5 : 3;
    const step = 48;
    const startX = Phaser.Math.Clamp(player.x - ((count - 1) * step) / 2, 43 * 32, 69 * 32);

    this.pendingShardXs = [];
    for (let i = 0; i < count; i++) {
      const sx = Phaser.Math.Clamp(startX + i * step, 42.5 * 32, 69.5 * 32);
      // Verify solid ground beneath this spot so shards never float over pits
      if (!level.isSolidAt(sx, this.shardFloorY + 6)) continue;
      this.pendingShardXs.push(sx);
      const slot = this.shardSlots[i];
      if (slot) {
        slot.warn.setPosition(sx, this.shardFloorY - 4).setAlpha(0.95).setVisible(true);
      }
    }
  }

  private executeCrystalShards(time: number): void {
    const count = Math.max(1, this.pendingShardXs.length);
    // Wait until full crystal shard wave finishes erupting and shattering before recovering
    this.stateUntil = time + (count - 1) * 55 + 430;
    shakeCamera(this.scene, 130, 0.0055);
    audio.play('stomp', 0.8);

    this.pendingShardXs.forEach((sx, idx) => {
      const slot = this.shardSlots[idx];
      if (!slot) return;

      this.scene.time.delayedCall(idx * 55, () => {
        if (this.destroyed || !this.boss.alive) {
          slot.warn.setVisible(false);
          return;
        }
        slot.warn.setVisible(false);

        const body = slot.sprite.body as Phaser.Physics.Arcade.Body;
        slot.sprite
          .setPosition(sx, this.shardFloorY)
          .setScale(1, 0.1)
          .setAlpha(1)
          .setVisible(true)
          .setActive(true);
        body.reset(sx, this.shardFloorY - 22);
        body.enable = true;
        slot.activeHitbox = false;

        // Rise up -> hitbox active ONLY while fully risen -> shatter
        this.scene.tweens.killTweensOf(slot.sprite);
        this.scene.tweens.add({
          targets: slot.sprite,
          scaleY: 1,
          duration: 110,
          ease: 'Back.easeOut',
          onComplete: () => {
            if (this.destroyed) return;
            body.updateFromGameObject();
            slot.activeHitbox = true;
            this.scene.time.delayedCall(300, () => {
              if (this.destroyed) return;
              slot.activeHitbox = false;
              body.enable = false;
              slot.sprite.setVisible(false).setActive(false);
              this.fxEmitter.setParticleTint([PALETTE.white, PALETTE.cyan]);
              this.fxEmitter.explode(7, sx, this.shardFloorY - 20);
            });
          },
        });
      });
    });
  }

  /* ----------------------------------------------------- overlap wiring */

  private setupOverlaps(): void {
    if (this.overlapsWired || !this.scene.player || !this.scene.level) return;
    this.overlapsWired = true;

    this.scene.physics.add.collider(this.snowGroup, this.scene.level.solids, (obj) => {
      const shot = this.snowPool.find((s) => s.sprite === obj);
      if (shot) this.recycleSnowShot(shot, true);
    });

    this.scene.physics.add.overlap(this.scene.player, this.snowGroup, (_p, obj) => {
      const shot = this.snowPool.find((s) => s.sprite === obj);
      if (!shot || !shot.active || this.scene.player.dead) return;

      const cipher = this.scene.player as CipherPlayer;
      if (typeof cipher.isParryActive === 'function' && cipher.isParryActive(this.scene.time.now)) {
        cipher.triggerParryClash();
        this.fxEmitter.setParticleTint([PALETTE.cyan, PALETTE.white]);
        this.fxEmitter.explode(10, shot.sprite.x, shot.sprite.y);
        this.recycleSnowShot(shot, false);
        return;
      }

      if (this.scene.player.isInvulnerable(this.scene.time.now)) return;

      const hitX = shot.sprite.x;
      this.recycleSnowShot(shot, true);
      this.damagePlayer(hitX, this.scene.time.now);
    });

    this.scene.physics.add.overlap(this.scene.player, this.shardGroup, (_p, obj) => {
      const slot = this.shardSlots.find((s) => s.sprite === obj);
      if (!slot || !slot.activeHitbox || this.scene.player.dead) return;
      this.damagePlayer(slot.sprite.x, this.scene.time.now);
    });
  }

  private damagePlayer(fromX: number, time: number): void {
    const player = this.scene.player;
    if (!player.hurt(fromX, time)) return;

    this.fxEmitter.setParticleTint([PALETTE.dangerRed, PALETTE.white]);
    this.fxEmitter.explode(7, player.x, player.y);
    shakeCamera(this.scene, 110, 0.006);
    hitStop(this.scene, 55, 0.08);
    const alive = gameState.loseLife();
    bus.emit('player:damaged', { hp: gameState.lives, maxHp: 3 });
    if (!alive) {
      this.scene.events.emit('boss:player-dead');
    }
  }
}
