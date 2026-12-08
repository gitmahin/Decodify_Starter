import Phaser from 'phaser';
import {
  BOSS_DEFAULT_NAME,
  BOSS_PARRY_PIPS,
  LEVEL_NAMES,
  MAX_PLAYER_MASKS,
  PIXEL_FONT,
} from '@/config/constants';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { PALETTE, PALETTE_CSS } from '@/config/palette';
import { bus } from '@/core/EventBus';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { HUD_TEX, ensureHudTextures } from '@/ui/HudTextures';
import { TouchControls } from '@/ui/TouchControls';

/**
 * Fixed-camera HUD scene driven by EventBus + Phaser Registry hooks.
 * Displays: 5 ice-crystal HP masks, Frost Cell counter, Parry cooldown indicator,
 * Boss parry bar (3 pips, boss fight only), DEFLECT popup, and hit vignette.
 */
export class HudScene extends Phaser.Scene {
  private masks: Phaser.GameObjects.Image[] = [];
  private maskBaseY = 26;
  private lastFullMasks: number = MAX_PLAYER_MASKS;
  private lastCrackedMasks = 0;

  private cellText!: Phaser.GameObjects.Text;
  private parryIcon!: Phaser.GameObjects.Image;
  private parryArc!: Phaser.GameObjects.Graphics;
  private parryLabel!: Phaser.GameObjects.Text;

  private timerText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private deflectText!: Phaser.GameObjects.Text;
  private vignette!: Phaser.GameObjects.Image;

  private bossContainer!: Phaser.GameObjects.Container;
  private bossLabel!: Phaser.GameObjects.Text;
  private bossPips: Phaser.GameObjects.Rectangle[] = [];

  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  // Cached registry values for polling external Rime/combat scripts
  private regHp?: number;
  private regMaxHp?: number;
  private regCells?: number;
  private regParryReady?: boolean;
  private regParryPct?: number;
  private regBossParries?: number;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const levelTitle = LEVEL_NAMES[this.levelId] ?? level?.name ?? this.levelId;

    ensureHudTextures(this);

    this.masks = [];
    this.bossPips = [];
    this.regHp = undefined;
    this.regMaxHp = undefined;
    this.regCells = undefined;
    this.regParryReady = undefined;
    this.regParryPct = undefined;
    this.regBossParries = undefined;

    // Subtle dark navy top strip (low contrast, keeps gameplay clear)
    this.add
      .rectangle(0, 0, GAME.WIDTH, 56, PALETTE.navyDeep, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 2);
    this.add
      .rectangle(0, 56, GAME.WIDTH, 2, PALETTE.iceBlueDark, 0.55)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    // 1. 5 Ice-Crystal Mask icons for HP
    for (let i = 0; i < MAX_PLAYER_MASKS; i++) {
      const mask = this.add
        .image(28 + i * 28, this.maskBaseY, HUD_TEX.maskFull)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);
      this.masks.push(mask);
    }

    // 2. Frost Cell counter (icon + number)
    this.add
      .image(190, 26, HUD_TEX.frostCell)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);
    this.cellText = this.add
      .text(208, 27, '0', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.white,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 2,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    // 3. Parry cooldown indicator (icon + arc)
    const parryX = 296;
    const parryY = 26;
    this.parryArc = this.add.graphics().setScrollFactor(0).setDepth(DEPTH.hud);
    this.parryIcon = this.add
      .image(parryX, parryY, HUD_TEX.parryIcon)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 1);
    this.parryLabel = this.add
      .text(parryX + 18, parryY + 1, 'R', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.cyan,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    // Level title + speedrun timer (center)
    this.add
      .text(GAME.WIDTH / 2, 16, levelTitle.toUpperCase(), {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.white,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.timerText = this.add
      .text(GAME.WIDTH / 2, 42, '00.00s', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.iceBlueLight,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    // Pause trigger (top-right)
    this.add
      .text(GAME.WIDTH - 24, 28, '||', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.iceBlueLight,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // 4. Boss fight only: boss parry bar with 3 pips (bottom-center above edge)
    this.createBossBar();

    // 5. Feedback: DEFLECT popup + red edge hit vignette
    this.deflectText = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 48, 'DEFLECT', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: PALETTE_CSS.cyan,
        stroke: PALETTE_CSS.navyDeep,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 6)
      .setAlpha(0);

    this.vignette = this.add
      .image(0, 0, HUD_TEX.vignette)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 8)
      .setAlpha(0);

    // Hint/checkpoint toast
    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 76, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.white,
        backgroundColor: PALETTE_CSS.navyDark,
        padding: { x: 12, y: 8 },
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 2)
      .setAlpha(0);

    this.refreshMasks(false);
    this.refreshCells();
    this.refreshParry();
    this.refreshBossBar();

    this.unsubscribers.push(
      bus.on('lives:changed', () => this.refreshMasks(true)),
      bus.on('hp:changed', ({ hp, maxHp }) => {
        this.regHp = hp;
        this.regMaxHp = maxHp;
        this.refreshMasks(true);
      }),
      bus.on('player:damaged', () => {
        this.flashHitVignette();
        this.refreshMasks(true);
      }),
      bus.on('coins:changed', () => this.refreshCells()),
      bus.on('cells:changed', () => this.refreshCells()),
      bus.on('parry:changed', ({ ready, cooldownPct }) => {
        gameState.parryReady = ready;
        if (cooldownPct !== undefined) gameState.parryCooldownPct = cooldownPct;
        this.refreshParry();
      }),
      bus.on('parry:success', () => this.showDeflect()),
      bus.on('boss:started', ({ name, maxParries }) => {
        gameState.bossActive = true;
        gameState.bossName = name;
        gameState.bossMaxParries = maxParries ?? BOSS_PARRY_PIPS;
        this.refreshBossBar();
      }),
      bus.on('boss:parry', ({ parries, maxParries }) => {
        gameState.bossActive = true;
        gameState.bossParries = parries;
        gameState.bossMaxParries = maxParries;
        this.refreshBossBar();
      }),
      bus.on('boss:hit', ({ hp, maxHp, name }) => {
        gameState.bossActive = true;
        gameState.bossName = name || BOSS_DEFAULT_NAME;
        // Mirror boss hits onto the 3-pip bar if Rime parry hook isn't driving it directly
        const filled = Math.round(((maxHp - hp) / Math.max(1, maxHp)) * BOSS_PARRY_PIPS);
        gameState.bossParries = Math.max(gameState.bossParries, filled);
        this.refreshBossBar();
      }),
      bus.on('boss:defeated', () => {
        gameState.bossParries = gameState.bossMaxParries;
        gameState.markBossDefeated();
        this.refreshBossBar(true);
      }),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
        else this.toast.setAlpha(0);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(350, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    const secs = (gameState.levelElapsedMs / 1000).toFixed(2);
    this.timerText.setText(`${secs.padStart(5, '0')}s`);
    this.pollRegistryHooks();
  }

  /* --------------------------------------------------- registry bridge */

  private pollRegistryHooks(): void {
    const hp = this.registry.get('playerHp') as number | undefined;
    const maxHp = this.registry.get('playerMaxHp') as number | undefined;
    if (typeof hp === 'number' && (hp !== this.regHp || maxHp !== this.regMaxHp)) {
      const dropped = this.regHp !== undefined && hp < this.regHp;
      this.regHp = hp;
      this.regMaxHp = maxHp ?? MAX_PLAYER_MASKS;
      this.refreshMasks(true);
      if (dropped) this.flashHitVignette();
    }

    const cells = this.registry.get('frostCells') as number | undefined;
    if (typeof cells === 'number' && cells !== this.regCells) {
      this.regCells = cells;
      gameState.frostCells = cells;
      this.refreshCells();
    }

    const parryReady = this.registry.get('parryReady') as boolean | undefined;
    const parryPct = this.registry.get('parryCooldownPct') as number | undefined;
    if (
      (typeof parryReady === 'boolean' && parryReady !== this.regParryReady) ||
      (typeof parryPct === 'number' && parryPct !== this.regParryPct)
    ) {
      this.regParryReady = parryReady;
      this.regParryPct = parryPct;
      if (typeof parryReady === 'boolean') gameState.parryReady = parryReady;
      if (typeof parryPct === 'number') gameState.parryCooldownPct = parryPct;
      this.refreshParry();
    }

    const bossParries = this.registry.get('bossParries') as number | undefined;
    if (typeof bossParries === 'number' && bossParries !== this.regBossParries) {
      this.regBossParries = bossParries;
      gameState.bossParries = bossParries;
      this.refreshBossBar();
    }
  }

  /* --------------------------------------------------------- HUD pieces */

  private computeMaskCounts(): { full: number; cracked: number } {
    if (gameState.settings.assistMode) {
      return { full: MAX_PLAYER_MASKS, cracked: 0 };
    }

    if (typeof this.regHp === 'number') {
      const maxHp = Math.max(1, this.regMaxHp ?? MAX_PLAYER_MASKS);
      const scaled = Math.round((Math.max(0, this.regHp) / maxHp) * MAX_PLAYER_MASKS);
      return { full: Phaser.Math.Clamp(scaled, 0, MAX_PLAYER_MASKS), cracked: 0 };
    }

    // Map existing 3-life GameState onto 5 masks with visible cracking on damage
    switch (gameState.lives) {
      case 3:
        return { full: 5, cracked: 0 };
      case 2:
        return { full: 3, cracked: 1 };
      case 1:
        return { full: 1, cracked: 1 };
      default:
        return { full: 0, cracked: 0 };
    }
  }

  private refreshMasks(animateDamage: boolean): void {
    const { full, cracked } = this.computeMaskCounts();
    const tookDamage = full < this.lastFullMasks || (full === this.lastFullMasks && cracked > this.lastCrackedMasks);

    this.masks.forEach((mask, idx) => {
      const wasIntact = idx < this.lastFullMasks;
      let targetTex: string = HUD_TEX.maskShattered;
      if (idx < full) targetTex = HUD_TEX.maskFull;
      else if (idx < full + cracked) targetTex = HUD_TEX.maskCracked;

      if (animateDamage && tookDamage && wasIntact && targetTex !== HUD_TEX.maskFull) {
        mask.setTexture(HUD_TEX.maskCracked);
        this.tweens.killTweensOf(mask);
        mask.setY(this.maskBaseY);
        this.tweens.add({
          targets: mask,
          y: this.maskBaseY + 3,
          duration: 55,
          yoyo: true,
          repeat: 1,
          onComplete: () => {
            if (mask.active) mask.setTexture(targetTex);
          },
        });
      } else {
        mask.setTexture(targetTex);
      }
    });

    this.lastFullMasks = full;
    this.lastCrackedMasks = cracked;
  }

  private refreshCells(): void {
    const count = this.regCells ?? gameState.frostCells;
    this.cellText.setText(`${count}`);
  }

  private refreshParry(): void {
    const ready = gameState.parryReady;
    const pct = ready ? 1 : Phaser.Math.Clamp(gameState.parryCooldownPct, 0, 1);

    this.parryIcon.setAlpha(ready ? 1 : 0.35);
    this.parryIcon.setTint(ready ? PALETTE.cyan : PALETTE.iceBlueDark);
    this.parryLabel.setColor(ready ? PALETTE_CSS.cyan : PALETTE_CSS.iceBlueDark);

    this.parryArc.clear();
    const cx = 296;
    const cy = 26;
    this.parryArc.lineStyle(2, PALETTE.navyLight, 0.9);
    this.parryArc.strokeCircle(cx, cy, 14);

    if (pct > 0) {
      const start = -Math.PI / 2;
      const end = start + Math.PI * 2 * pct;
      this.parryArc.lineStyle(2, ready ? PALETTE.cyan : PALETTE.iceBlue, ready ? 1 : 0.65);
      this.parryArc.beginPath();
      this.parryArc.arc(cx, cy, 14, start, end, false);
      this.parryArc.strokePath();
    }
  }

  private createBossBar(): void {
    this.bossContainer = this.add
      .container(GAME.WIDTH / 2, GAME.HEIGHT - 28)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    const frame = this.add
      .rectangle(0, 0, 232, 32, PALETTE.navyDeep, 0.85)
      .setStrokeStyle(2, PALETTE.dangerRed, 0.9);

    this.bossLabel = this.add
      .text(0, -8, BOSS_DEFAULT_NAME.toUpperCase(), {
        fontFamily: PIXEL_FONT,
        fontSize: '8px',
        color: PALETTE_CSS.white,
      })
      .setOrigin(0.5);

    this.bossContainer.add([frame, this.bossLabel]);

    for (let i = 0; i < BOSS_PARRY_PIPS; i++) {
      const pipX = (i - 1) * 44;
      const pip = this.add
        .rectangle(pipX, 7, 34, 8, PALETTE.navyMid, 1)
        .setStrokeStyle(1, PALETTE.iceBlueLight, 0.8);
      this.bossPips.push(pip);
      this.bossContainer.add(pip);
    }

    this.bossContainer.setVisible(false);
  }

  private refreshBossBar(keepBriefly = false): void {
    if (!gameState.bossActive && !keepBriefly) {
      this.bossContainer.setVisible(false);
      return;
    }

    this.bossContainer.setVisible(true);
    this.bossLabel.setText(gameState.bossName.toUpperCase());

    this.bossPips.forEach((pip, idx) => {
      const filled = idx < gameState.bossParries;
      pip.setFillStyle(filled ? PALETTE.dangerRed : PALETTE.navyMid, 1);
      pip.setStrokeStyle(1, filled ? PALETTE.white : PALETTE.iceBlueLight, filled ? 1 : 0.7);
    });

    if (keepBriefly) {
      this.time.delayedCall(900, () => {
        if (this.bossContainer.active && !gameState.bossActive) {
          this.bossContainer.setVisible(false);
        }
      });
    }
  }

  /* ----------------------------------------------------------- feedback */

  private showDeflect(): void {
    this.tweens.killTweensOf(this.deflectText);
    this.deflectText.setPosition(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 44);
    this.deflectText.setScale(0.85).setAlpha(1);

    this.tweens.add({
      targets: this.deflectText,
      y: GAME.HEIGHT / 2 - 64,
      scale: 1.15,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
    });
  }

  private flashHitVignette(): void {
    this.tweens.killTweensOf(this.vignette);
    this.vignette.setAlpha(0.75);
    this.tweens.add({
      targets: this.vignette,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
    });
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          if (!this.toast.active) return;
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
