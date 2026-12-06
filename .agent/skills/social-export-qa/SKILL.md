---
name: social-export-qa
description: LinkedIn and X H.264 MP4 export presets plus v2 QA gates (calibration, framing-check at 10fps, legibility >=26px, dead-frame, Excalidraw, audio onset sync, and human review).
---

# Social Export & QA (v2)

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT_V2.md` (section 9) and `INKBOOK_PROMO_VIDEO_CONTEXT.md` (sections 12–13).

## Export Deliverables (`video/out/`)
- `inkbook-promo-16x9.mp4` — `1920×1080`, `60 fps` CFR, H.264 High, `yuv420p`, `~10–12 Mbps`, AAC `192 kbps` `48 kHz`, `-movflags +faststart`.
- `inkbook-promo-1x1.mp4` — `1080×1080`, `60 fps` CFR, same codec settings.
- `thumbnail.png` — `1920×1080` crisp frame from the finished VLSI page.

## Section 9 QA Gates v2 (All Must Pass with Evidence)
1. **Framing check (`qa/framing-check.ts`):** At `10 fps`, active target bbox + `8%` margin is inside crop, crop is inside clip, and cursor click points land inside target bboxes.
2. **Calibration test:** `toClip()` matches detected pixel squares within `<= 2 px`.
3. **Legibility check:** Effective text height `>= 26 px` in `1080p` output for all readable shots.
4. **Dead-frame check:** No blank/white/near-identical run `> 0.4 s`; no unintentional `> 60%` pure-white frame.
5. **Excalidraw check:** `>= 12` real pointer strokes in event log, zero text elements in scene JSON, and final drawing sits in a `mediaRow` beside text without overlap.
6. **Audio sync check:** `>= 95%` SFX onsets within `±2 frames` (`33 ms`) of `timeMap` events; report LUFS, true peak, LRA, and verify no `< 20 s` loop.
7. **Story & v1 checks:** Storyboard v2 order/durations (`±10%`, `85–100 s`), `60 fps` CFR, zero overlay text, zero PII/scrollbars/spinners.
8. **Human-view review:** `video/review/final.md` summarizing inspected contact sheets with zero open defects.
