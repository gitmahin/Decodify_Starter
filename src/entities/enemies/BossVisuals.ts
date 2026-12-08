import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { PALETTE } from '@/config/palette';
import { TEX } from '@/core/textures';

/**
 * Handles Winter Knight visual polish without extra art assets:
 * - Faint cyan additive glow aligned to the baked-in diagonal blade
 * - Subtle pooled frost mist near the boss's feet (never covers player/tiles)
 * - Tween-faked animation states (windup lean, strike lunge, cast raise, stagger)
 * - White hit flash and ice-shatter death burst
 */
export class BossVisuals {
  private bladeGlow: Phaser.GameObjects.Image;
  private frostMist: Phaser.GameObjects.Particles.ParticleEmitter;
  private destroyed = false;
  private bladeBoost = 0;

  constructor(
    private scene: Phaser.Scene,
    private boss: Phaser.Physics.Arcade.Sprite,
  ) {
    // Faint cyan additive glow along the baked-in blade (kept below player depth)
    this.bladeGlow = scene.add
      .image(boss.x, boss.y, TEX.wardenGlow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.32)
      .setDepth(DEPTH.enemies + 0.5);

    // Subtle cold-breath / frost mist near feet (behind boss & player)
    this.frostMist = scene.add.particles(boss.x, boss.y + 24, TEX.frostMist, {
      lifespan: { min: 700, max: 1100 },
      speedX: { min: -16, max: 16 },
      speedY: { min: -14, max: -4 },
      scale: { start: 0.7, end: 1.35 },
      alpha: { start: 0.28, end: 0 },
      frequency: 140,
      quantity: 1,
    });
    this.frostMist.setDepth(DEPTH.enemies - 1);
  }

  update(time: number, _vx: number): void {
    if (this.destroyed || !this.boss.active) return;

    // Facing: sprite is drawn facing RIGHT (+1); flipX = true means facing LEFT (-1)
    const dir = this.boss.flipX ? -1 : 1;
    const pulse = 0.28 + 0.08 * Math.sin(time / 180) + this.bladeBoost;

    this.bladeGlow
      .setPosition(this.boss.x + dir * 13, this.boss.y - 13)
      .setAngle(dir === 1 ? -40 : 220)
      .setAlpha(Phaser.Math.Clamp(pulse, 0, 0.85));

    this.frostMist.setPosition(this.boss.x, this.boss.y + 24);
  }

  setBladeGlowBoost(boost: number): void {
    this.bladeBoost = boost;
  }

  playIdle(): void {
    if (this.destroyed) return;
    this.boss.play('warden-idle', true);
  }

  playWalk(): void {
    if (this.destroyed) return;
    this.boss.play('warden-walk', true);
  }

  /** Fake windup lean back before strike. */
  playWindupLean(dir: number, durationMs: number): void {
    if (this.destroyed) return;
    this.boss.play('warden-idle', true);
    this.setBladeGlowBoost(0.45);
    this.scene.tweens.killTweensOf(this.boss);
    this.scene.tweens.add({
      targets: this.boss,
      angle: -dir * 12,
      scaleX: 0.94,
      scaleY: 1.06,
      duration: Math.min(260, durationMs),
      ease: 'Sine.easeOut',
    });
  }

  /** Fake forward strike lunge. */
  playStrikeLunge(dir: number): void {
    if (this.destroyed) return;
    this.setBladeGlowBoost(0.55);
    this.scene.tweens.killTweensOf(this.boss);
    this.scene.tweens.add({
      targets: this.boss,
      angle: dir * 14,
      scaleX: 1.12,
      scaleY: 0.92,
      duration: 130,
      yoyo: true,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!this.destroyed && this.boss.active) {
          this.boss.setAngle(0).setScale(1, 1);
          this.setBladeGlowBoost(0);
        }
      },
    });
  }

  /** Fake cast raise pose (for snow burst or ground crystal wave). */
  playCastRaise(durationMs: number): void {
    if (this.destroyed) return;
    this.boss.play('warden-idle', true);
    this.setBladeGlowBoost(0.48);
    this.scene.tweens.killTweensOf(this.boss);
    this.scene.tweens.add({
      targets: this.boss,
      scaleX: 0.95,
      scaleY: 1.1,
      duration: Math.min(240, durationMs),
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!this.destroyed && this.boss.active) {
          this.boss.setAngle(0).setScale(1, 1);
          this.setBladeGlowBoost(0);
        }
      },
    });
  }

  /** Fake stagger wobble on parry clash. */
  playStagger(dir: number): void {
    if (this.destroyed) return;
    this.boss.play('warden-hit', true);
    this.setBladeGlowBoost(0);
    this.scene.tweens.killTweensOf(this.boss);
    this.scene.tweens.add({
      targets: this.boss,
      angle: -dir * 15,
      duration: 95,
      yoyo: true,
      repeat: 1,
      onComplete: () => {
        if (!this.destroyed && this.boss.active) {
          this.boss.setAngle(0).setScale(1, 1);
        }
      },
    });
  }

  /** Brief white hit flash. */
  playHitFlash(): void {
    if (this.destroyed || !this.boss.active) return;
    this.boss.play('warden-hit', true);
    this.boss.setTintFill(PALETTE.white);
    this.scene.time.delayedCall(120, () => {
      if (!this.destroyed && this.boss.active) this.boss.clearTint();
    });
  }

  /** Death animation + ice shatter particles. */
  playDeathShatter(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    this.bladeGlow.setVisible(false);
    this.frostMist.stop();

    if (this.boss.active) {
      this.boss.setAngle(0).setScale(1, 1).clearTint();
      this.boss.play('warden-death', true);
    }

    const shards = this.scene.add.particles(this.boss.x, this.boss.y, TEX.particle, {
      speed: { min: 70, max: 220 },
      angle: { min: 190, max: 350 },
      gravityY: 420,
      lifespan: 620,
      scale: { start: 1.25, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [PALETTE.white, PALETTE.iceBlueLight, PALETTE.cyan],
      emitting: false,
    });
    shards.setDepth(DEPTH.effects + 2);
    shards.explode(24);
    this.scene.time.delayedCall(750, () => {
      shards.destroy();
      this.destroy();
    });
  }

  destroy(): void {
    this.destroyed = true;
    this.bladeGlow.destroy();
    this.frostMist.destroy();
  }
}
