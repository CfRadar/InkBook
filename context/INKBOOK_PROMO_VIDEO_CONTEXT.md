# InkBook — Wordless Promo Motion Video (Project Context)

> Single source of truth for the promo video. Read fully before doing anything.
> Also read `context/INKBOOK_FEATURE_GUIDE.md` (the app's feature guide) so every shot matches real, implemented features.
> Build in the phases of section 14. Create the skills of section 15 before writing code.

---

## 1. Goal

Produce a polished, **very smooth**, **wordless** motion video (~80–90 s) that shows what InkBook is and how to use it, from logo reveal to every major feature. It will be posted on **LinkedIn and X**, so it must work **muted** and hook the viewer in the first 3 seconds.

The viewer should understand, purely from visuals: *"This is a notebook-style notes app. I organise Subject → Unit → Topic, write colourful ink notes, add formulas/drawings/images/videos, practise Q&A and PYQs, study with a timer and calendar, and share notes."*

---

## 2. Hard Constraints

1. **No words as video overlay.** No titles, captions, subtitles, narration, labels or callout text. Communicate with motion, zoom, highlight rings, icons, colour and cursor behaviour only.
   - Allowed text: the logo/wordmark in the intro and outro, and text that naturally lives inside the app (the notes being written, subject names, etc.). Keep in-app text short, large enough to read, and never more than needed.
   - Drawings made in Excalidraw must contain **no text** (shapes, arrows, curves, graphs only).
2. **Smoothness is the top priority.** Final output **60 fps**, constant frame rate, 1920×1080 master. No stutter, no dropped frames, no spinners, no loading states, no cold-start waits, no visible scrollbars.
3. **Zero jank in motion design**: all moves use easing (spring or cubic-bezier), never linear. Nothing teleports. Cursor travels on curved paths.
4. **Length:** 80–90 s (X limit is 2:20; LinkedIn performs best under 90 s).
5. **No private data.** Use only a dedicated demo account and seeded demo content. Never show real credentials, the password in plain text, emails, tokens or the real account's data. Mask password characters.
6. **Reproducible:** the whole video must be re-renderable with one command from scripts. No manual editing steps.

---

## 3. Inputs the Human Provides

- `context/INKBOOK_FEATURE_GUIDE.md` — feature guide of the app.
- `context/vlsi notes.pdf` — PDF of **VLSI** study notes (the filename contains a space, so always quote or escape the path). Use it as the **content source** for the notes written in the notes-creation shot (section 8, shots 3–4) and for the Q&A/PYQ shots. The main demo subject is **VLSI Design**.
- Optionally `assets/logo.svg|png` and `assets/music.mp3`. If no logo file is provided, locate the logo used in the app (auth page / header in `client/`) and reuse it; if it is not extractable, recreate it faithfully as SVG.
- Running app: **local dev** is preferred (no cold start): client on Vite dev server, server on Express, MongoDB running. The deployed app (`ink-book-server.vercel.app`) can be used only after warming the server up and verifying it responds instantly.
- **Chrome access** for Antigravity (browser subagent / extension). Use it to **inspect the live UI, discover selectors, and visually verify** scenes. The final capture is done by a deterministic script (section 6), not by hand-driving the browser.

---

## 4. Approach (Pipeline)

```
[Seed demo data] → [Capture rig: scripted browser, cursor overlay, event log]
        → [Per-scene clips (60 fps) + events.json]
        → [Camera director: events → zoom/pan keyframes]
        → [Remotion composition: logo intro, device frame, camera, transitions, audio]
        → [Render: 16:9 master + 1:1 version + thumbnail]
        → [Automated QA: smoothness + checklist]
```

Why this way: capturing at high resolution and doing **zoom/pan in post** gives buttery, perfectly eased camera moves that real-browser zoom can never match, and each scene can be re-shot independently.

---

## 5. Repository Structure (new folder `video/` at repo root)

```
video/
├─ package.json                # scripts: seed, capture, capture:scene, render, render:square, qa, all
├─ assets/                     # logo, music (provided by human); the notes PDF is at context/vlsi notes.pdf
├─ seed/                       # demo user + demo content builders (API-based)
├─ capture/
│  ├─ rig.ts                   # browser launch, tab-capture recorder, cursor overlay, event logger
│  ├─ human.ts                 # human-like mouse paths, typing cadence, scrolling
│  ├─ scenes/                  # 01-login.ts … 11-export-mobile.ts (one file per scene)
│  └─ out/                     # raw clips (.webm→.mp4) + events/*.json (gitignored)
├─ director/
│  └─ camera.ts                # events.json → camera keyframes json
├─ remotion/
│  ├─ src/Root.tsx
│  ├─ src/compositions/Main16x9.tsx, Square1x1.tsx
│  ├─ src/scenes/              # LogoIntro, ClipScene, Outro
│  ├─ src/components/          # DeviceFrame, Background, Cursor, Ripple, HighlightRing, PhoneFrame
│  └─ src/lib/                 # easing, camera interpolation, timeline
├─ qa/                         # frame-rate/duration checks, contact-sheet generator
└─ out/                        # final renders (gitignored)
```

---

## 6. Capture Rig Specification

### 6.1 Browser & recording
- Use **Playwright (Chromium)**, headed, viewport **2560×1440**, `deviceScaleFactor: 1`, so there is enough resolution to zoom up to ~2.2× in post and still downscale crisply to 1080p.
- Record via **in-page tab capture** (`getDisplayMedia` + `MediaRecorder`, VP9, high bitrate, 60 fps) using Chromium flags such as `--auto-accept-this-tab-capture`, `--use-fake-ui-for-media-stream`, `--enable-usermedia-screen-capturing`, `--allowlisted-extension-id` as needed. Playwright's built-in `recordVideo` is only ~25 fps and must **not** be the primary recorder.
- Fallback order if tab capture fails: CDP `Page.startScreencast` with timestamp-based frame resampling → ffmpeg screen-grab. Document which method was used.
- After capture, transcode with ffmpeg (use `npx remotion ffmpeg` if system ffmpeg is missing) to **constant 60 fps H.264 MP4**, `-vsync cfr`, `yuv420p`, high quality (CRF ≤ 14), so Remotion gets stable timestamps.
- Hide scrollbars (CSS injected), hide the Playwright/automation banner, disable animations that are only dev artefacts, disable Vite error overlay and React dev warnings overlays.

### 6.2 Cursor & interaction layer (injected into page)
- Draw a **custom cursor overlay** in page (real cursor is not captured): clean arrow, subtle shadow, slightly larger than default.
- **Click ripple** (soft expanding ring) on every click; **key-press** feedback is not shown as text.
- The cursor moves along **curved bezier paths** with ease-in-out, tiny overshoot-and-settle near targets, speed proportional to distance, and short natural pauses before clicks. Never straight lines, never instant jumps.
- **Typing** cadence: variable inter-key delay (45–110 ms), occasional micro-pauses, no typos. Long passages may be time-remapped (speed ramp) in post.
- Scrolling uses smooth eased wheel steps, never jump scrolling.
- Pre-warm everything before recording starts (open each route once, load fonts, load KaTeX/Excalidraw chunks) so no lazy-load flashes or skeletons are visible.

### 6.3 Event log (for the camera director)
Every action writes to `events/<scene>.json`:

```ts
type Ev = { t: number /*ms from clip start*/; type: 'move'|'click'|'type'|'drag'|'scroll'|'hold';
            bbox?: {x:number;y:number;w:number;h:number}; /* element or typed region in capture px */
            focus?: 'point'|'region'|'wide'; note?: string };
```
`bbox` must be the real bounding box of the target element, read from the DOM at action time.

### 6.4 Reliability
- Each scene starts from a **known seeded state** (via API/seed script) and can be re-captured alone: `npm run capture:scene -- 04-notes`.
- Prefer stable selectors (`data-testid` or role/aria). If missing, you may **add `data-testid` attributes to the client code** (non-visual, safe) and list the changes.
- Retries with assertion checks (element visible, text typed) so a flaky run never silently ships a broken clip.

---

## 7. Demo Data & Account

- Create a dedicated user `demo_ink` (password from `video/.env`, never hard-coded in repo or shown on screen). A second user `demo_friend` is used in the sharing shot.
- Seed (idempotent, via the app's real API) a believable notebook: 3–4 subjects with different colours (e.g. Physics, Maths, Chemistry), each with units and topics; at least one **PYQ** topic with a few tagged questions; one calendar event or two; a few items in Trash for the restore shot (optional).
- **Notes content comes from `context/vlsi notes.pdf`:** extract text (and, if useful, a figure by cropping a rasterised PDF page), then choose a single focused VLSI topic that is visual and short, for example a **CMOS inverter** (pull-up PMOS / pull-down NMOS, switching, noise margin) or **MOSFET basics / CMOS power and delay**. Prefer whichever topic in the PDF has a clear formula and a simple diagram. Prepare `video/seed/notes-script.ts` that defines exactly what will be typed live: a heading, 3–5 short lines, a bullet list, a highlighted key term, a short table (for example NMOS vs PMOS, or input/output logic levels of an inverter), **one KaTeX formula** from the chosen topic (for example dynamic power `P = \alpha C V_{DD}^2 f`, or a drain-current / delay expression found in the PDF), and which ink colour is used for each segment. Keep text concise and high-contrast so it reads at video scale.
- **Excalidraw drawing for VLSI (text-free):** draw a simple CMOS inverter-style sketch using only lines, circles, rectangles and arrows (transistor symbols, supply rail, ground rail, input and output wires). Do not add any labels or text inside the drawing.
- **Seed subjects:** make the first subject **VLSI Design** (e.g. units like *MOS Transistor*, *CMOS Logic*, *Timing and Power*; topics from the PDF's chapters), plus 2 other subjects (e.g. *Digital Electronics*, *Signals*) for visual variety. The PYQ topic should be a VLSI PYQ sheet with questions and short answers drawn from the PDF.
- Q&A / PYQ content: 2–3 questions with short answers derived from the same PDF.
- If the PDF has an image or diagram, use it as the uploaded image. Otherwise generate a clean neutral image/diagram without text.

---

## 8. Storyboard (wordless, ~85 s)

Visual world: warm paper background (`#fbf8f1`), soft vignette, app shown in a rounded **device frame** with a gentle shadow, floating slightly over the paper-textured backdrop. Camera movements are continuous; scene changes use **match-cut zooms** or short (≈12-frame) scale+soft-blur crossfades, never hard flashes or black dips.

| # | Scene | Dur | What happens (visual language only) |
|---|---|---|---|
| 0 | **Logo reveal** | 4 s | Ink draws the InkBook logo stroke-by-stroke (pen-like path animation), a tiny ink splash/bleed settles, logo scales gently; paper texture fades in; camera pushes into the logo then through it into the app. **Hook within 3 s.** |
| 1 | **Login** | 5 s | Leather notebook cover on the auth page; cursor types username, password appears as dots, eye toggle clicked briefly, button press, cover opens / transition into the workspace. |
| 2 | **Hierarchy** | 9 s | Left sidebar layers. Create a Subject (colour dot picks a colour), hover collapsed vertical strip → it expands smoothly; add Unit; add Topic (Notes type); quick drag-reorder; camera tracks the sidebar then pulls back to reveal the 3-column workspace. |
| 3 | **Notes writing** | 14 s | Camera zooms to the page. New colour block (colour picked first), handwriting text appears in **black ink**, switch to **blue**, **red**, **green** ink (pen shortcuts), heading, bullets, highlight, a second block in another colour; block drag-reorder and collapse once. Speed-ramp long typing. |
| 4 | **Rich content** | 13 s | Insert table (grid picker), KaTeX formula via modal (symbol buttons, live preview, insert), Excalidraw drawing (simple text-free sketch, close modal, result appears), image drop/paste into a side-by-side media row (alignment change Left→Right, size S→L), then a free-floating image dragged and resized with snap. |
| 5 | **YouTube** | 5 s | Paste a YouTube link, inline pill appears, click Convert to Video → embedded; hover pop-out → floating player window dragged to the corner and resized. |
| 6 | **Q&A panel** | 6 s | Right panel: add Q (red) and A (green) written live; toggle **Test Mode**: answers hide; click Reveal Answer; expand panel full-centre and back. |
| 7 | **PYQ sheet** | 6 s | Open the PYQ topic: sheet of questions, tag filter chips cycle (All → Done → Pending), tick one Done, bulk-import glimpse. |
| 8 | **Study tools** | 7 s | Study timer starts, calendar modal opens with coloured events and one event added, `Ctrl+K` search finds a note (type a short word, results highlight), Study Lock toggled (formatting bar disappears and returns). |
| 9 | **Sharing** | 6 s | Share modal: type friend username, choose scope, confirm. Cut (match zoom) to the friend's workspace with the **Shared with me** section; open the note; cursor tries to edit and nothing changes (read-only) — shown by calm lock icon motion, no text. |
| 10 | **Export & mobile** | 6 s | Print/PDF export modal with a quick preview scroll; Trash restore glimpse; then the layout morphs into a **phone frame** showing slide-over drawers (hierarchy left, Q&A right) on a narrow viewport. |
| 11 | **Outro** | 4 s | Camera pulls back to a collage of the colourful pages; logo reappears with the same ink animation; hold 1 s. |

Total ≈ 85 s. If it runs long, speed-ramp or trim scenes 8–10 first, never scenes 0–4.

**Camera rules (director):**
- Zoom to **1.5–2.2×** on the region being acted on; start moving ~300 ms **before** the action; settle with an ease-out; hold; then ease out to wide when the action ends.
- Follow cursor/typing region with a **damped follow** (spring), never a rigid lock.
- Never zoom into blur: capture resolution must support the zoom level (check effective px ≥ 1080p output).
- Keep the active element in the **rule-of-thirds** zone, away from the frame edge.
- Max one big camera move per 2–3 s; use micro-drift (≈1–2% slow scale) during holds so frames never feel frozen.

---

## 9. Motion Design Language

- **Easing:** primary `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out-expo-like) for entrances/zooms; springs (`damping ≈ 18–22`, `stiffness ≈ 120–170`, `mass ≈ 1`) for the camera follow and device frame; ease-in-out for cursor travel. No linear motion except constant-rate progress.
- **Palette:** from the app: paper `#fbf8f1`, ink black `#1a1a1a`, blue `#1f3fbf`, red/green pen colours as implemented, pastel block colours (red `#f9d6d5`, orange `#fde4c8`, yellow `#fff3b0`, green `#d4efd2`, teal `#cdeeea`, blue `#d6e6fa`, purple `#e4d9f5`, pink `#f8d9ea`). Verify against the real CSS/variables in `client/` and match the real values.
- **Backdrop:** soft paper texture, very slow parallax drift, light vignette; occasional floating pastel note shapes (like the auth page) at low opacity, never competing with the app.
- **Device frame:** rounded corners (~20 px at 1080p), soft layered shadow, no fake browser text/URL bar (a plain frame, no words).
- **Attention cues instead of text:** a thin glowing **highlight ring** or soft pulse around the element about to be used; subtle dimming of the surroundings during close-ups.
- **Logo animation:** SVG stroke-draw (`stroke-dashoffset`) in ink black with a slight pen-nib lead dot, then fill fades in, brief blue ink underline sweep. Outro reuses the identical animation (play faster, 70%).
- **Speed ramps:** time-remap long typing/drawing to 2–4× with smooth ramp-in/out (never abrupt), and slow down slightly (0.85×) on the "wow" moments (formula appears, drawing completes).
- **Colour grading:** none heavy. Slight warmth, gentle contrast; text must stay crisp.

---

## 10. Remotion Composition Spec

- Compositions: `Main16x9` (1920×1080, 60 fps) and `Square1x1` (1080×1080, 60 fps) sharing the same timeline. For the square version, the camera director recomputes crops so the active region stays centred (no letterboxing, no stretching).
- Each scene = `<ClipScene clip="…mp4" camera="…json" />`: plays the clip with `OffthreadVideo`, applies **camera transform** (scale + translate, interpolated between keyframes with the easing above, `transform-origin` set properly, `will-change: transform`), renders cursor/ripple only if not baked into the clip (prefer baked-in to avoid mismatch; the overlay in the rig already handles it).
- Subpixel-smooth transforms only (use CSS `transform: translate3d() scale()`; no integer rounding of positions).
- Transitions: ~12-frame match-cut or scale+blur crossfades between scenes, implemented with matching easing.
- Speed ramps via `playbackRate` curves or pre-computed time-remap with frame blending (use `ffmpeg minterpolate` or `tblend` only if needed and visually clean; otherwise duplicate-free remap).
- Phone frame for scene 10: a minimal rounded rectangle phone mockup without brand marks or text.
- Audio: see section 11.
- All durations are defined in one `timeline.ts` file in frames so they can be tuned in one place.

---

## 11. Audio

- Must work **muted**, but sound improves engagement.
- If `assets/music.mp3` exists, use it: fade in 0.5 s, fade out 1.5 s, duck nothing (no voice). Normalise to about **-16 LUFS**.
- If not provided, do **not** download copyrighted music. Generate a subtle original ambient track and soft UI sound cues (soft pen scratch for ink draw, light tick for clicks, gentle whoosh for camera pushes, a soft chime on the formula/drawing reveal) using code (e.g. synthesised with WebAudio/OfflineAudioContext or a small Node script) or leave a clearly marked silent music track slot and tell the human to add music (e.g. from a royalty-free library) and re-run the render.
- SFX must be quiet, in sync with visual events (use the events.json times), never loud or repetitive.

---

## 12. Export Specs (LinkedIn & X)

| Deliverable | Spec |
|---|---|
| `inkbook-promo-16x9.mp4` | 1920×1080, 60 fps, H.264 High, `yuv420p`, ~10–12 Mbps video, AAC 192 kbps, 48 kHz, `-movflags +faststart` |
| `inkbook-promo-1x1.mp4` | 1080×1080, 60 fps, same codec settings (works for both feeds) |
| `inkbook-promo-16x9-small.mp4` | optional ≤ 8 Mbps copy under ~100 MB for quick upload |
| `thumbnail.png` | 1920×1080 frame from the best moment (e.g. page full of coloured blocks), crisp |

Both platforms accept these. Keep file size well under platform limits (X ≤ 512 MB, LinkedIn ≤ 5 GB). Make sure the first frames are visually strong (not a black frame) since feeds autoplay muted.

---

## 13. Quality & Smoothness Checklist (must pass)

1. Output is **constant 60 fps** (`ffprobe` check), correct resolution, duration 80–90 s, audio present and not clipping.
2. No dropped/duplicate-frame stutter: generate a **contact sheet** and a **frame-difference/motion plot** (script) and check there are no long frozen spans (>0.5 s without any motion) and no sudden jumps.
3. No visible text overlays, captions or subtitles anywhere. Only the logo wordmark and natural in-app text.
4. No spinners, skeletons, error toasts, dev overlays, cold-start screens, scrollbars or automation banners in any frame.
5. Cursor always visible during interactions, moves on curves, click ripples show on clicks.
6. Zooms never show blur/pixelation (effective source resolution ≥ output at the max zoom).
7. Every feature in section 8 appears at least once and works as in the real app (verified against the feature guide).
8. No real credentials/PII visible; password always masked.
9. Scene transitions are smooth, no black flashes.
10. Audio levels consistent, SFX sync within ±2 frames of visual events.
11. 1:1 version keeps the active region framed correctly in every scene.
12. `npm run all` reproduces the final files from scratch.

---

## 14. Build Phases (follow in order; commit after each; verify before moving on)

1. **Recon** — read feature guide; run app; use Chrome access to inspect UI, record selectors and any missing `data-testid`s; confirm local stack works; extract and summarise the PDF; decide the notes topic and write `notes-script.ts`.
2. **Scaffold `video/`** — package, TypeScript, Playwright, Remotion, scripts, `.env`, gitignore.
3. **Seed** — demo users and content via API; idempotent; verify in the UI.
4. **Capture rig** — tab-capture recorder at 60 fps, cursor overlay, ripples, human motion, event logger, transcode to CFR. Test with a 10-second sample and verify fps and smoothness.
5. **Scenes 1–11** — implement each scene script, capture individually, review frames (screenshots/contact sheets), re-shoot until clean.
6. **Director** — convert events to camera keyframes with the rules in section 8; preview.
7. **Remotion** — logo intro/outro, device frame, backdrop, scene clips with camera, transitions, speed ramps, phone frame; preview in Remotion Studio.
8. **Audio** — music/SFX per section 11.
9. **Render & export** — 16:9 master, 1:1, optional small copy, thumbnail.
10. **QA** — run section 13 checks, fix, re-render, then report.

After each phase, state what was done, show the evidence (frame grabs, ffprobe output) and what's next.

---

## 15. Antigravity Skills to Create (before writing code, in `.agent/skills/`)

Each skill = a folder with `SKILL.md` (YAML frontmatter `name`, `description`, then concise actionable instructions, < ~120 lines), referencing this file for details.

1. **`promo-video-conventions`** — folder structure of section 5, naming, TypeScript strict, scripts, `.env` handling, commit style, never commit raw clips/renders, one-command rebuild rule.
2. **`demo-seeding`** — demo users/data via the app's real API, idempotency, using the PDF as content source, `notes-script.ts` format, privacy rules (no real data, masked passwords).
3. **`browser-capture-rig`** — Playwright setup, tab-capture 60 fps recording and flags, fallbacks, CFR transcode, cursor overlay, ripples, bezier mouse paths, typing cadence, smooth scroll, pre-warming, event log schema, selector strategy and adding `data-testid`, using Chrome access only for inspection/verification.
4. **`camera-director`** — events→keyframes rules (zoom range, lead time, springs, rule-of-thirds, micro-drift), 1:1 recomputation, resolution-vs-zoom safety check.
5. **`remotion-motion-design`** — composition structure, `timeline.ts`, easing/spring presets, logo stroke-draw animation, device frame, backdrop, transitions, speed ramps, phone frame, wordless rule enforcement.
6. **`video-audio-sfx`** — music handling, loudness normalisation, event-synced SFX generation, licensing rules (no copyrighted downloads).
7. **`social-export-qa`** — LinkedIn/X export presets (ffmpeg commands), thumbnail generation, `ffprobe` checks, contact sheet, motion/freeze detection script, the checklist in section 13, and the phase report template.

---

## 16. Risks & Fallbacks

- **Tab capture blocked / low fps** → fall back per section 6.1 and report; never ship sub-60 fps without telling the human.
- **Selectors flaky** → add `data-testid` attributes (list them in the report).
- **Cold start/network delays** → use local stack; warm up deployed one if used.
- **Excalidraw or KaTeX lazy-load flashes** → pre-warm before recording; trim any flash in post.
- **Remotion licence** → free for individuals/small teams; mention it once in the final report. If Remotion cannot be used, fall back to an ffmpeg-only pipeline with the same camera keyframes.
- **Too long** → trim per section 8 priority order.
- **Sharing scene needs two sessions** → use two separate browser contexts (demo_ink and demo_friend) and composite with a match-cut.

---

## 17. Definition of Done

`npm run all` in `video/` produces the 16:9 and 1:1 MP4s and thumbnail; every item in section 13 passes with evidence; skills in section 15 exist and were used; a short README explains how to re-render, swap the PDF/notes script, swap music, and tweak timing.
