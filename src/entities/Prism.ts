import { Coin } from '@/entities/Coin';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A rare Cipher Prism collectible worth 100 pts and tracked per level.
 */
export class Prism extends Coin {
  readonly isPrism = true;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTexture(TEX.prism);
    this.body.setSize(20, 20);
    this.body.setOffset(2, 2);

    scene.tweens.add({
      targets: this,
      angle: 360,
      duration: 3200,
      repeat: -1,
      ease: 'Linear',
    });
  }
}
