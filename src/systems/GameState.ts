import { SETTINGS_KEY } from '@/config/game';
import { bus } from '@/core/EventBus';

export interface PlayerSettings {
  reduceShake: boolean;
  assistMode: boolean;
}

export interface CheckpointPos {
  levelId: string;
  x: number;
  y: number;
}

const COMBO_WINDOW_MS = 2200;
const MAX_LIVES = 3;

function loadSettings(): PlayerSettings {
  try {
    if (typeof localStorage === 'undefined') return { reduceShake: false, assistMode: false };
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { reduceShake: false, assistMode: false };
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    return {
      reduceShake: Boolean(parsed.reduceShake),
      assistMode: Boolean(parsed.assistMode),
    };
  } catch {
    return { reduceShake: false, assistMode: false };
  }
}

function saveSettings(settings: PlayerSettings): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Run state that must survive a scene restart: lives, coins, prisms, score,
 * combo, speedrun timer, checkpoints, and accessibility settings.
 */
class GameState {
  lives = MAX_LIVES;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Cipher Prisms collected in the current level. */
  levelPrisms = 0;
  /** Total prisms collected across the run. */
  prisms = 0;
  currentLevelId = '';

  /** Active combo streak and timestamp of last combo event. */
  combo = 0;
  private lastComboAt = 0;

  /** Checkpoint saved for the current level (cleared on new level or manual full restart). */
  checkpoint: CheckpointPos | null = null;

  /** Elapsed gameplay time in the current level (ms). */
  levelElapsedMs = 0;
  /** Deaths on the current level (used by adaptive AI hints). */
  deathsOnLevel = 0;

  settings: PlayerSettings = loadSettings();

  startRun(levelId: string): void {
    this.lives = MAX_LIVES;
    this.coins = 0;
    this.score = 0;
    this.prisms = 0;
    this.deathsOnLevel = 0;
    this.checkpoint = null;
    this.startLevel(levelId, true);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string, resetCheckpoint = false): void {
    const switchingLevel = this.currentLevelId !== levelId;
    if (switchingLevel) {
      this.deathsOnLevel = 0;
      this.checkpoint = null;
      this.levelElapsedMs = 0;
    } else if (resetCheckpoint) {
      this.checkpoint = null;
      this.levelElapsedMs = 0;
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelPrisms = 0;
    this.combo = 0;
    this.lastComboAt = 0;
  }

  setCheckpoint(levelId: string, x: number, y: number): boolean {
    if (
      this.checkpoint &&
      this.checkpoint.levelId === levelId &&
      Math.hypot(this.checkpoint.x - x, this.checkpoint.y - y) < 8
    ) {
      return false;
    }
    this.checkpoint = { levelId, x, y };
    bus.emit('checkpoint:activated', { x, y });
    return true;
  }

  clearCheckpoint(): void {
    this.checkpoint = null;
    this.levelElapsedMs = 0;
  }

  tickTime(deltaMs: number): void {
    this.levelElapsedMs += deltaMs;
    if (this.combo > 0 && Date.now() - this.lastComboAt > COMBO_WINDOW_MS) {
      this.combo = 0;
      bus.emit('score:changed', { score: this.score, combo: this.combo });
    }
  }

  addCoin(bonus = 0): number {
    this.coins += 1;
    this.levelCoins += 1;
    const total = this.addScore(10 + bonus, true);
    bus.emit('coins:changed', { coins: this.coins });
    return total;
  }

  addPrism(points = 100): number {
    this.prisms += 1;
    this.levelPrisms += 1;
    const total = this.addScore(points, true);
    bus.emit('prisms:changed', { prisms: this.prisms, levelPrisms: this.levelPrisms });
    return total;
  }

  addHeart(): boolean {
    if (this.lives >= MAX_LIVES) {
      this.addScore(150, false);
      return false;
    }
    this.lives = Math.min(MAX_LIVES, this.lives + 1);
    bus.emit('lives:changed', { lives: this.lives });
    return true;
  }

  addScore(points: number, extendCombo = false): number {
    if (extendCombo) {
      const now = Date.now();
      this.combo = now - this.lastComboAt <= COMBO_WINDOW_MS ? Math.min(8, this.combo + 1) : 1;
      this.lastComboAt = now;
    }
    const mult = extendCombo && this.combo > 1 ? 1 + (this.combo - 1) * 0.25 : 1;
    const awarded = Math.round(points * mult);
    this.score += awarded;
    bus.emit('score:changed', { score: this.score, combo: this.combo });
    return awarded;
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.deathsOnLevel += 1;
    this.combo = 0;
    if (this.settings.assistMode) {
      bus.emit('lives:changed', { lives: this.lives });
      return true;
    }
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  toggleReduceShake(): boolean {
    this.settings.reduceShake = !this.settings.reduceShake;
    saveSettings(this.settings);
    return this.settings.reduceShake;
  }

  toggleAssistMode(): boolean {
    this.settings.assistMode = !this.settings.assistMode;
    saveSettings(this.settings);
    return this.settings.assistMode;
  }

  reset(): void {
    this.lives = MAX_LIVES;
    this.coins = 0;
    this.score = 0;
    this.prisms = 0;
    this.levelCoins = 0;
    this.levelPrisms = 0;
    this.combo = 0;
    this.lastComboAt = 0;
    this.checkpoint = null;
    this.levelElapsedMs = 0;
    this.deathsOnLevel = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
