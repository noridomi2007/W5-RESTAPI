---
name: swarm-cursor-choreography
description: "Use when designing memorable, high-craft interactive portfolios, developer showcases, or design-tool-inspired landing pages featuring multiplayer cursor choreography, Figma-style blueprint guides, live-build reveal animations, ruler coordinates, and tactile micro-interactions without AI slop."
---

# Swarm Cursor & Blueprint Choreography Skill

Design and engineer interactive web experiences inspired by collaborative design canvases (such as Figma multiplayer cursors and the live-building choreography popularized by Joel Califa's Swarm concept and `DhvanilPatel/swarm-cursors`).

> **Attribution & Clean-Room Rule:** This skill captures the *interaction design principles, visual grammar, and original React/CSS/Canvas architecture*. Never copy unlicensed third-party scripts verbatim; always implement clean, original, lightweight components tailored to the target site.

---

## 1. Visual Grammar (Design-Tool Craft, Zero AI Slop)

Use a restrained, purposeful **architectural canvas** aesthetic instead of generic neon glows or purple-on-navy gradients:

- **Surface & Grid:** Crisp light drafting paper (`#F8F7F4` / `#FAFAFA`) or calibrated studio dark (`#111214` / `#141518`) paired with subtle `1px` architectural hairlines (`rgba(128,128,128,0.12)`) — never loud glowing grids.
- **Blueprint Annotations:** Small, monospaced `W × H` bounding badges, pixel-coordinate rulers (`0`, `160`, `320`...), selection handles (`4px` corner squares in crisp Figma blue `#0D99FF`), and hairline spacing guides (`#F24822`) that appear *only* during active inspection or choreography phases.
- **Typography Pairing:** Pair a sharp editorial/geometric display sans (e.g., `Geist`, `Plus Jakarta Sans`, `Space Grotesk`, or `Instrument Serif` for contrast) with a crisp monospace (`JetBrains Mono` / `IBM Plex Mono`) exclusively for technical coordinates, metadata, and cursor labels.
- **Cursor Palette:** Distinct, high-contrast named cursors (2–5 agents max on a portfolio hero so it feels orchestrated, never cluttered) with subtle pill name tags (`Designer`, `Frontend`, `Architect`) and crisp white stroke outlines.

---

## 2. Core Choreography Patterns

### A. Blueprint-to-Live Reveal (Hero Entrance)
Instead of generic `fadeInUp` on every div, stage a short (1.2s–2.0s), interruptible **construction sequence**:
1. **Frame Sketch (`0ms–450ms`):** A cursor drags out the primary hero frame with a subtle dashed/blue selection box and live `W × H` pill badge.
2. **Type & Snap (`450ms–1100ms`):** A second cursor places/types the hero headline or snaps it cleanly onto a horizontal alignment guide (which fades out once settled).
3. **Commit to Live (`1100ms–1600ms`):** Selection handles dissolve, true fills/typography settle cleanly, and the page is 100% interactive immediately — **never block scrolling or clicking during intro animations**.

### B. Interactive "Inspect / Rebuild" Toggle (Signature Portfolio Feature)
Give visitors an optional toolbar pill (e.g., `Blueprint Mode` / `Replay Build`, shortcut `Shift + B`):
- **Normal Mode:** Clean, distraction-free reading and interaction.
- **Blueprint Mode:** Reveals live component bounding boxes, spacing measurements, and lets a small swarm of ambient cursors trace sections as the user scrolls — turning the portfolio itself into a live demonstration of frontend engineering craft.

### C. Scroll-Aware Cursor Agents (Lightweight React Implementation)
- Animate cursors strictly via GPU-composited `transform: translate3d(x, y, 0)` inside a `pointer-events: none` overlay (`position: fixed; inset: 0; z-index: 40`).
- Use `IntersectionObserver` to trigger section-level choreography only when sections enter the viewport.
- Drive smooth cursor movement with critically damped interpolation (`lerp` or spring physics in `requestAnimationFrame`) rather than linear CSS transitions.
- Avoid DOM thrashing: cache `getBoundingClientRect()` on resize/scroll settle rather than querying layout every frame.

---

## 3. Performance, Restraint & Accessibility Checklist

Before shipping any cursor or blueprint animation:
- [ ] **`prefers-reduced-motion: reduce`:** Automatically disable animated cursor flights and show the final static layout immediately.
- [ ] **Touch / Mobile Guard:** Disable ambient cursor overlays on coarse-pointer devices (`@media (hover: none)` / `pointer: coarse`) so they never obscure mobile content.
- [ ] **Instant Interactivity:** Text, links, and buttons must remain selectable and clickable from frame 0 (`pointer-events: none` on all decorative layers).
- [ ] **60fps Discipline:** Animate only `transform` and `opacity`; pause `requestAnimationFrame` loops when `document.hidden` is true or when choreography completes.
- [ ] **Optional Sound:** If subtle UI sound effects are added via Web Audio API, keep them **muted by default** and unlock strictly on explicit user click.
