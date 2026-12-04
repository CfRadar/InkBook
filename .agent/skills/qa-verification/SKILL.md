---
name: qa-verification
description: Verification workflow to test the app against acceptance criteria. Use at the end of every phase and before declaring done.
---

# QA Verification Workflow

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 12, 14, 16).

## Automated Checks (run after every phase)
From repository root:
1. `npm run lint` — must exit 0 with no errors.
2. `npm run typecheck` — `tsc --noEmit` for both `client` and `server`, must exit 0.
3. `npm run build` — Vite production build + Express TS build, must exit 0.

## Acceptance Criteria Checklist (Section 12)
1. **Auth**: Register, log in, log out; browser refresh keeps session.
2. **Hierarchy**: Create Subject → Unit → Topic via `+ Add` in 3 left layers; selection stack visible & clickable.
3. **Notes Page**: Write in coloured blocks; change block colour; reorder blocks; infinite scroll.
4. **Ink**: Toggle black/blue ink (`Alt+1/2`); applies to selection and new text.
5. **Q&A Panel**: Add Q&A (red question, green answer); change colours; collapse answers; Test mode.
6. **PYQ Topic**: Main page shows Q&A pairs with tags and Test mode.
7. **Excalidraw**: Insert drawing frame on notes, Q&A, PYQ; draw, exit, reload with data intact.
8. **Images**: Upload, drag, resize (free + Shift ratio), z-order anywhere; persists.
9. **Autosave**: Reload keeps page; 2-tab version conflict (409) handled gracefully.
10. **Sharing**: Share with another user; viewer sees read-only; API blocks mutations (403); revoke works.
11. **Search**: `Ctrl+K` finds topics and note/Q&A text.
12. **Clean**: Zero console errors, `build` & `lint` pass.

## Phase Done Report Template
- **What was built**: concise list of files/endpoints/components.
- **Verification**: lint, typecheck, build results + manual/API checks performed.
- **Issues / Next step**: any known gaps and the next phase to start.
