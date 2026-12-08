import Phaser from 'phaser';
import { LEVEL_COUNT, LEVEL_META, PIXEL_FONT } from '@/config/constants';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import { audio } from '@/core/audio';
import { BackgroundManager } from '@/core/BackgroundManager';
import { WORLDS } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

function formatMs(ms?: number): string {
  if (ms === undefined) return '--';
  return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Level select showing exactly LEVEL_COUNT (3) cards in one row:
 * Snow Forest, Frozen Castle, and Ice Cave (final boss).
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private bg?: BackgroundManager;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.bg = new BackgroundManager(this);
    this.bg.create(1);

    const levels = (WORLDS[0]?.levels ?? []).slice(0, LEVEL_COUNT);

    this.add
      .text(GAME.WIDTH / 2, 56, 'LEVEL SELECT', {
        fontFamily: PIXEL_FONT,
        fontSize: '32px',
        color: PALETTE_CSS.white,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 102, 'ONE-RUN CHALLENGE · COMPLETE ALL 3 STAGES IN ONE RUN', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.iceBlueLight,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    // Exactly 3 cards in one horizontal row
    levels.forEach((level, idx) => {
      this.createCard(level, idx, levels.length, 286);
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 32,
        'LEFT/RIGHT SELECT   ·   ENTER PLAY   ·   1-3 QUICK   ·   U UNLOCK ALL   ·   ESC TITLE',
        {
          fontFamily: PIXEL_FONT,
          fontSize: '8px',
          color: PALETTE_CSS.iceBlueLight,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(levels.map((l) => l.id));
      audio.play('uiSelect');
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-3])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });

    this.events.once('shutdown', () => {
      this.bg?.destroy();
      this.bg = undefined;
    });
  }

  private createCard(level: LevelDef, index: number, totalCards: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const meta = LEVEL_META[index];
    const title = meta?.name ?? level.name;
    const subtitle = meta?.subtitle ?? '';

    const width = 264;
    const height = 224;
    const gap = 24;
    const totalW = totalCards * width + (totalCards - 1) * gap;
    const x = GAME.WIDTH / 2 - totalW / 2 + width / 2 + index * (width + gap);

    const frame = this.add
      .rectangle(0, 0, width, height, PALETTE.navyDark, 0.94)
      .setOrigin(0.5);
    frame.setStrokeStyle(2, unlocked ? PALETTE.iceBlue : PALETTE.navyLight, 1);

    const topBar = this.add
      .rectangle(0, -height / 2 + 5, width - 4, 6, unlocked ? PALETTE.cyan : PALETTE.navyLight, 1)
      .setOrigin(0.5);

    const stageTag = this.add
      .text(0, -height / 2 + 28, `LEVEL ${index + 1}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: unlocked ? PALETTE_CSS.cyan : PALETTE_CSS.iceBlue,
      })
      .setOrigin(0.5);

    const nameText = this.add
      .text(0, -16, title.toUpperCase(), {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: unlocked ? PALETTE_CSS.white : PALETTE_CSS.iceBlueLight,
        align: 'center',
        lineSpacing: 8,
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);

    const subText = this.add
      .text(0, 26, subtitle, {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: unlocked ? PALETTE_CSS.iceBlueLight : PALETTE_CSS.iceBlueDark,
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const bestText = this.add
      .text(0, 56, unlocked ? `BEST ${formatMs(best?.bestTimeMs)}` : '', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: best?.bestTimeMs !== undefined ? PALETTE_CSS.white : PALETTE_CSS.iceBlueDark,
      })
      .setOrigin(0.5);

    const statusBadge = this.add
      .text(0, height / 2 - 26, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: unlocked ? PALETTE_CSS.cyan : PALETTE_CSS.dangerRed,
      })
      .setOrigin(0.5);

    const container = this.add
      .container(x, y, [frame, topBar, stageTag, nameText, subText, bestText, statusBadge])
      .setDepth(DEPTH.overlay);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      const borderColor = active
        ? card.locked
          ? PALETTE.dangerRed
          : PALETTE.cyan
        : card.locked
          ? PALETTE.navyLight
          : PALETTE.iceBlue;
      card.frame.setStrokeStyle(active ? 3 : 2, borderColor, 1);
      card.frame.setFillStyle(active ? PALETTE.navyMid : PALETTE.navyDark, 0.96);
    });
  }

  private move(delta: number): void {
    audio.unlock();
    audio.play('uiMove');
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    audio.unlock();
    if (card.locked) {
      audio.play('hurt');
      this.cameras.main.shake(120, 0.004);
      return;
    }

    audio.play('uiSelect');
    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
