import Phaser from 'phaser';
import { forgeAiLevel } from '@/ai/decodifyAi';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { WORLDS, registerLevel, type World } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { LevelDef, ThemeName } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

const FORGE_THEMES: ThemeName[] = ['cyber', 'night', 'dusk', 'cave', 'frost', 'meadow'];

function formatMs(ms?: number): string {
  if (ms === undefined) return '';
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Level select across all Worlds + AI Forge Sector generator + `U` judge unlock shortcut.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private forging = false;
  private forgeStatusText!: Phaser.GameObjects.Text;
  private forgeSeed = 101;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.forging = false;

    const theme = resolveTheme('night');
    createBackground(this, theme, GAME.WIDTH);

    this.add
      .text(GAME.WIDTH / 2, 38, 'Choose a Sector', {
        fontFamily: GAME.FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0d1117',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 74, 'Clear each stage to unlock the next — or press U to unlock all', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5);

    // AI Forge button in the top-right corner
    new Button(this, GAME.WIDTH - 118, 52, 'AI Forge (G)', {
      width: 176,
      height: 38,
      primary: true,
      onClick: () => void this.launchAiForge(),
    });

    this.forgeStatusText = this.add
      .text(GAME.WIDTH - 118, 82, 'offline-safe procedural fallback', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5);

    WORLDS.forEach((world, worldIndex) => {
      const rowTop = 120 + worldIndex * 186;
      this.add
        .text(GAME.WIDTH / 2, rowTop, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, rowTop + 88);
      });
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 22,
        '← → ↑ ↓ select   ·   ENTER play   ·   1-6 quick play   ·   G AI Forge   ·   U unlock all   ·   ESC back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.move(-3));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(3));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-G', () => void this.launchAiForge());
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      audio.play('uiSelect');
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 244;
    const height = 142;
    const gap = 26;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);
    const themeColor = resolveTheme(level.theme).accent;

    const frame = this.add.rectangle(0, 0, width, height, 0x121b29, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const accentStrip = this.add
      .rectangle(0, -height / 2 + 4, width - 4, 5, themeColor, unlocked ? 0.9 : 0.3)
      .setOrigin(0.5);

    const number = this.add
      .text(-width / 2 + 12, -height / 2 + 14, `${level.id} · ${(level.theme ?? 'meadow').toUpperCase()}`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      })
      .setOrigin(0, 0);

    const name = this.add
      .text(0, -18, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const bestLabel = best
      ? `${best.coins}c · ◈${best.prisms ?? 0} · ${best.score}pts${best.bestTimeMs ? ` · ${formatMs(best.bestTimeMs)}` : ''}`
      : 'not cleared yet';

    const stats = this.add
      .text(0, 22, bestLabel, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 20, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#00f5d4' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, accentStrip, number, name, stats, badge]);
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
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1d2b40 : 0x121b29, 0.94);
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

  private async launchAiForge(): Promise<void> {
    if (this.forging) return;
    this.forging = true;
    audio.unlock();
    audio.play('uiSelect');

    this.forgeSeed = (this.forgeSeed + 17) % 999;
    const theme = FORGE_THEMES[this.forgeSeed % FORGE_THEMES.length];
    this.forgeStatusText.setText('Synthesizing sector...').setColor('#ffd166');

    const result = await forgeAiLevel(this.forgeSeed, theme);
    if (!this.sys || !this.sys.isActive()) return;

    this.forging = false;
    registerLevel(result.level);
    this.forgeStatusText.setText(result.note).setColor(result.source === 'ai' ? '#00f5d4' : '#7ef2d0');

    gameState.startRun(result.level.id);
    this.scene.start(SCENES.GAME, { levelId: result.level.id });
  }
}
