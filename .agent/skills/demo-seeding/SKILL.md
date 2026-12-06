---
name: demo-seeding
description: Idempotent API-based demo user and content seeding for InkBook promo capture, sourcing VLSI notes, Q&A, PYQ, and diagram content from context/vlsi notes.pdf.
---

# Demo Seeding

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT.md` (section 7) and `context/INKBOOK_FEATURES_AND_FLOW.md`.

## Demo Accounts
- Read `DEMO_INK_USER`, `DEMO_INK_PASS`, `DEMO_FRIEND_USER`, `DEMO_FRIEND_PASS`, and `API_BASE_URL` from `video/.env`.
- Never use real user accounts or expose unmasked passwords on screen.

## Seed Structure (Idempotent via Real API)
1. Register or login `demo_ink` and `demo_friend` (handle `409`/already-exists gracefully).
2. Clear or reset demo subjects if re-seeding, then create:
   - **Subject 1:** `VLSI Design` (primary demo subject) with units such as *MOS Transistor*, *CMOS Logic*, *Timing and Power* and topics from `context/vlsi notes.pdf`.
   - **Subject 2–3:** `Digital Electronics`, `Signals & Systems` for visual color variety.
   - **PYQ Topic:** `CMOS Logic PYQs` under `VLSI Design` with tagged questions (`PYQ 2024`, `PYQ 2023`, `Done`/`Pending`) drawn from the PDF.
   - **Q&A Items:** 2–3 concise VLSI questions and answers for the right Q&A panel.
   - **Calendar Events:** 2–3 color-coded study events on the current month.
   - **Trash Item:** 1 soft-deleted item for the Trash restore shot.
3. **Notes Script (`video/seed/notes-script.ts`):**
   - Defines exact typed segments, ink colors (`black`, `blue`, `red`, `green`), heading, bullet list, highlighted term, short CMOS truth table, and KaTeX formula (`P_{dyn} = \alpha f V_{DD}^2 C_L`) sourced from `context/vlsi notes.pdf`.
   - Keep text concise and high-contrast for 1080p readability.
4. **Diagram Asset:** Extract/generate a clean text-free diagram image if needed for media-row / floating-image scenes.
