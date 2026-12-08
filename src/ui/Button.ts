import Phaser from 'phaser';
import { PIXEL_FONT } from '@/config/constants';
import { PALETTE, PALETTE_CSS } from '@/config/palette';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: '8px' | '16px';
  primary?: boolean;
  onClick: () => void;
}

/**
 * Pixel-style blue menu button with crisp border, bevel highlight,
 * hover highlight, and press-down feedback using the strict 5-family palette.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private topBevel: Phaser.GameObjects.Rectangle;
  private bottomBevel: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;

  private normalFill: number;
  private hoverFill: number;
  private pressFill: number;
  private normalBorder: number;
  private hoverBorder: number;
  private isSelected = false;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 288;
    const height = options.height ?? 48;
    const fontSize = options.fontSize ?? '16px';

    this.normalFill = options.primary ? PALETTE.iceBlueDark : PALETTE.navyMid;
    this.hoverFill = options.primary ? PALETTE.iceBlue : PALETTE.navyLight;
    this.pressFill = PALETTE.navyDark;
    this.normalBorder = options.primary ? PALETTE.cyan : PALETTE.iceBlue;
    this.hoverBorder = PALETTE.white;

    this.bg = scene.add.rectangle(0, 0, width, height, this.normalFill, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(2, this.normalBorder, 1);

    this.topBevel = scene.add
      .rectangle(0, -height / 2 + 3, width - 4, 2, PALETTE.iceBlueLight, options.primary ? 0.55 : 0.25)
      .setOrigin(0.5);
    this.bottomBevel = scene.add
      .rectangle(0, height / 2 - 3, width - 4, 2, PALETTE.navyDeep, 0.7)
      .setOrigin(0.5);

    this.labelText = scene.add
      .text(0, 1, label, {
        fontFamily: PIXEL_FONT,
        fontSize,
        color: PALETTE_CSS.white,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    this.add([this.bg, this.topBevel, this.bottomBevel, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.applyVisual('hover'));
    this.on('pointerout', () => this.applyVisual(this.isSelected ? 'hover' : 'normal'));
    this.on('pointerdown', () => {
      this.applyVisual('press');
    });
    this.on('pointerup', () => {
      this.applyVisual('hover');
      options.onClick();
    });

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.isSelected = selected;
    this.applyVisual(selected ? 'hover' : 'normal');
  }

  private applyVisual(state: 'normal' | 'hover' | 'press'): void {
    if (state === 'press') {
      this.bg.setFillStyle(this.pressFill);
      this.bg.setStrokeStyle(2, PALETTE.cyan, 1);
      this.labelText.setY(3);
      return;
    }
    this.labelText.setY(1);
    if (state === 'hover') {
      this.bg.setFillStyle(this.hoverFill);
      this.bg.setStrokeStyle(2, this.hoverBorder, 1);
      return;
    }
    this.bg.setFillStyle(this.normalFill);
    this.bg.setStrokeStyle(2, this.normalBorder, 1);
  }
}
