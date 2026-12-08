import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { audio } from '@/core/audio';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Unstable data-bridge: trembles when stepped on, dissolves after ~520ms,
 * and reforms after 2.8 seconds.
 */
export class CrumblePlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private homeX: number;
  private homeY: number;
  private crumbleState: 'solid' | 'shaking' | 'gone' = 'solid';

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y - 8, TEX.crumble);
    this.homeX = x;
    this.homeY = y - 8;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.crumblePlatforms.add(this);

    this.setDepth(DEPTH.platforms);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(32, 14);
    this.body.setOffset(0, 0);
  }

  triggerStep(): void {
    if (this.crumbleState !== 'solid') return;
    this.crumbleState = 'shaking';

    this.scene.tweens.add({
      targets: this,
      x: this.homeX + 2,
      duration: 45,
      yoyo: true,
      repeat: 10,
      onComplete: () => {
        if (!this.scene || !this.active) return;
        this.collapse();
      },
    });
  }

  private collapse(): void {
    this.crumbleState = 'gone';
    this.x = this.homeX;
    this.body.enable = false;
    audio.play('crumble');

    this.scene.tweens.add({
      targets: this,
      alpha: 0.12,
      y: this.homeY + 10,
      duration: 160,
    });

    this.scene.time.delayedCall(2800, () => {
      if (!this.scene || !this.active) return;
      this.x = this.homeX;
      this.y = this.homeY;
      this.alpha = 1;
      this.body.enable = true;
      this.crumbleState = 'solid';
    });
  }
}
