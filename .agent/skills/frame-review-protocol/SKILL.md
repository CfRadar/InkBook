---
name: frame-review-protocol
description: Mandatory visual frame review after every scene and phase using extracted contact sheets and defect logs in video/review/<scene>.md.
---

# Frame Review Protocol

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT_V2.md` (sections 1.1, 9.9, 10).

## When to Run
- After **every** scene render/capture and **every** pipeline phase before moving on.

## Contact Sheet Extraction
- Extract frames every `0.5 s` plus `3` frames around every camera move and modal open/close.
- Tile into contact sheets (`video/review/<scene>-sheet.png`) and inspect them visually with `read_file`.

## What to Check
1. **Framing / Crops:** No cut-off titles, clipped text, clipped modal toolbars, or empty-paper pans.
2. **Blanks / Flashes:** No blank white Excalidraw canvases, loading spinners, or black transition frames.
3. **Legibility:** Target text looks crisp and `>= 26 px` tall in 1080p output.
4. **Cursor:** Constant size, aligned with click targets, hidden cleanly when idle during typing.
5. **Media & Layout:** Excalidraw drawing sits cleanly inside a `mediaRow` beside text with zero overlap.

## Defect Log (`video/review/<scene>.md`)
- List every defect found with frame/timestamp, root cause, and fix.
- Mark `Status: CLEAN` only when the defect list is empty. **Do not proceed to the next phase while any defect is open.**
