---
name: floating-canvas
description: Floating images and Excalidraw drawing frames with move/resize/z-order. Use for anything positioned freely on a page.
---

# Floating Canvas (Images & Excalidraw)

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 6.6, 6.7, 9).

## FloatingItem Model
- `image`: `{ id, type: 'image', src, x, y, w, h, z, rotation?, locked?, caption? }`
- `drawing`: `{ id, type: 'drawing', x, y, w, h, z, scene, svgPreview? }`
- Rendered in a `pointer-events-none` overlay layer above blocks; individual items have `pointer-events-auto`.
- Page container min-height dynamically expands if `item.y + item.h + padding` exceeds current content height.

## `react-rnd` Move & Resize (60fps)
- Use `react-rnd` for both images and drawing frames.
- **Free stretch vs aspect ratio**: `lockAspectRatio={isShiftPressed}` (track `Shift` keydown/keyup).
- **Performance**: Only commit `(x, y, w, h)` to Zustand store in `onDragStop` and `onResizeStop`.
- Optional snap-to-grid toggle (`dragGrid={[16, 16]}` when enabled).
- Selection toolbar on active item: Bring Forward, Send Backward, Lock/Unlock, Duplicate, Delete (`Del` key).

## Images
- Upload via toolbar button, drag-and-drop onto page, or clipboard paste (`Ctrl+V`).
- `POST /api/uploads` (multipart) → server validates mime (`png/jpeg/webp/gif`), size (`<= 10 MB`), strips EXIF, returns `{ id, url }`.
- Render `<img loading="lazy" src={item.src} />` with optional caption.

## Excalidraw Drawing Frames
- **Lazy-load** `@excalidraw/excalidraw` with `React.lazy` + `Suspense` so initial bundle stays small.
- Default state: `svgPreview` rendered inside the frame (fast, works in read-only/shared view).
- Double-click frame → opens edit mode (large modal or in-frame editor). Click outside / "Done" → exports SVG preview via `exportToSvg`, saves `{ elements, appState (minimal), files }` + `svgPreview` to store.
- Configure Excalidraw default stroke palette with Black (`#1a1a1a`) and Blue (`#1f3fbf`) first, and transparent canvas background so paper shows through.
