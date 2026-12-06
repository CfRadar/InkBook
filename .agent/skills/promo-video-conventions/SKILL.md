---
name: promo-video-conventions
description: Folder structure, TypeScript strictness, npm scripts, .env handling, gitignore rules, and one-command rebuild conventions for the InkBook promo video pipeline under video/.
---

# Promo Video Conventions

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT.md` (sections 5, 14, 17) as the single source of truth.

## Directory Layout (`video/` at repo root)
- `video/package.json` — scripts: `seed`, `capture`, `capture:scene`, `director`, `audio`, `render`, `render:square`, `qa`, `all`
- `video/assets/` — optional `logo.*`, `music.mp3`, and generated clean diagram assets
- `video/seed/` — `notes-script.ts` and idempotent API seeders
- `video/capture/` — `rig.ts`, `human.ts`, `scenes/01-*.ts` .. `11-*.ts`, `out/` (gitignored)
- `video/director/` — `camera.ts` (`events/*.json` → camera keyframes)
- `video/remotion/` — Remotion project (`Root.tsx`, compositions, scenes, components, lib, `timeline.ts`)
- `video/qa/` — `ffprobe` checks, contact-sheet generator, motion/freeze analyzer
- `video/out/` — final renders `inkbook-promo-16x9.mp4`, `inkbook-promo-1x1.mp4`, `thumbnail.png` (gitignored)

## Rules
- **TypeScript strict mode**: no `any`, clean types across `seed/`, `capture/`, `director/`, `remotion/`, `qa/`.
- **Secrets & Git**: `video/.env`, `video/capture/out/`, and `video/out/` must be gitignored. Never hardcode demo passwords or real user data in tracked files.
- **Wordless constraint**: Never add text overlays, titles, captions, or subtitles in Remotion or Excalidraw. Only the InkBook wordmark in intro/outro and natural in-app text are allowed.
- **One-command rebuild**: `npm run all` inside `video/` must reproduce all final deliverables from scratch.
