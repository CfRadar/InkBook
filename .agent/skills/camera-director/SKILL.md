---
name: camera-director
description: Coordinate-truth camera director (toClip), clamp/contain/legibility rules, framing table, Screen-Studio cursor mapping, and debug overlay verification.
---

# Camera Director (v2)

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT_V2.md` (sections 2–4).

## Three Coordinate Spaces
- **CSS space:** `getBoundingClientRect()` (viewport `2560×1440`, `deviceScaleFactor: 1`).
- **Clip space:** measured pixel dimensions of the MP4 (`ffprobe`); convert only via `toClip(rect) = rect * (clipW / viewportW)`.
- **Output space:** `1920×1080` (`16:9`) or `1080×1080` (`1:1`).

## Hard Rules (Enforced & Unit-Tested)
1. **Clamp:** `zoom >= 1`; `cx, cy` clamped so `clipW / zoom × clipH / zoom` crop never exits `[0..clipW, 0..clipH]`.
2. **Contain:** Target `bbox` + `8%` margin must fit inside the crop; reduce `zoom` if needed. Never clip the target.
3. **Zoom range:** `1.0–1.9×`; zoom enough that readable text renders `>= 26 px` tall in `1080p` output.
4. **Modals:** Frame dialog at `60–75%` of frame height, centred, **after** open animation settles; reset after close.
5. **Moves:** Single `0.8–1.2 s` curve (`cubic-bezier(0.22, 1, 0.36, 1)`); skip move if target is already contained within 20%.
6. **Follow & Holds:** Critically damped spring follow for typing/drawing; `<= 1.5%` subtle drift on holds; never pan onto empty paper (`bbox < 10%` widens to parent block).
7. **Transform order:** In Remotion, apply `translate` cleanly inside `overflow: hidden` (`translate3d` scaled properly or `scale` around centre without over-panning).

## Framing Table & Debug
- Author `video/director/framing.ts` per shot.
- `npm run render:debug` draws crop rect, target bboxes, and safe-area grid.
- `qa/framing-check.ts` samples at `10 fps` and asserts active target + click points stay inside crop.
