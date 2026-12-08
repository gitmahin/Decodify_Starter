import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

function computeGrade(data: RunResult): { grade: string; color: string } {
  const prisms = data.prisms ?? 0;
  const secs = (data.timeMs ?? 99999) / 1000;
  if (prisms >= 3 && data.lives >= 3 && secs <= 45) return { grade: 'S', color: '#00f5d4' };
  if (prisms >= 2 || (data.lives >= 2 && secs <= 60)) return { grade: 'A', color: '#ffd166' };
  if (data.lives >= 1) return { grade: 'B', color: '#93c5fd' };
  return { grade: 'C', color: '#cbd5e1' };
}

/** End-of-level / game-over screen with Rank Grade and speedrun timer. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x0d211b : 0x261219, 0.94)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(GAME.WIDTH / 2, 92, complete ? 'SECTOR DECODED' : 'SIGNAL LOST', {
        fontFamily: GAME.FONT,
        fontSize: '50px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 142, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const timeStr = data.timeMs !== undefined ? `${(data.timeMs / 1000).toFixed(2)}s` : '--';
    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          `Prisms found      ◈ ${data.prisms ?? 0}`,
          `Score             ${data.score}`,
          `Clear time        ${timeStr}`,
          `Lives remaining   ${data.lives}`,
        ]
      : [`Coins collected   ${data.coins}`, `Score             ${data.score}`];

    this.add
      .text(complete ? GAME.WIDTH / 2 - 48 : GAME.WIDTH / 2, 192, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#dbe7ff',
        align: complete ? 'left' : 'center',
        lineSpacing: 7,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete) {
      const { grade, color } = computeGrade(data);
      this.add
        .text(GAME.WIDTH / 2 + 150, 240, grade, {
          fontFamily: GAME.FONT,
          fontSize: '72px',
          fontStyle: 'bold',
          color,
          stroke: '#0b1220',
          strokeThickness: 8,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);

      this.add
        .text(GAME.WIDTH / 2 + 150, 286, 'RANK', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#9fb4cc',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && best) {
      const bestTimeStr = best.bestTimeMs !== undefined ? `  ·  ${(best.bestTimeMs / 1000).toFixed(2)}s` : '';
      this.add
        .text(
          GAME.WIDTH / 2,
          334,
          `${data.isNewBest ? '★ NEW BEST!  ' : 'best  '}${best.coins} coins  ·  ◈${best.prisms ?? 0}  ·  ${best.score} pts${bestTimeStr}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: data.isNewBest ? '#ffd166' : '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 396, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 454, 'Retry this level', { onClick: () => this.retry() });
    } else {
      new Button(
        this,
        GAME.WIDTH / 2,
        396,
        complete ? 'Back to level select' : 'Try again',
        {
          primary: !complete,
          onClick: () => (complete ? this.toSelect() : this.retry()),
        },
      );
      new Button(this, GAME.WIDTH / 2, 454, 'Level select', { onClick: () => this.toSelect() });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 22,
        complete && next
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      audio.play('uiSelect');
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId, true);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
