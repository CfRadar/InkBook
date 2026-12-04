---
name: notebook-theme
description: Notebook look-and-feel design system (paper, ink, block palette, motion). Use when building or styling any UI.
---

# Notebook Theme (Design System)

Reference `context/NOTEBOOK_APP_CONTEXT.md` (section 7) for exact values.

## CSS Variables (`client/src/styles/theme.css`)
Define all theme colours as CSS variables so paper/night themes switch instantly:
- `--paper-bg: #fbf8f1` (warm off-white)
- `--paper-line: #cfd8e8` (ruled lines every 32px)
- `--paper-margin: #e8a0a0` (vertical red margin line)
- `--ink-black: #1a1a1a` (soft black)
- `--ink-blue: #1f3fbf` (ballpoint blue)
- `--cover-bg`, `--tab-bg`, `--tab-active`, `--border-soft`, `--shadow-paper`
- Pastel block palette defaults:
  - Red `#f9d6d5` (Q default), Orange `#fde4c8`, Yellow `#fff3b0`, Green `#d4efd2` (A default),
  - Teal `#cdeeea`, Blue `#d6e6fa`, Purple `#e4d9f5`, Pink `#f8d9ea`, Grey `#e7e5e0`.

## Paper Variants & Decorations
- Support `ruled` (32px horizontal lines), `grid` (32px square grid), `dotted` (16px/24px dots), and `plain`.
- Subtle paper grain via lightweight CSS radial/linear gradient (no heavy images).
- Left edge of centre page: subtle spiral binding / hole-punch rings + optional vertical red margin line.

## Ink & Typography
- Self-host handwriting fonts (`@fontsource/kalam`, `@fontsource/patrick-hand`, `@fontsource/caveat` or local woff2) — no runtime CDN dependency.
- Subtle ink bleed: `text-shadow: 0 0 0.4px currentColor;` (keep performant).
- UI chrome (toolbars, labels, shortcuts) uses clean sans-serif; notebook content uses the selected handwriting font.

## Sidebar & Tabs
- Left sidebar: leather/cardboard cover aesthetic; layers rendered as stacked index dividers with slight overlap, rounded right tabs, and subtle drop shadows.

## Motion & Accessibility
- Transitions: `150ms–200ms ease-out`; honour `@media (prefers-reduced-motion: reduce)`.
- Ensure ink (`#1a1a1a` / `#1f3fbf`) has high contrast against all pastel block backgrounds.
- Visible focus rings, `aria-label` on icon buttons, full keyboard navigation.

## Component Checklist
- Does it use CSS variables instead of hardcoded colours?
- Does it look/feel tactile (soft shadows, rounded paper edges, ink colours)?
- Are colours user-editable where applicable (blocks, Q&A)?
