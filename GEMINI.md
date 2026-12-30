# Project: THE NINE GATES (Web Edition)
- **Genre:** Indian Dark Fantasy · Mythological Horror · 2D Action Metroidvania
- **Stack:** React + Vite + TypeScript + Tailwind CSS + Phaser 3 (WebGL) + localStorage/Dexie.js
- **Target:** Localhost development first (`npm run dev`), structured as a static SPA ready for future GitHub Pages / Vercel deployment.

## Narrative & Design Guardrails
1. **Earned Strength:** The protagonist starts as a weak, mocked mortal soldier. Even after his Divine Awakening, he is vulnerable and learning to control divine power—combat requires spacing, dodge timing, and patience.
2. **The Impaled Blade:** His weapon is the massive sword the First Gatekeeper drove into his chest, now channeling raw divine energy.
3. **Mythology Placeholder:** Do NOT name the patron deity or the remaining eight Gatekeepers yet. Keep divine energy visual/thematic (golden-white/ember light cutting through abyssal darkness) until canon lore is provided.
4. **Emotional Anchor:** Preserve his late mother's core teaching ("Stand again, even when the world wants you on your knees") in the healing mechanic and defeat screen.

## Visual & Performance Rules (Lightweight Hollow Knight Aesthetic)
- **Palette:** Abyssal black/indigo foreground geometry (`#090b10`), misty slate-blue parallax temple ruins (`#131826`, `#1d2538`), drifting ash particles, and glowing golden-amber divine highlights (`#f5d076`, `#ff7b39`).
- **Zero Heavy External Assets Required:** Generate crisp procedural graphics/silhouettes via Phaser `Graphics` / Canvas textures and CSS/SVG silhouettes so the game runs at 60 FPS immediately on localhost without missing-image errors.

## Directory Structure
- `src/data/` — `prologueChapters.ts` (Chapters 1–5 narrative & combat tuning)
- `src/game/` — Phaser config, scenes (`BootScene`, `AwakeningScene`, `FirstGateArenaScene`), entities (`Player`, `FirstGatekeeper`), and `EventBus.ts`
- `src/components/` — React HUD, Prologue Storyboard overlay, Title Screen, and Death/Respawn overlay

## Git Workflow
- **Remote:** `https://github.com/naringrekarneel/THE-NINE-GATES.git` (`origin`, branch `main`).
- **Auto-Push Rule:** After every completed code/asset change (verified with `npm run typecheck` / `npm run build` as appropriate), stage, commit with a concise descriptive message, and push to `origin main` automatically.
- **`pullthegit` Shorthand:** When the user says `pullthegit`, pull all new resources/updates from `origin main` (`git pull origin main` or `git pull`), note any new or changed files/assets, and report a concise summary. If there are local uncommitted changes or merge conflicts, handle safely and flag them to the user rather than overwriting work.
