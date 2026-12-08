import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Ground Skeleton enemy (replaces Walker): patrols platforms, turns at walls
 * and ledges, matches the original 24x26 hitbox, and lobs snowballs at Rime.
 */
export class Skeleton extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.skeleton, 0);
    this.body.setSize(24, 26);
    this.body.setOffset(4, 6);
    this.speed = 62;
    this.play('skeleton-walk');
    scene.groups.enemies.add(this);
  }

  protected tick(time: number, _delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);

    const player = (this.scene as GameScene).player;
    if (player && Math.sign(player.x - this.x) === this.dir) {
      this.tryFireAtPlayer(time, 'snowball', 280, 80, 2400, -4);
    }
  }
}
