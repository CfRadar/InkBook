# InkBook — Wordless Promo Video, Version 2 (Fix Pass)

> This file REPLACES `INKBOOK_PROMO_VIDEO_CONTEXT.md` wherever they differ. Keep reading the old file for the base spec (section numbers below refer to it as "v1 §n"), but follow this file first.
> Also read `context/INKBOOK_FEATURE_GUIDE.md` and use `context/vlsi notes.pdf` as the content source (quote the path, it has a space).

---

## 0. Why v2 exists — what was wrong with the v1 render

The v1 render (`video/out/inkbook-promo-16x9.mp4`) was technically valid (60 fps CFR, 1920×1080, 83.6 s, AAC) but failed creatively. Findings from frame-by-frame review (re-verify them yourself in Phase 1 by extracting frames from that file):

1. **Camera errors.**
   - Zooms were misframed: long stretches cropped the left edge of the page (the topic title and text cut off mid-word), and the camera sometimes landed on empty page areas instead of the action.
   - Modals (Insert Formula, Excalidraw) were partly pushed off-screen by the camera, so toolbars were cut.
   - Moves jumped between zoom levels abruptly, and several wide shots were so small the UI text was unreadable.
   - Likely root causes: bounding boxes taken in the wrong coordinate space (viewport CSS px vs capture px vs output px), bboxes read before modal/layout animations settled, no clamping of the crop to the clip bounds, no check that the target is inside the crop.
2. **Wrong use of Excalidraw.** The modal opened on a blank white canvas for over a second, one vertical line was drawn, then a **finished CMOS diagram suddenly appeared** (a pre-made/injected scene, not drawn live). The result was tiny, overlapped the note text instead of sitting in a media row, and nothing taught the viewer how drawing works.
3. **Audio mismatch.** The track is one steady looping pad (≈ −18 dB RMS all the way through, a ~3.5 s repeating pulse) with no dynamics and no SFX tied to what happens on screen. It does not respond to typing, clicks, camera moves or reveals. Event times were most likely never remapped through speed ramps/trims/transitions.
4. **Poor explanation.** The story starts on a dead "Pick or create a Topic" screen; the formula modal shows an "empty" preview while the cursor idles; features appear without setup or payoff; close-ups are too short to register; Q&A and PYQ are tiny and quick; there is no clear arc, so a viewer cannot tell what InkBook is.

Do not just tweak v1. Keep what passed review (seed data, capture rig basics, login/hierarchy clips if they pass the new gates) and **redo**: camera system, cursor, Excalidraw scene, formula scene, audio, pacing/storyboard, QA.

---

## 1. New Non-Negotiables

1. **Frame review is mandatory and visual.** After every scene render, extract frames (every 0.5 s plus 3 frames around every camera move and every modal open/close), tile them into contact sheets, and actually **look at them**. Write `video/review/<scene>.md` listing every defect found (crop errors, blank frames, unreadable text, jumps). A scene is done only when its defect list is empty. No phase may start before the previous phase's review is clean.
2. **Nothing may be pre-made on screen.** Everything the viewer sees being created (notes, table, formula, drawing, Q&A) must be created live by real user-like input (typing, clicking, mouse-drag strokes). **Never inject** scenes, JSON, `updateScene`, localStorage or API-created content for things the video presents as "being made". Seeding is only for background content that exists before the shot (other subjects, units, etc.).
3. **Every shot teaches with "See → Do → Result":** (a) 0.3–0.5 s anticipation (camera leads, soft highlight ring on the target), (b) the action, (c) a result hold of 0.6–1.0 s with the result fully legible and centred. One idea per shot.
4. **Legibility rule:** any text the viewer is meant to read must render at ≥ 26 px text height in the 1080p output (≈ zoom until it does). Wide establishing shots are allowed only ≤ 1.5 s and only to orient.
5. **No dead frames:** no span longer than 0.4 s without visible motion or purposeful hold, no blank/white/loading frames, no empty-state screens unless the story needs them.
6. **Audio must be event-synced and dynamic** (section 6).

---

## 2. Coordinate Truth & Calibration (fixes the camera crop bug)

Define three spaces and convert only through one tested function:
- **CSS space:** `getBoundingClientRect()` in the page (viewport 2560×1440 CSS px, `deviceScaleFactor: 1`).
- **Clip space:** actual pixels of the captured video (read the real width/height with `ffprobe`; never assume).
- **Output space:** 1920×1080 (or 1080×1080).

`toClip(rect) = rect * (clipW / viewportW)` using the **measured** clip size.

**Calibration test (must pass before any scene capture):** inject a fixed overlay of 4 coloured squares at known CSS coordinates (corners + centre), record 1 s, detect the squares in a decoded frame (simple colour threshold), compute their pixel bboxes, and assert they match `toClip()` predictions within **2 px**. Fail loudly otherwise (log measured scale/offset, fix the recorder size, retry). Re-run after any recorder change.

**Bounding box capture rules:**
- Read target bboxes **only after settle:** two `requestAnimationFrame`s plus bbox unchanged for ≥ 100 ms, and after any open/close animation (modals, accordion expand, drawer slide) has ended.
- For modals use the dialog/panel element's bbox, not the backdrop.
- Log CSS-space bboxes in `events.json` together with `viewport`, `clipSize`, `dpr`, so conversion is reproducible.

---

## 3. Camera System v2 (rewrite `director/camera.ts` and the Remotion camera)

**Model:** a virtual camera `{cx, cy, zoom}` in clip space. The visible crop is `clipW/zoom × clipH/zoom` centred at `(cx, cy)`.

**Hard rules, enforced in code with unit tests:**
1. **Clamp:** the crop must always lie fully inside the clip (`zoom ≥ 1`, centre clamped). Never show space outside the recording.
2. **Contain:** the focus target's bbox expanded by an 8 % margin must fit inside the crop. If it does not at the desired zoom, **reduce zoom**; never cut the target.
3. **Zoom range:** 1.0–1.9×. Do not zoom more than needed for the legibility rule (section 1.4).
4. **Modals:** frame the dialog so it occupies 60–75 % of frame height and is centred. Don't move the camera while a modal is animating in; move after it settles. Reset to the page framing after it closes.
5. **Moves:** one eased move per target change (pan + zoom together on a single curve, duration 0.8–1.2 s, ease `cubic-bezier(0.22,1,0.36,1)`). If the new target is within 20 % of screen size from the current framing and already contained, **do not move**.
6. **Follow:** for typing/drawing use a critically damped spring on centre and zoom (no oscillation), with look-ahead toward the next typed/drawn region; keep the caret/stroke tip within the central 60 % of the crop.
7. **Holds:** use ≤ 1.5 % slow drift so holds are alive, never a hard freeze, and never a visible creeping zoom on text.
8. **Never** pan onto empty paper: if the focus bbox is smaller than 10 % of frame, widen to include its parent block.

**Framing table:** author `video/director/framing.ts`: for every shot, list `{shot, target selector/group, desired zoom, margin, notes}`. This is the plan; the director fills in times from events.

**Debug mode (`npm run render:debug`):** draw the crop rectangle, target bboxes, and a safe-area grid over the render. **Automated check** (`qa/framing-check.ts`): for every frame sampled at 10 fps, assert the active target is fully inside the crop; print failures with timestamps.

---

## 4. Cursor v2 (Screen-Studio style)

- Capture the browser **without** the cursor overlay. Log raw pointer positions and button states at ≥ 120 Hz in CSS space.
- In Remotion, redraw the cursor from the log: Catmull-Rom smoothed path resampled to 60 fps, constant on-screen size in output space (≈ 26–30 px, not scaled by camera zoom), subtle shadow, click ripple (soft expanding ring), tiny press-scale on mousedown. Hide the cursor during pure typing if it sits idle (fade after 0.8 s).
- Because the camera and cursor use the same mapping, the cursor can never drift from what it clicks. Verify with the framing check at click events (the click point must be inside the target bbox after mapping).

---

## 5. Storyboard v2 (≈ 90 s, one idea per shot)

Story arc: **logo → payoff preview → build it live step by step → study with it → share it → logo.** The preview of the finished page up front tells the viewer what they are about to learn.

| # | Shot | Dur | Teaching beat (See → Do → Result) |
|---|---|---|---|
| 0 | Logo reveal | 3 s | Ink stroke-draws the logo; push-through into the app. Hook by 2 s. |
| 1 | Payoff preview | 3 s | Slow push-in on a **finished** beautiful VLSI page (blocks, ink colours, table, formula, drawing) in the full 3-column workspace. This is the only wide establishing shot. |
| 2 | Login | 4 s | Cover on the auth page; type username, password as dots, button, workspace opens. No dead pause. |
| 3 | Hierarchy | 8 s | Add Subject → pick its colour; hover the collapsed strip so it expands; add Unit; add Topic (Notes type); topic opens. Camera follows each layer; each created item visibly lands in its layer (result hold). |
| 4 | Notes writing | 12 s | Create a colour block (pick colour first), write heading + lines in **black ink**, switch to **blue**, **red**, **green** (toolbar pen indicator is in frame at each switch), bullet list, highlight a key term, add a second block in another colour. Speed-ramp long typing only (2–3×) with smooth ramps. |
| 5 | Table + formula | 8 s | Table grid picker → hover cells → insert → fill 2 cells quickly. Formula modal centred and settled: click 2–3 symbol buttons and type the LaTeX, **live preview renders** (never "empty"), Insert, result block shown centred 1 s. |
| 6 | **Excalidraw, drawn live** | 11 s | See section 7. |
| 7 | Image + floating | 6 s | Drop/paste image into a media row; alignment Left→Right; size S→L; then drag and resize a free-floating one with snap. Result holds legible. |
| 8 | YouTube | 4 s | Paste link, pill appears, click Convert to Video, hover Pop-out, floating player dragged to corner. |
| 9 | Q&A + Test mode | 6 s | Right panel: add Q (red), A (green) written live; Test Mode hides answers; click Reveal; framed large enough to read. |
| 10 | PYQ | 5 s | Open PYQ topic; tag chips cycle All → Done → Pending; tick one Done. Large framing. |
| 11 | Study tools | 6 s | Timer starts (zoom to header), calendar opens and one coloured event is added, `Ctrl+K` search finds a note, Study Lock hides the formatting bar. |
| 12 | Share | 5 s | Share modal: type friend username, scope, confirm; match-cut to friend's workspace, **Shared with me**, open note, try to edit, nothing changes (calm lock icon). |
| 13 | Export + mobile | 5 s | Export modal with preview; morph to phone frame showing both drawers. |
| 14 | Outro | 3 s | Pull back to the finished page, logo reappears (faster ink draw). |

Total ≈ 89 s. Trim order if too long: 13, 11, 12 (shorten, never remove 3–7).

Transitions: match-cut zoom or 12-frame scale + soft-blur crossfade. No black flashes, no hard cuts. Do not use heavy dark dimming; keep the app's modal backdrop subtle (reduce its opacity in the capture via injected CSS if needed).

---

## 6. Audio v2 (fix the sync problem and the flat loop)

**Single source of truth for time:** build `timeMap(rawClipTime) → finalTimelineTime` that accounts for trims, speed ramps, holds and transitions. **All SFX and beat snaps must be placed through `timeMap`**, never from raw event times.

**Music:**
- Use `assets/music.mp3` if present. Detect tempo and beats (e.g. `music-tempo`/`aubio` or librosa if available) and **snap scene boundaries and big camera-move starts to the nearest beat within ±150 ms by adjusting hold durations** (never by changing clip speed).
- If no music is provided: **do not synthesise a looped pad.** Produce an SFX-only mix with subtle room tone and tell the human clearly to add a track (suggest ~100–110 BPM light acoustic/lo-fi, royalty-free) and re-run `npm run render`.
- Music shape: quiet intro, lifts at shot 3, stays steady through the feature shots, resolves on the outro. Duck music 3–4 dB under SFX bursts with smooth attack/release. Fade in 0.5 s, out 1.5 s. Never a short audible repeat.

**SFX (all quiet, tied to events, humanised with ±2 dB and tiny pitch variation):**
- soft pen-scratch bursts **only while characters are actually being typed/drawn** (pitch/length adapted when time-remapped; muted during ≥ 3× ramps),
- light click tick on every click, soft toggle tick on switches,
- gentle whoosh on each camera move above a size threshold, scaled by distance,
- paper-slide on block add/reorder, soft pop when a created item lands in the hierarchy,
- warm chime on result reveals (formula, drawing done, share confirmed),
- ink-draw swish under the logo.

**Mix targets:** integrated ≈ −16 LUFS, true peak ≤ −1.5 dBTP, loudness range ≥ 4 LU (it must breathe, not sit flat).

---

## 7. Shot 6 — Excalidraw Done Right

Goal: the viewer watches a **CMOS inverter being drawn by hand** and sees it become part of the note. No text anywhere in the drawing.

**Setup:** pre-warm Excalidraw (load chunk, fonts) before recording and verify that the **toolbar and canvas are rendered and interactive** before the clip's visible start; trim any load time. The modal must be fully visible and centred (section 3.4).

**Live drawing (real mouse input only):**
1. Click the "Draw" button; modal opens and settles.
2. Select tools **by clicking the real toolbar icons** (rectangle, ellipse, line, arrow, freehand) at least 3 different tools; choose a **blue** stroke once via the colour popover (shows the palette).
3. Draw ~12–16 strokes with `mouse.down/move/up`, **≥ 24 interpolated moves per stroke**, eased speed with slight imperfection, 150–250 ms between strokes. Suggested order: supply rail (line, top) → PMOS gate bar + channel + bubble circle → source line up to the rail → drain line down to the output node → NMOS gate bar + channel → source line down → ground symbol (3 shrinking lines) → input wire from the left joining both gates → output wire to the right with a node dot. Coordinates are relative to the canvas centre and defined in `capture/scenes/06-excalidraw.ts`.
4. Camera zooms into the canvas (not the whole modal) while drawing, following the stroke tip with the spring follow; at completion it widens a little so the full drawing is visible for 0.8 s.
5. Click **Done**. The drawing must be inserted into a **side-by-side media row next to the note text** (right-aligned, size M), the text reflows, and nothing overlaps. Camera frames the block + drawing, hold 1 s.
6. Verify by screenshot that the saved drawing matches the strokes drawn (not an old scene) and that no text elements exist in the scene JSON.

**Forbidden:** `excalidrawAPI.updateScene`, pasting pre-made JSON, loading a stored scene, or any shortcut that makes strokes appear without real pointer input.

---

## 8. Capture Reliability Additions

- Scenes start from a known state; scene 3 starts from an account with no VLSI subject so the creation is live. Scenes 4–7 start from the topic created in scene 3 (or a freshly created identical topic seeded **empty**).
- After each scripted action, assert the expected DOM result (e.g. block exists, text typed, modal open) before continuing; fail the take otherwise and retry.
- Disable the app's own heavy dimming where it hurts framing; hide scrollbars; no toasts left on screen.
- Pre-warm all routes/chunks. Record at least 0.5 s of stable handles before and after each action so the director has holds.
- Re-record only failed scenes: `npm run capture:scene -- 06-excalidraw`.

---

## 9. QA Gates v2 (all must pass with evidence)

1. **Framing check** passes (section 3): target inside crop at 10 fps, crop inside clip, cursor click points inside targets.
2. **Calibration test** passes (section 2).
3. **Legibility check:** for each "read this" shot, measure effective text height ≥ 26 px in the output (use the bbox of a text element × zoom × output scale).
4. **Dead-frame check:** no blank/white/near-identical-frame run > 0.4 s; no frame where > 60 % of pixels are pure white (blank canvas) unless intentional.
5. **Excalidraw check:** drawing was made with real pointer events (event log has ≥ 12 strokes), scene JSON has no text elements, and the final media row sits beside text without overlap.
6. **Audio sync check:** detect SFX onsets in the final mix and compare with event times mapped through `timeMap`; ≥ 95 % within ±2 frames (33 ms); report outliers. Also report LUFS/true peak/LRA and verify no repeated loop shorter than 20 s.
7. **Story check:** the shot order and durations match section 5 (±10 %), every shot has See → Do → Result.
8. v1 checks still apply: 60 fps CFR, 1920×1080 and 1080×1080, 85–100 s, no overlay text, no PII, no spinners, no scrollbars, smooth transitions.
9. **Human-view review:** write `review/final.md` summarising what you saw in the contact sheets of the final render and any remaining issues. If any defect remains, fix and re-render instead of reporting success.

---

## 10. Phases (v2)

1. **Autopsy:** analyse the v1 render (frames, audio envelope), confirm or correct section 0, and report root causes found in the code.
2. **Foundations:** calibration test, coordinate conversion function with tests, cursor-less capture + pointer log.
3. **Camera & cursor v2:** director, framing table, Remotion camera/cursor, debug render, framing-check script. Test on the existing clips first and fix until the check passes.
4. **Re-shoot scenes** per sections 5, 7, 8 (login, hierarchy and others only if they fail the new gates). Review contact sheets for each scene.
5. **Remotion assembly:** logo, payoff preview, transitions, speed ramps, `timeMap`, phone frame.
6. **Audio v2:** SFX through `timeMap`, music handling and beat snap, mix, audio sync check.
7. **Render & export:** 16:9, 1:1, small copy, thumbnail.
8. **QA gates v2 + final review**, then report.

After every phase: show evidence (contact sheets you viewed, check outputs) and the defect list status.

---

## 11. Skills

Update or create these skills in `.agent/skills/` so the lessons stick (keep each < 120 lines):
- `camera-director` — **update** with sections 2–4 (coordinate truth, clamp/contain rules, framing table, debug mode).
- `browser-capture-rig` — **update**: cursor-less capture, pointer log, calibration test, settle-before-bbox rule, no injected content.
- `excalidraw-live-drawing` — **new**: section 7 end to end, forbidden shortcuts, tool-selection by toolbar clicks, stroke interpolation helper.
- `video-audio-sfx` — **update**: `timeMap`, event-synced SFX list, beat snap, mix targets, sync check.
- `frame-review-protocol` — **new**: contact-sheet generation, what to look for (crops, blanks, unreadable text, jumps), defect log format, "no phase proceeds with open defects".
- `social-export-qa` — **update** with section 9 gates.
