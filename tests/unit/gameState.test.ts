import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';

describe('GameState', () => {
  beforeEach(() => {
    gameState.reset();
    if (gameState.settings.assistMode) gameState.toggleAssistMode();
    if (gameState.settings.reduceShake) gameState.toggleReduceShake();
  });

  it('tracks coins, prisms, and combo multipliers', () => {
    gameState.startRun('1-1');
    expect(gameState.addCoin()).toBe(10);
    expect(gameState.addCoin()).toBe(13); // 10 * 1.25 rounded = 13 at combo 2
    expect(gameState.addPrism(100)).toBe(150); // 100 * 1.5 at combo 3
    expect(gameState.coins).toBe(2);
    expect(gameState.levelPrisms).toBe(1);
    expect(gameState.score).toBe(173);
  });

  it('stores and clears checkpoints per level', () => {
    gameState.startRun('1-2');
    expect(gameState.setCheckpoint('1-2', 320, 400)).toBe(true);
    expect(gameState.setCheckpoint('1-2', 320, 400)).toBe(false); // duplicate nearby ignored
    expect(gameState.checkpoint).toEqual({ levelId: '1-2', x: 320, y: 400 });

    gameState.startLevel('1-3');
    expect(gameState.checkpoint).toBeNull();
  });

  it('supports assist mode infinite lives and heart healing', () => {
    gameState.startRun('1-1');
    expect(gameState.loseLife()).toBe(true);
    expect(gameState.lives).toBe(2);
    expect(gameState.addHeart()).toBe(true);
    expect(gameState.lives).toBe(3);
    expect(gameState.addHeart()).toBe(false); // already full -> bonus score
    expect(gameState.score).toBe(150);

    gameState.toggleAssistMode();
    expect(gameState.loseLife()).toBe(true);
    expect(gameState.lives).toBe(3);
  });
});
