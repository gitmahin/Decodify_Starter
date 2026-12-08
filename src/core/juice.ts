import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { gameState } from '@/systems/GameState';

/**
 * Game-feel ("juice") helpers:
 * - Hit-stop using real-time setTimeout with generation guard so overlapping hits never freeze forever
 * - Trauma-based camera shake respecting the reduceShake accessibility setting
 * - Floating score/callout popups
 * - Squash & stretch tweens that always settle back to (1, 1)
 */

let hitStopGeneration = 0;

export function hitStop(scene: Phaser.Scene, durationMs = 55, timeScale = 0.08): void {
  if (!scene.scene.isActive()) return;
  hitStopGeneration += 1;
  const myGen = hitStopGeneration;
  scene.physics.world.timeScale = 1 / Math.max(0.05, timeScale);
  scene.tweens.timeScale = timeScale;

  setTimeout(() => {
    if (hitStopGeneration !== myGen) return;
    if (!scene.sys || !scene.sys.isActive()) return;
    scene.physics.world.timeScale = 1;
    scene.tweens.timeScale = 1;
  }, durationMs);
}

export function resetHitStop(scene: Phaser.Scene): void {
  hitStopGeneration += 1;
  if (scene.physics?.world) scene.physics.world.timeScale = 1;
  if (scene.tweens) scene.tweens.timeScale = 1;
}

export function shakeCamera(scene: Phaser.Scene, durationMs: number, intensity: number): void {
  if (gameState.settings.reduceShake) return;
  scene.cameras.main.shake(durationMs, intensity);
}

export function squashStretch(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Components.Transform,
  scaleX: number,
  scaleY: number,
  durationMs = 150,
): void {
  scene.tweens.killTweensOf(target);
  target.setScale(scaleX, scaleY);
  scene.tweens.add({
    targets: target,
    scaleX: 1,
    scaleY: 1,
    duration: durationMs,
    ease: 'Back.easeOut',
  });
}

export function floatingText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  message: string,
  color = '#ffd166',
  fontSize = '13px',
): void {
  const txt = scene.add
    .text(x, y, message, {
      fontFamily: GAME.FONT,
      fontSize,
      fontStyle: 'bold',
      color,
      stroke: '#0d1117',
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(DEPTH.effects + 5);

  scene.tweens.add({
    targets: txt,
    y: y - 28,
    alpha: 0,
    duration: 620,
    ease: 'Cubic.easeOut',
    onComplete: () => txt.destroy(),
  });
}

export function spawnAfterimage(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  tint = 0x00f5d4,
): void {
  const ghost = scene.add
    .sprite(sprite.x, sprite.y, sprite.texture.key, sprite.frame.name)
    .setFlipX(sprite.flipX)
    .setTint(tint)
    .setAlpha(0.55)
    .setDepth(DEPTH.player - 1);

  scene.tweens.add({
    targets: ghost,
    alpha: 0,
    scaleX: 0.85,
    scaleY: 0.85,
    duration: 180,
    onComplete: () => ghost.destroy(),
  });
}
