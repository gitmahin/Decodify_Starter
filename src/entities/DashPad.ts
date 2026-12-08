import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export type DashPadDir = 'right' | 'left' | 'up';

/**
 * Directional booster pad that rockets the player and refreshes air abilities.
 */
export class DashPad extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly dir: DashPadDir;
  private cooldownUntil = 0;

  constructor(scene: GameScene, x: number, y: number, dir: DashPadDir = 'right') {
    super(scene, x, y + 4, TEX.dashPad);
    this.dir = dir;

    if (dir === 'left') this.setFlipX(true);
    else if (dir === 'up') this.setAngle(-90);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.hazards);
    this.body.setSize(28, 18);
    this.body.setOffset(2, 4);
    scene.groups.dashPads.add(this);
  }

  canTrigger(time: number): boolean {
    return time >= this.cooldownUntil;
  }

  trigger(time: number): void {
    this.cooldownUntil = time + 260;
    this.scene.tweens.add({
      targets: this,
      scaleX: 1.25,
      scaleY: 0.75,
      duration: 90,
      yoyo: true,
    });
  }
}
