---
name: video-audio-sfx
description: Single timeMap-synced audio pipeline for SFX, dynamic music/room-tone mix (~-16 LUFS, LRA >= 4 LU), and automated onset sync verification.
---

# Video Audio & SFX (v2)

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT_V2.md` (section 6).

## Single `timeMap` Source of Truth
- Build `timeMap(sceneName, rawClipMs) -> finalTimelineMs` accounting for trims, speed ramps (`playbackRate`), holds, and scene offsets in `timeline.ts`.
- **Every** SFX and beat snap must be placed via `timeMap` — never from raw event timestamps.

## Music & Room Tone
- If `video/assets/music.mp3` exists: normalize, duck `3–4 dB` under SFX bursts, fade in `0.5 s`, fade out `1.5 s`, and snap major scene/camera transitions to nearest beat (`±150 ms`) by adjusting hold durations.
- **If no `music.mp3` is present:** **Do NOT synthesize a looped pad.** Output an **SFX-only mix with subtle natural room tone** and tell the user to drop a royalty-free track (~100–110 BPM) at `video/assets/music.mp3` and re-run `npm run render`.

## Event-Synced SFX (Humanised ±2 dB & micro-pitch)
- Soft pen-scratch bursts **only while characters are typed/drawn** (muted during `>= 3×` speed ramps).
- Light click ticks on `click` events, soft toggle ticks on switches.
- Gentle whoosh on major camera moves, paper-slide on block add/reorder, soft pop on hierarchy creation, warm chime on formula/drawing/share reveals, ink-draw swish on logo.
- **Targets:** `~ -16 LUFS`, true peak `<= -1.5 dBTP`, `LRA >= 4 LU`, `>= 95%` SFX onsets within `±2 frames` (`33 ms`) of mapped events.
