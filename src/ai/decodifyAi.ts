import { ask, askJson, askLines } from '@/ai/client';
import { bus } from '@/core/EventBus';
import { seededRandom } from '@/utils/math';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';

export interface AiForgeResult {
  level: LevelDef;
  source: 'ai' | 'fallback';
  note: string;
}

export interface AiHintResult {
  text: string;
  source: 'ai' | 'fallback';
}

let aiSessionActive = false;

/**
 * True when an AI key is configured or a previous AI call succeeded in this
 * session. Prevents spurious 502/404 browser console errors during pure-offline play.
 */
export function shouldAutoEnrichNpc(): boolean {
  const key: unknown = import.meta.env?.VITE_AI_API_KEY;
  if (typeof key === 'string' && key.trim().length > 0) return true;
  return aiSessionActive;
}

export function markAiSession(active: boolean): void {
  aiSessionActive = active;
}

const FALLBACK_HINTS: Record<string, string> = {
  '1-1': 'Hold Jump longer for full height, and slash or stomp Skeletons!',
  '1-2': 'Springs launch you high — press SHIFT mid-air to dash across wide gaps.',
  '1-3': 'Defeat the Winter Knight (3 hits!) in the Ice Cave to unlock the final exit!',
  '2-1': 'Crumbling bridges fall after half a second. Chain double-jumps past Flyers!',
  '2-2': 'Dash Pads refill your air-dash and double-jump automatically!',
  '2-3': 'Stomp or parry the Winter Knight 3 times to unlock the Core Gate!',
};

/**
 * Guaranteed-valid deterministic procedural level generator.
 * Used as the offline fallback for AI Level Forge so gameplay never stalls.
 */
export function generateProceduralSector(seed: number, theme: ThemeName = 'cyber'): LevelDef {
  const rand = seededRandom(seed);
  const width = 52;
  const height = 16;

  const grid: string[][] = Array.from({ length: height }, () => Array(width).fill('.'));
  const objects: SpawnSpec[] = [];

  // Starting safe ledge
  for (let x = 0; x < 9; x++) {
    grid[14][x] = '#';
    grid[15][x] = '#';
  }

  let curX = 9;
  let curY = 14;

  // Build procedural chunks across the level
  while (curX < width - 10) {
    const gap = 2 + Math.floor(rand() * 3); // 2..4 tiles gap (safely clearable with jump/dash)
    curX += gap;

    const deltaY = Math.floor(rand() * 3) - 1; // -1, 0, or +1
    curY = Math.max(10, Math.min(14, curY + deltaY));
    const platLen = 6 + Math.floor(rand() * 5);

    for (let x = curX; x < Math.min(width - 8, curX + platLen); x++) {
      grid[curY][x] = '#';
      for (let fy = curY + 1; fy < height; fy++) grid[fy][x] = '#';
    }

    const mid = curX + Math.floor(platLen / 2);
    if (platLen >= 7 && rand() > 0.4) {
      // Elevated oneway + coins or prism
      for (let ox = mid - 2; ox <= mid + 1; ox++) {
        if (ox > 0 && ox < width - 8) grid[curY - 3][ox] = '=';
      }
      objects.push({ type: 'coin', x: mid - 1, y: curY - 4 });
      objects.push({ type: 'coin', x: mid, y: curY - 4 });
      if (rand() > 0.55) {
        objects.push({ type: 'prism', x: mid + 1, y: curY - 4 });
      }
    } else {
      objects.push({ type: 'coin', x: mid - 1, y: curY - 1 });
      objects.push({ type: 'coin', x: mid, y: curY - 1 });
    }

    // Add either a spring, spike, skeleton, or flyer
    const roll = rand();
    if (roll < 0.28 && platLen >= 7) {
      grid[curY - 1][curX + 1] = 'S';
    } else if (roll < 0.55 && platLen >= 7) {
      objects.push({ type: 'enemy.skeleton', x: mid, y: curY - 1 });
    } else if (roll < 0.78) {
      objects.push({ type: 'enemy.flyer', x: mid, y: curY - 3, dx: 3, dy: 0.6 });
    }

    // Place a midpoint checkpoint around the middle
    if (curX >= 22 && curX <= 30 && !objects.some((o) => o.type === 'checkpoint')) {
      objects.push({ type: 'checkpoint', x: curX + 1, y: curY - 1 });
    }

    curX += platLen;
  }

  // Final safe goal platform
  for (let x = width - 9; x < width; x++) {
    grid[14][x] = '#';
    grid[15][x] = '#';
  }

  objects.push({
    type: 'npc.keeper',
    x: 5,
    y: 13,
    name: 'Forge-Bot',
    lines: [
      `Sector #${seed} synthesized!`,
      'Press SHIFT to air-dash over wide gaps.',
      'Reach the beacon at the end to clear this sector.',
    ],
  });
  objects.push({ type: 'prism', x: width - 6, y: 11 });
  objects.push({ type: 'goal', x: width - 3, y: 13 });

  return {
    id: 'ai-sector',
    world: 2,
    name: `Synth Sector #${seed}`,
    theme,
    playerStart: { x: 2, y: 12 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      S: 'spring',
    },
    map: grid.map((row) => row.join('')),
    objects,
    hint: `Procedural Sector #${seed}: Air-dash (SHIFT) & double-jump to reach the goal!`,
  };
}

const LEVEL_FORGE_SYSTEM = `You design 2D platformer levels for Decodify. Return one valid JSON object only.
Schema:
{
  "id": "ai-sector",
  "world": 2,
  "name": string,
  "theme": "meadow" | "cave" | "dusk" | "night" | "frost" | "cyber",
  "playerStart": { "x": 2, "y": 12 },
  "legend": { "#": "solid", "=": "oneway", "^": "spike", "S": "spring" },
  "map": string[], // exactly 16 rows, each exactly 48 characters wide
  "objects": [
    { "type": "goal", "x": 45, "y": 13 },
    { "type": "coin" | "prism" | "checkpoint" | "enemy.skeleton" | "enemy.flyer" | "npc.keeper", "x": number, "y": number }
  ],
  "hint": string
}
Rules:
- Use '.' for empty space. Every other character must be in "legend".
- Row 14 and 15 should have solid '#' ground at start (x 0..7) and end (x 41..47) so playerStart (2,12) and goal (45,13) rest on solid ground.
- Include exactly 1 "goal", 6-10 "coin", 1-2 "prism", 1 "checkpoint", and 2-4 enemies.
- All gaps must be <= 5 tiles wide so they are jumpable.
- Coordinates are tile indices (x: 0..47, y: 0..15). No markdown.`;

/**
 * Forges a new playable level via the AI gateway, retrying once with validator
 * feedback on schema errors, and falling back seamlessly to procedural gen offline.
 */
export async function forgeAiLevel(seed: number, theme: ThemeName): Promise<AiForgeResult> {
  const guard = (value: unknown): value is LevelDef =>
    validateLevel(value, 'ai-forge').errors.length === 0;

  const basePrompt = `Design a fun ${theme}-themed platformer level named "AI Sector #${seed}" (48x16 tiles).`;
  let candidate = await askJson<LevelDef>(basePrompt, guard, {
    system: LEVEL_FORGE_SYSTEM,
    temperature: 0.75,
  });

  if (!candidate) {
    // Check if gateway responded with raw JSON that failed validation so we can retry once
    const retryRaw = await ask(
      `${basePrompt}\nEnsure every row of "map" has identical length (48), "playerStart" is on '.', and "goal" exists in "objects".`,
      { system: LEVEL_FORGE_SYSTEM, temperature: 0.45 },
    );
    if (retryRaw) {
      const cleaned = retryRaw
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      try {
        const parsed: unknown = JSON.parse(cleaned);
        if (guard(parsed)) candidate = parsed;
      } catch {
        candidate = null;
      }
    }
  }

  if (candidate) {
    markAiSession(true);
    bus.emit('ai:status', { online: true, label: 'AI: ONLINE' });
    return {
      level: { ...candidate, id: 'ai-sector', world: 2 },
      source: 'ai',
      note: `AI Forged "${candidate.name}"!`,
    };
  }

  bus.emit('ai:status', { online: false, label: 'AI: OFFLINE SAFE' });
  const fallback = generateProceduralSector(seed, theme);
  return {
    level: fallback,
    source: 'fallback',
    note: `AI offline — loaded Procedural Sector #${seed}`,
  };
}

/**
 * Requests reactive NPC dialogue for the current level in the background.
 * Returns `null` when offline so authored lines remain intact.
 */
export async function requestNpcDialogue(
  npcName: string,
  level: LevelDef,
): Promise<string[] | null> {
  const lines = await askLines(
    `You are ${npcName}, a friendly guide in the 2D platformer "Decodify".
The player is in level "${level.name}" (theme: ${level.theme ?? 'meadow'}).
Write 3 short, punchy lines (max 11 words each) hinting at movement (double-jump, Shift air-dash, E attack, R parry) or level hazards.
No quotes, no numbering, one line per sentence.`,
    { temperature: 0.7 },
  );

  if (lines && lines.length > 0) {
    markAiSession(true);
    bus.emit('ai:status', { online: true, label: 'AI: ONLINE' });
    return lines.slice(0, 3);
  }
  bus.emit('ai:status', { online: false, label: 'AI: OFFLINE SAFE' });
  return null;
}

/**
 * Requests a context-aware hint based on current level, deaths, and lives.
 * Always resolves quickly with an offline fallback tip if the gateway is down.
 */
export async function requestAdaptiveHint(
  level: LevelDef,
  deathsOnLevel: number,
  lives: number,
): Promise<AiHintResult> {
  const reply = await ask(
    `Give one concise tip (max 15 words) for a player in Decodify level "${level.name}" (theme: ${level.theme ?? 'meadow'}). They have ${lives} lives left and ${deathsOnLevel} deaths here. Mention double-jump, air-dash (Shift), or sword parry (R) if helpful.`,
    { temperature: 0.6 },
  );

  if (reply) {
    markAiSession(true);
    bus.emit('ai:status', { online: true, label: 'AI: ONLINE' });
    return { text: reply.replace(/^["']|["']$/g, '').slice(0, 110), source: 'ai' };
  }

  bus.emit('ai:status', { online: false, label: 'AI: OFFLINE SAFE' });
  const fallback =
    FALLBACK_HINTS[level.id] ??
    level.hint ??
    'Use Double-Jump + Air-Dash (SHIFT) to cross wide hazards safely!';
  return { text: fallback, source: 'fallback' };
}
