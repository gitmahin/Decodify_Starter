import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Energy barrier linked to a PhaseSwitch (or Boss defeat when channel="boss").
 * Solid while closed; transparent and pass-through when open.
 */
export class PhaseGate extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private open = false;
  private offPhase?: () => void;
  private offBoss?: () => void;

  constructor(scene: GameScene, x: number, y: number, channel = 'a', startOpen = false) {
    super(scene, x, y, TEX.phaseGate);
    this.channel = channel;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 2);
    this.body.setSize(24, 32);
    this.body.setOffset(4, 0);
    scene.groups.gates.add(this);

    this.setOpen(startOpen);

    this.offPhase = bus.on('phase:toggled', ({ channel: ch, active }) => {
      if (ch === this.channel) this.setOpen(startOpen ? !active : active);
    });

    if (this.channel === 'boss') {
      this.offBoss = bus.on('boss:defeated', () => this.setOpen(true));
    }

    this.once('destroy', () => {
      this.offPhase?.();
      this.offBoss?.();
    });
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.body.enable = !this.open;
    this.setAlpha(this.open ? 0.16 : 0.95);
  }
}
