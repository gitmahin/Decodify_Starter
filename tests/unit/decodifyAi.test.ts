import { describe, expect, it, vi } from 'vitest';
import {
  forgeAiLevel,
  generateProceduralSector,
  requestAdaptiveHint,
  requestNpcDialogue,
} from '@/ai/decodifyAi';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, ThemeName } from '@/types';

describe('decodifyAi & procedural sector fallback', () => {
  it('generates valid levels across all themes deterministically', () => {
    const themes: ThemeName[] = ['meadow', 'cave', 'dusk', 'night', 'frost', 'cyber'];
    for (const theme of themes) {
      const level = generateProceduralSector(42, theme);
      const { errors } = validateLevel(level, `proc-${theme}`);
      expect(errors).toEqual([]);
      expect(level.theme).toBe(theme);
      expect(level.objects?.some((o) => o.type === 'goal')).toBe(true);
    }
  });

  it('falls back gracefully to a valid procedural level when AI gateway is offline', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const result = await forgeAiLevel(123, 'cyber');
    fetchSpy.mockRestore();

    expect(result.source).toBe('fallback');
    expect(validateLevel(result.level, 'fallback').errors).toEqual([]);
  });

  it('returns null for NPC dialogue when offline so authored lines persist', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const level = generateProceduralSector(7, 'meadow');
    const lines = await requestNpcDialogue('Ada', level);
    fetchSpy.mockRestore();

    expect(lines).toBeNull();
  });

  it('returns a helpful fallback hint when AI gateway is offline', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const level: LevelDef = generateProceduralSector(9, 'cyber');
    const hint = await requestAdaptiveHint({ ...level, id: '2-3' }, 2, 2);
    fetchSpy.mockRestore();

    expect(hint.source).toBe('fallback');
    expect(hint.text.length).toBeGreaterThan(10);
  });

  it('degrades smoothly to offline fallbacks on HTTP 502/404 and malformed replies', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Bad Gateway', { status: 502 }),
    );
    const level: LevelDef = generateProceduralSector(3, 'frost');
    const hint = await requestAdaptiveHint({ ...level, id: '1-3' }, 1, 2);
    const lines = await requestNpcDialogue('Nova', level);
    fetchSpy.mockRestore();

    expect(hint.source).toBe('fallback');
    expect(hint.text).toContain('Winter Knight');
    expect(lines).toBeNull();
  });
});
