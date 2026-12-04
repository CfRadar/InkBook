---
name: qa-pyq-module
description: Build the right-panel Q&A and the PYQ topic page. Use for question/answer features.
---

# Q&A & PYQ Module

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 4.2, 4.4, 6.4, 6.5).

## Data Model
- `QADoc`: `{ version: 1, items: QAItem[], floating: FloatingItem[] }`.
- `QAItem`: `{ id, question: { color, content }, answer: { color, content, collapsed? }, tag?, done? }`.
- Default colours: Question = pastel red (`#f9d6d5`), Answer = pastel green (`#d4efd2`), user-changeable to any palette/custom colour (e.g. blue `#d6e6fa`).

## Shared Component Reuse
- Build reusable `QAItemCard` (renders Question TipTap block + Answer TipTap block, colour pickers, tag badge, done checkbox, collapse toggle, drag handle, delete).
- Both the **Right Q&A Panel** and the **PYQ Centre Page** share `QAItemCard`, Zustand QA store, and `useAutosave` against `GET/PUT /api/topics/:id/qa`.

## Right Q&A Panel (for `NOTES` topics)
- Single-column list in the collapsible/resizable right sidebar (`Ctrl+Shift+\` to toggle).
- Features: "+ Add Q&A", "Test Mode" toggle (hides all answers until clicked to reveal), expand-to-centre focus button, reorderable items, supports floating/attached images & drawings.
- For `PYQ` topics, hide/collapse the right panel with a subtle hint: "This topic is all Q&A".

## PYQ Topic Page (for `PYQ` topics)
- Renders in the main centre canvas with notebook paper background and larger layout.
- Features: automatic question numbering (`Q1`, `Q2`…), tag input (e.g. `PYQ 2022`, `5 marks`), filter bar (by tag, done/needs-revision), "Add multiple questions" quick-entry modal (one question per line), Test Mode, per-page floating images & Excalidraw drawings.
