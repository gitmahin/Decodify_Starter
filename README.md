# Decodify: Signal & Cipher Edition

**Decodify** is an expanded 2-world, 6-stage Phaser 3 + TypeScript platformer built for the **Decode December Hackathon 2026**, featuring custom movement mechanics, original enemies and boss encounter, procedural Web Audio SFX & adaptive music, game-feel polish, accessibility options, and offline-safe runtime AI integration.

## Quickstart

```bash
npm install
npm run dev
```

On Windows PowerShell, use `npm.cmd` if script execution is restricted. Open the printed URL, press **Enter** twice, and play. On Level Select, press **`U`** to unlock all 6 stages immediately for judging.

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `ArrowLeft` / `ArrowRight` |
| Jump / Double-Jump / Wall-Jump | `Space`, `W`, `Z`, or `ArrowUp` |
| Sword Attack | `E` |
| Parry / Deflect | `R` |
| Air / Ground Dash | `Shift` |
| Drop through one-way platforms | `S` or `ArrowDown` |
| Pause / Restart / Accessibility | `Esc` or `P` |
| Toggle Audio Mute | `M` |
| Request AI / Tactical Hint | `H` |
| Open Level Select (Title/Pause/Result) | `U` |
| Unlock all levels for judging (Level Select) | `U` |
| Live Physics Tuning Panel | `~` (backtick) |
| Erase saved progress (Title screen) | `R` twice |

## What Was Added & Rebuilt

### Worlds & Levels (6 Stages across 2 Worlds)

- **World 1 · Signal Meadow**
  - `1-1` **First Steps** (`meadow`) — Reworked starter stage introducing Double-Jump, Air-Dash, Checkpoints, Cipher Prisms, and NPC Ada.
  - `1-2` **Pulse & Spring** (`dusk`) — Reworked stage with springs, moving platforms, hovering Drones, high Prism/Heart secrets, and NPC Nova.
  - `1-3` **Hollow Echoes** (`cave`) — New subterranean stage introducing Phase Switches (`switch.phase`), Phase Gates (`gate.phase`), Chargers, and NPC Byte.
- **World 2 · Cipher Citadel**
  - `2-1` **Starlit Canopy** (`night`) — New starlit sky-bridge stage with crumbling data-platforms (`platform.crumble`), Drones, and NPC Wren.
  - `2-2` **Frozen Bus** (`frost`) — New icy circuit featuring directional Dash Pads (`pad.dash`), dual-zone Chargers, and Switch-gated shortcuts.
  - `2-3` **The Decoded Core** (`cyber`) — Finale gauntlet culminating in a 3-HP **Signal Warden** boss battle (`enemy.warden`) guarding the boss Phase Gate and final exit.

### Custom Hero, Entities & Mechanics

- **Cipher Hero (`src/content/player.ts`, `src/entities/Player.ts`)**:
  - **Double-Jump**, **Air/Ground Dash** with cyan afterimage trails, **Wall-Slide & Wall-Jump**, and **One-Way Platform Drop-Through** (`S` / `ArrowDown`).
- **Original Entities (`src/entities/`)**:
  - `Prism` (`prism`): High-value rotating crystal collectibles tracked per level and on Result rank cards.
  - `HeartPickup` (`heart`): Restores +1 life (or awards +150 bonus points at full HP).
  - `Checkpoint` (`checkpoint`): Saves per-level respawn position on life loss without losing progress.
  - `CrumblePlatform` (`platform.crumble`): Shakes on contact, collapses after ~520ms, and reforms after 2.8s.
  - `PhaseSwitch` & `PhaseGate` (`switch.phase`, `gate.phase`): Channel-linked switches and energy barriers (including `"boss"` gate unlocked by defeating Signal Warden).
  - `DashPad` (`pad.dash`): Directional booster pads (`right`, `left`, `up`) that launch the player and recharge air abilities.
- **Original Enemies (`src/entities/enemies/`)**:
  - `Drone` (`enemy.drone`): Gravity-free oscillating aerial patrol drone.
  - `Charger` (`enemy.charger`): Patrols until spotting the player, flashes an amber `!` telegraph, then charges rapidly.
  - `Warden` (`enemy.warden`): 3-HP leaping boss with floating health bar, enrage scaling, and `"boss"` gate unlock trigger.

### Visual Polish, Audio, Game Feel & UI

- **Procedural Web Audio (`src/core/audio.ts`)**: Zero-dependency synthesizer generating 17 distinct SFX events (with combo pitch scaling) plus a 3-mood adaptive music loop (`bright`, `mystery`, `driving`), persisted mute (`M`), and zero external audio asset risk.
- **Game Feel (`src/core/juice.ts`)**: Generation-safe hit-stop, trauma camera shake, squash-and-stretch tweens, dash afterimages, particle bursts, combo score multiplier, and floating score popups.
- **UI & Accessibility**: Speedrun timer, combo & dash-ready indicators in `HudScene`, Rank Grades (`S`/`A`/`B`/`C`) + Best Time tracking in `ResultScene`, and `Reduce Screen Shake` + `Assist Mode` toggles in `PauseScene`.

### AI Integration & Offline Fallback (`src/ai/decodifyAi.ts`)

1. **AI Level Forge (`G` on Level Select)**: Prompts an OpenAI-compatible `/v1` or FreeLLMAPI endpoint for a schema-valid `LevelDef` JSON, validates via `validateLevel()`, retries once on validation errors, and registers it via `registerLevel()`. **Offline fallback:** immediately synthesizes a deterministic, `validateLevel()`-verified procedural sector (`generateProceduralSector`) so the feature always works with no gateway.
2. **Dynamic NPC Dialogue**: Non-blocking background `askLines()` call enriches NPC lines with level-aware tips (`Npc.setLines()`), preserving hand-authored lines if offline or timed out.
3. **Adaptive Tactical Hints (`H` key / HUD button / after 2 deaths)**: Context-aware AI coaching with instant deterministic per-level fallback tips when offline.

### Assets & Credits

- **Character Inspiration**: **Hooded Assassin by gaurisomesh (itch.io)** (`https://gaurisomesh.itch.io/hooded-assassin`) — free to use for personal and commercial projects per the creator's itch.io page; adapted into a black-and-ice-blue palette with procedural sword/attack/parry/dash overlays in `src/core/textures.ts` and `src/content/player.ts`.
- **Boss Inspiration**: **"Hooded Knight" by ozanoyunbozan (itch.io)** (`https://ozanoyunbozan.itch.io/pixel-art-hooded-knight`) — commercial use OK, no resale per creator's license; adapted procedurally as the 12-HP **Winter Knight** boss in `src/core/textures.ts`, `src/entities/enemies/BossVisuals.ts`, and `src/entities/enemies/BossAttacks.ts`.
- **Font**: **Press Start 2P** by CodeMan38 (Google Fonts), licensed under the **SIL Open Font License 1.1 (OFL)**.
- **Sprites, Backgrounds & Audio**: All game sprites, 3-layer parallax backgrounds (`src/core/BackgroundManager.ts`), HUD icons (`src/ui/HudTextures.ts`), and Web Audio SFX/music (`src/core/audio.ts`) are generated procedurally in code at runtime with zero external image or audio assets.

### Testing the Winter Knight Boss (Level 3: Ice Cave)

1. From Title, press **`Enter`** (or **`U`**) to open Level Select. Only **Snow Forest** (`1-1`) is unlocked initially; press **`U`** on Level Select to unlock all 3 stages immediately for judging (`save.unlockAll()`), then press **`3`** to enter **Ice Cave**.
2. **Offline AI Fallback (`H`)**: Stop the `/llm/v1` endpoint (or run with no `.env.local`) and press **`H`** during gameplay — `requestAdaptiveHint` catches network/HTTP failures cleanly and displays deterministic per-stage tactical tips with zero crashes or stalls.
2. Cross the cavern to the checkpoint (`x: 44`); only **Winter Knight** guards the boss arena. Stepping within range displays the **`BOSS`** headline banner, starts the boss music, and reveals the **Winter Knight** HUD life bar.
3. **Sword Melee Attack**: stand within close range (~130px); Winter Knight leans back with a red `!` telegraph then lunges with a white-cyan slash arc. Press **`R`** right as he strikes to parry/stagger him.
4. **Snow Firing**: stay at mid/far range; Winter Knight raises his blade, charges cyan glow at the tip, and fires a 3-shot (Phase 1) or 5-shot (<= 50% HP Phase 2) snow fan. Press **`R`** to parry/destroy projectiles with a cyan spark.
5. **Crystal Shard Ground Attack**: red warning cracks appear on solid floor beneath you with a short rumble before ice crystal shards erupt upward in a wave.
6. **Life Bar & Defeat**: hit Winter Knight with **`E`** (sword) or stomps to watch the ice-blue fill drop and the white lag-bar trail down. At 0 HP he plays his death animation with ice-shatter particles, unlocks the boss gate, and reaching the goal displays **`Winter Knight defeated`** on the Result screen.

## Verification

```bash
npm run check       # identity check + secret scan + validate + typecheck + vitest + vite build
npm run test:e2e    # Playwright end-to-end smoke tests
```
