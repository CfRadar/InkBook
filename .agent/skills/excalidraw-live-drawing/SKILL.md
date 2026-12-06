---
name: excalidraw-live-drawing
description: Live pointer-driven Excalidraw CMOS inverter drawing (toolbar clicks, color selection, >=12 interpolated strokes, zero text) ending in a side-by-side media row.
---

# Excalidraw Live Drawing

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT_V2.md` (section 7).

## Strict Rules
- **Forbidden:** `excalidrawAPI.updateScene`, pasting JSON, loading stored scenes, or any shortcut that bypasses real pointer input.
- **Zero text:** Drawing must contain shapes, lines, circles, and arrows only — no labels or text elements in the scene JSON.
- **Pre-warm:** Load Excalidraw chunk & fonts before recording so zero blank white frames appear; trim any remaining mount delay.

## Live Drawing Sequence (`capture/scenes/06-excalidraw.ts`)
1. Click **Draw** inside a note block (or `mediaRow`) so the saved drawing lands in a **side-by-side media row** (`right` aligned, size `M`) beside the note text.
2. Wait for `.excalidraw canvas` and toolbar buttons to settle.
3. Select at least **3 different tools** by clicking real toolbar icons (e.g. Line, Ellipse/Circle, Rectangle, Freedraw), and pick a **blue** stroke from the colour palette.
4. Draw **12–16 strokes** using `mouse.down` → `>= 24` eased interpolated `mouse.move` steps (slight natural imperfection) → `mouse.up`, with `150–250 ms` pauses between strokes:
   - Supply rail (top line) → PMOS gate bar + channel + bubble circle → source wire to rail → drain wire to output → NMOS gate bar + channel → source wire down → 3-line ground symbol → input wire joining gates → output wire + node dot.
5. Click **Done**, verify the drawing sits cleanly in the media row beside text without overlap, and assert no `text` elements exist in the saved scene.
