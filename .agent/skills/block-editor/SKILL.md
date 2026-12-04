---
name: block-editor
description: Implement the infinite block-based notes page with TipTap, colour blocks, ink toggle, and autosave. Use for anything in the centre page.
---

# Block Editor (Centre Notes Page)

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 4.3, 6.3, 9, 11).

## Document & Block Model
- `PageDoc`: `{ version: 1, blocks: Block[], floating: FloatingItem[], ink: 'black' | 'blue', paper: 'ruled' | 'grid' | 'dotted' | 'plain' }`.
- `Block`: `{ id, color, content (TipTap JSON), ink?: 'black' | 'blue', collapsed?: boolean }`.
- **No separate text box**: users always write directly inside blocks. Clicking empty space below the last block focuses the last empty block or creates a new block.

## Block UX & Colour-First Flow
- Sticky top toolbar: "+ Block" button with **colour swatch picker** (pick colour → creates block in that colour), ink toggle (`Alt+1` black, `Alt+2` blue), paper style selector, undo/redo (`Ctrl+Z/Y`), autosave status (`Saved ✓` / `Saving…` / `Conflict`).
- `Ctrl+Enter` creates a new block below the active block.
- Each block is a softly coloured rounded strip that auto-grows vertically with content.
- Block header/gutter (on hover/focus): drag handle (`@dnd-kit/sortable`), colour dot (opens palette + custom hex input), collapse/expand toggle, duplicate (`Ctrl+D`), delete.

## TipTap & Performance Rules
- Each block owns its own `useEditor` TipTap instance wrapped in `React.memo`.
- Extensions: StarterKit (headings H1–H3, bold, italic, strike, lists, code, blockquote, horizontal rule), Underline, Highlight, TaskList/TaskItem, Link, Table, custom `InkColor` textStyle/mark for black/blue ink.
- Commit TipTap JSON changes to Zustand store on a short debounce (~200ms) or blur so typing stays 60fps without re-rendering siblings.
- Maintain undo/redo history in Zustand across block list + floating item mutations.
- Virtualise block list if `blocks.length > 200`.

## Autosave & Optimistic Concurrency
- `useAutosave` watches dirty state in Zustand, debounces (~800ms), and calls `PUT /api/topics/:id/page` with `{ content, baseVersion }`.
- On `409 Conflict`, pause autosave and show a non-destructive toast/banner: "Newer version available — Reload or Keep mine".
- Flush pending changes on `visibilitychange` / `beforeunload` via `navigator.sendBeacon` or `fetch(..., { keepalive: true })`.
