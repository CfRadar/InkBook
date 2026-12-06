---
name: remotion-motion-design
description: Remotion 60 fps composition architecture, timeline.ts, InkBook SVG stroke-draw logo reveal/outro, device/phone frames, eased camera transforms, speed ramps, and wordless enforcement.
---

# Remotion Motion Design

Reference `context/INKBOOK_PROMO_VIDEO_CONTEXT.md` (sections 8, 9, 10).

## Structure (`video/remotion/src/`)
- `lib/timeline.ts` — single source of truth for all scene durations and transitions in frames (60 fps, ~80–90 s total).
- `lib/easing.ts` — `cubic-bezier(0.22, 1, 0.36, 1)`, spring presets (`damping: 20, stiffness: 145, mass: 1`), subpixel camera interpolation.
- `scenes/LogoIntro.tsx` & `Outro.tsx` — SVG stroke-draw (`stroke-dashoffset`) of the InkBook logo + pen-nib lead dot + fill fade + blue ink underline sweep. Outro runs at 70% duration (faster).
- `scenes/ClipScene.tsx` — `OffthreadVideo` with `translate3d(...) scale(...)` camera keyframes, `will-change: transform`, optional speed-ramp curves for long typing.
- `components/DeviceFrame.tsx` & `PhoneFrame.tsx` — clean rounded frame (~20 px radius at 1080p) with layered shadow, zero fake URL bar or text.
- `components/Background.tsx` — warm paper `#fbf8f1`, light vignette, slow drifting low-opacity pastel shapes.
- **Transitions:** ~12-frame scale + soft-blur crossfades or match-cut zooms. Never hard cuts or black flashes.
- **Wordless rule:** Zero overlay titles, captions, or labels anywhere.
