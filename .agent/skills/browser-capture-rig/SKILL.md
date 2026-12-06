---
name: browser-capture-rig
description: Cursor-less Playwright Chromium capture (CDP Page.startScreencast at 2560x1440 -> 60fps CFR), >=120Hz pointer logging, 2px calibration test, and settle-before-bbox rules.
---

# Browser Capture Rig (v2)

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT_V2.md` (sections 2, 4, 8).

## Cursor-Less Capture & Pointer Log
- Capture **without** any in-page cursor or ripple overlay (cursor is rendered in Remotion from `pointer/*.json` so its size stays constant at `26–30 px` regardless of camera zoom).
- Log pointer positions (`x, y` in CSS space), `down` state, and `t` at `>= 120 Hz` (every `~8 ms` during moves/drags + clicks).
- Record via CDP `Page.startScreencast` (`2560×1440`, `format: 'jpeg'`, `quality: 96`) -> `ffmpeg` CFR `60 fps` H.264 (`-g 15 -tune fastdecode`).

## Calibration Test (Must Pass Before Capture)
- Inject 4 coloured squares at known CSS coordinates (corners + centre), record `1 s`, decode a frame, threshold-detect pixel bboxes, and assert `|detected - toClip(expected)| <= 2 px`.

## Settle-Before-BBox & Reliability
- Read `getBoundingClientRect()` **only after settle**: `2 × requestAnimationFrame` + bbox unchanged for `>= 100 ms`, and after modal/accordion transitions finish.
- For modals, log the **dialog/panel** bbox, never the backdrop.
- Log `{ viewport, clipSize, dpr, events, pointer }` per scene.
- **No injected content** for anything shown being created on screen. Assert expected DOM state after each action.
