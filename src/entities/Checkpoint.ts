import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Glowing cyber-beacon checkpoint. Touching it saves your respawn position
 * for the current level so losing a life brings you back here.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly respawnX: number;
  readonly respawnY: number;
  private activated = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2, TEX.checkpoint, 0);
    this.setOrigin(0.5, 1);
    this.respawnX = x;
    this.respawnY = y - 4;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(24, 44);
    this.body.setOffset(4, 4);
    scene.groups.checkpoints.add(this);

    const cp = gameState.checkpoint;
    if (
      cp &&
      cp.levelId === scene.levelDef.id &&
      Math.hypot(cp.x - this.respawnX, cp.y - this.respawnY) < 10
    ) {
      this.activated = true;
      this.setFrame(1);
    }
  }

  get isActivated(): boolean {
    return this.activated;
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setFrame(1);
    this.scene.tweens.add({
      targets: this,
      scaleY: 1.18,
      duration: 130,
      yoyo: true,
      ease: 'Back.easeOut',
    });
    return true;
  }
}
