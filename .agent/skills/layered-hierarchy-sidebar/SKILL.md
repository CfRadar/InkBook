---
name: layered-hierarchy-sidebar
description: Build and maintain the 3-layer Subject/Unit/Topic left sidebar. Use for any hierarchy UI or API work.
---

# Layered Hierarchy Sidebar

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 4.1, 4.2, 6.2, 6.8, 8).

## Data Flow & Routing
- Fetch lightweight tree via `GET /api/tree` (TanStack Query key `['tree']`). Returns subjects, units, topics (no page/QA content).
- URL scheme: `/s/:subjectId/u/:unitId/t/:topicId` (or `/s/:subjectId`, `/s/:subjectId/u/:unitId`).
- Persist last opened topic per user in `Settings` or `localStorage` + `Settings` so reopening restores the workspace.

## 3-Layer Stacked Metaphor
1. **Layer 1 – Subjects**: clicking a subject selects it and reveals Layer 2.
2. **Layer 2 – Units**: units of the selected subject; clicking one reveals Layer 3.
3. **Layer 3 – Topics**: topics of the selected unit; clicking opens the topic in centre + right panel.
- Render layers as stacked notebook index dividers/tabs. Active path is always highlighted.
- Each layer can collapse to a thin vertical tab strip.

## Inline Add & Item Actions
- Bottom of each layer has **"+ Add"**: toggles an inline input (`Enter` submits, `Esc` cancels).
- Adding a Topic lets the user pick type: `NOTES` or `PYQ` (compact pill toggle next to input).
- Hover/context menu per item: Rename (inline), Change Colour (palette popover), Duplicate, Move Up/Down, Delete (confirm modal), Share.
- Drag-to-reorder within each layer using `@dnd-kit/sortable` → `POST /api/.../reorder` with full ordered ID list.
- Use TanStack Query optimistic updates (`onMutate` snapshot + rollback on error) for create, rename, colour, reorder, delete.

## Shared With Me Variant
- At the top of the left sidebar, render a **"Shared with me"** collapsible section (`GET /api/shared/tree`), grouped by owner username.
- Items open under `/shared/s/:subjectId/u/:unitId/t/:topicId` (or query flag) in strict **read-only** mode: hide "+ Add", edit, colour, reorder, and delete controls.
