import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface FlyerOptions {
  dx?: number;
  dy?: number;
  speed?: number;
}

/**
 * Frost Bat / Ice Wisp Flyer (replaces Drone): hovers along an oscillating
 * path with the same 22x18 hitbox and fires aimed flares at Rime.
 */
export class Flyer extends Enemy {
  private anchorX: number;
  private anchorY: number;
  private rangeX: number;
  private rangeY: number;
  private phase = 0;

  constructor(scene: GameScene, x: number, y: number, options: FlyerOptions = {}) {
    super(scene, x, y, TEX.flyer, 0);
    this.anchorX = x;
    this.anchorY = y;
    this.rangeX = (options.dx ?? 4) * GAME.TILE_SIZE;
    this.rangeY = (options.dy ?? 0.6) * GAME.TILE_SIZE;
    this.speed = options.speed ?? 1.8;
    this.points = 150;

    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setSize(22, 18);
    this.body.setOffset(5, 8);
    this.play('flyer-flap');
  }

  protected tick(time: number, delta: number): void {
    this.phase += (delta / 1000) * this.speed;
    const targetX = this.anchorX + Math.sin(this.phase) * (this.rangeX / 2);
    const targetY = this.anchorY + Math.cos(this.phase * 1.6) * (this.rangeY / 2);

    const vx = (targetX - this.x) * 6;
    const vy = (targetY - this.y) * 6;
    this.setVelocity(vx, vy);
    this.setFlipX(vx > 0);

    this.tryFireAtPlayer(time, 'flare', 320, 220, 2300, 4);
  }
}
