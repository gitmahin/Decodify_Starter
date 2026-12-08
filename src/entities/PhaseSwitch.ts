import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { shakeCamera } from '@/core/juice';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Interactive Phase Switch.
 *
 * By default latches open once activated so players cannot accidentally
 * re-lock a gate. When `repeatable` is true, it uses edge-detection so
 * standing on the switch never oscillates on and off.
 */
export class PhaseSwitch extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  readonly repeatable: boolean;
  private activeState = false;
  private lastOverlapAt = -1000;

  constructor(scene: GameScene, x: number, y: number, channel = 'a', repeatable = false) {
    super(scene, x, y, TEX.phaseSwitch, 0);
    this.channel = channel;
    this.repeatable = repeatable;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 6);
    scene.groups.switches.add(this);
  }

  get isActive(): boolean {
    return this.activeState;
  }

  toggle(time: number): boolean {
    const stillStandingOnSwitch = time - this.lastOverlapAt < 140;
    this.lastOverlapAt = time;
    if (stillStandingOnSwitch) return false;

    if (this.activeState && !this.repeatable) return false;

    this.activeState = !this.activeState;
    this.setFrame(this.activeState ? 1 : 0);
    audio.play('switch');
    shakeCamera(this.scene, 75, 0.003);
    bus.emit('phase:toggled', { channel: this.channel, active: this.activeState });
    return true;
  }
}
