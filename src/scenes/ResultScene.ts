import Phaser from 'phaser';
import { LEVEL_COUNT, LEVEL_META, PIXEL_FONT } from '@/config/constants';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { getLevel, levelNumber, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/**
 * End-of-level / game-over screen showing kills, parry count, Frost Cells,
 * clear time, and deaths. Shows Next Level after Levels 1 & 2; ends with
 * "Winter Knight defeated" + "Back to Title" after Level 3.
 */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const levelIdx = Math.max(0, levelNumber(data.levelId) - 1);
    const isFinalLevel = levelIdx >= LEVEL_COUNT - 1 || data.levelId === '1-3';
    const next = !isFinalLevel ? nextLevel(data.levelId) : undefined;
    const levelTitle = LEVEL_META[levelIdx]?.name ?? getLevel(data.levelId)?.name ?? data.levelId;

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, PALETTE.navyDeep, 0.96)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    const panel = this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 540, 420, PALETTE.navyDark, 0.95)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);
    panel.setStrokeStyle(2, complete ? PALETTE.cyan : PALETTE.dangerRed, 1);

    this.add
      .text(GAME.WIDTH / 2, 92, complete ? 'STAGE CLEAR' : 'FALLEN', {
        fontFamily: PIXEL_FONT,
        fontSize: '32px',
        color: complete ? PALETTE_CSS.cyan : PALETTE_CSS.dangerRed,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 134, levelTitle.toUpperCase(), {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.white,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (complete && isFinalLevel && data.bossDefeated) {
      this.add
        .text(GAME.WIDTH / 2, 166, 'Winter Knight defeated', {
          fontFamily: PIXEL_FONT,
          fontSize: '16px',
          color: PALETTE_CSS.cyan,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    } else if (!complete) {
      this.add
        .text(GAME.WIDTH / 2, 166, 'ONE RUN · RESTART FROM LEVEL 1', {
          fontFamily: PIXEL_FONT,
          fontSize: '8px',
          color: PALETTE_CSS.iceBlueLight,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const timeStr = data.timeMs !== undefined ? `${(data.timeMs / 1000).toFixed(2)}s` : '--';
    const kills = data.kills ?? gameState.kills;
    const parries = data.parryCount ?? gameState.parryCount;
    const cells = data.frostCells ?? gameState.frostCells;
    const hits = data.deaths ?? gameState.deathsOnLevel;

    const rows = [
      `KILLS          ${kills}`,
      `PARRY COUNT    ${parries}`,
      `FROST CELLS    ${cells}`,
      `TIME           ${timeStr}`,
      `HITS TAKEN     ${hits}`,
    ];

    this.add
      .text(GAME.WIDTH / 2, 200, rows.join('\n'), {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.white,
        align: 'left',
        lineSpacing: 12,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 376, 'Next Level', {
        width: 288,
        height: 44,
        fontSize: '16px',
        primary: true,
        onClick: () => this.startNext(next.id),
      }).setDepth(DEPTH.overlay);

      new Button(this, GAME.WIDTH / 2, 432, 'Back to Title', {
        width: 288,
        height: 44,
        fontSize: '16px',
        onClick: () => this.toTitle(),
      }).setDepth(DEPTH.overlay);
    } else if (complete) {
      // Final Level 3: NO "Next Level" button
      new Button(this, GAME.WIDTH / 2, 396, 'Back to Title', {
        width: 288,
        height: 48,
        fontSize: '16px',
        primary: true,
        onClick: () => this.toTitle(),
      }).setDepth(DEPTH.overlay);
    } else {
      new Button(this, GAME.WIDTH / 2, 376, 'Restart Run', {
        width: 288,
        height: 44,
        fontSize: '16px',
        primary: true,
        onClick: () => this.retryFromStart(),
      }).setDepth(DEPTH.overlay);

      new Button(this, GAME.WIDTH / 2, 432, 'Back to Title', {
        width: 288,
        height: 44,
        fontSize: '16px',
        onClick: () => this.toTitle(),
      }).setDepth(DEPTH.overlay);
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 26,
        complete && next
          ? 'ENTER NEXT LEVEL   ·   R RESTART RUN   ·   U LEVEL SELECT   ·   ESC TITLE'
          : 'ENTER RESTART RUN   ·   R RESTART RUN   ·   U LEVEL SELECT   ·   ESC TITLE',
        {
          fontFamily: PIXEL_FONT,
          fontSize: '8px',
          color: PALETTE_CSS.iceBlueLight,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      audio.play('uiSelect');
      if (complete && next) this.startNext(next.id);
      else if (complete) this.toTitle();
      else this.retryFromStart();
    });
    this.input.keyboard?.on('keydown-R', () => this.retryFromStart());
    this.input.keyboard?.on('keydown-U', () => this.toSelect());
    this.input.keyboard?.on('keydown-ESC', () => this.toTitle());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId, true);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retryFromStart(): void {
    const firstId = '1-1';
    save.lockToFirstLevel();
    gameState.startRun(firstId);
    this.scene.start(SCENES.GAME, { levelId: firstId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private toTitle(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.TITLE);
  }
}
