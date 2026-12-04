---
id: 14-record-wall
name: Record Wall (shelf of sleeves, pull one out)
repo: https://github.com/ryanpolasky/rycord
commit: d533fe644ea691e7a3b79499568b9ff1efaaab31   # 2026-11-24
demo: https://rycord.dev
demo_verified: "2026-12-03 works at 1440x900: HTTP 200, 0 console errors, 0 failed requests, WebGL canvas 1440x900; a Kallax-style wall of record spines lit by an LED strip; hovering a spine showed its title tag ('First Light'), clicking pulled the sleeve out, turned it to face the camera and opened the release panel (year, label, notes, tracklist). At 390x844 touch the site shows its own gate ('it leans on a mouse and a real screen … continue anyway') and no canvas until the visitor continues. The live site is the author's deployment of this repo; the repo itself was read, not built"
evidence_level: working-source
stack: "Next.js ^14.2.16, React ^18.3.1, three ^0.169.0, @react-three/fiber ^8.17.10, @react-three/drei ^9.117.0, @react-three/postprocessing ^2.16.4 (package.json ranges); Discogs API behind a server-side JSON/image cache"
licence: "MIT — LICENSE © 2026 Ryan Polasky"
copy_allowed: attribution
complexity: high
gsap_compatible: "yes, but nothing to share — all motion is hand-written critically damped springs in R3F useFrame; in a GSAP project the springs stay as they are or become quickTo/tweens"
tags: [records, vinyl, album, wall, shelf, gallery, 3d, three, r3f, hover, pull-out, collection]
runners_up:
  - https://github.com/risq/cratedigger
  - https://github.com/elixircorp/NotTheFinalVinyl
  - https://github.com/codrops/RecordPlayer
---

# 14 · Record Wall (shelf of sleeves, pull one out)

A collection shown as a physical wall of records: every item is a sleeve in a cubby,
hover nudges it, a click pulls it out to the viewer and turns it to show the cover, and
it slides back on dismiss. No canonical "record wall" source exists; the best real,
licensed and current one is **Rycord** by Ryan Polasky (2026, MIT): a Kallax shelf of a
few hundred real Discogs releases in a 3D room. The wall here is **spine-out**; a
face-out cover wall is the same layout and pull logic with the sleeves turned 90°.

Runners-up: `risq/cratedigger` (MIT, 2016, three + tween.js; records stand in wooden
crates, you flip through them with wheel/drag and click to lift one face-up; the live
demo works, with one mixed-content font error; old three API — study the interaction,
not the code); `elixircorp/NotTheFinalVinyl` (2024, **no licence**; a record label's
catalogue as a horizontal procession of sleeves where the vinyl slides out and a
Bandcamp player opens; live site works; loads two different three versions from two
CDNs); `codrops/RecordPlayer` (2016, Codrops licence; a DOM grid of records that opens
into a Web Audio record player — read, not run).

## How it works

Files: `components/Shelf.tsx` (grid geometry), `components/VinylRecord.tsx` (one sleeve:
hover, pull, spin), `components/Scene.tsx` (layout, keys, camera, panels),
`lib/performance.ts` (quality tiers).

1. **Grid.** `shelfCellCenter(col, row, cols, rows)` places cells of 0.33 × 0.36 × 0.33
   world units with shared 0.018 dividers; the boards are boxes with a procedural wood
   texture; the shelf group swallows clicks so a ray cannot pull a record through a
   board. Each release is a `VinylRecord` group at its cell position (one mesh per
   sleeve, not instanced).
2. **Hover.** A spring `hoverState` (ω 12) nudges the sleeve 0.02 toward the viewer and
   tilts it 0.14 rad; a DOM tooltip shows title/artist; cursor becomes a pointer.
3. **Pull.** On click a second spring `pullState` (ω 5.5 opening) drives three
   *overlapping* eased stages from one value `p`: extract out of the cell
   (`p 0→0.45`), travel and turn to face the camera (`0.20→0.85`), rise to a float
   target (`0.55→1`), with a small bob. After a 0.8 s still hold the record rocks ±0.16
   rad; it can be drag-spun with momentum and friction, or flipped to its back.
   Closing waits for the spin to settle, then retracts.
4. **Navigation.** Arrow keys step to the neighbouring release; empty-space click or
   the panel's close dismisses. `useFrame` returns immediately for records that are at
   rest, so a few hundred idle sleeves cost almost nothing per frame.
5. **Tiers.** `low/medium/high` from pointer/hover/UA (or `?quality=`): DPR
   `[0.75,1] / [0.9,1.2] / [1,1.5]`, dust motes off on low, shadows only for pulled
   records.

## Use when

- A collection where *browsing* is the pleasure and the physical object matters: an
  archive of sold cars as "sleeves" (photo, year, chassis), a model-year library, a
  wall of race liveries — each item has a front (image) and a back (facts).
- Desktop-led, exploratory pages where a visitor expects to spend time.

## Do not use when

- The visitor needs to compare, filter or scan quickly — a wall of 200 spines hides
  everything but one item; an inventory listing must stay a list/grid with real
  filters.
- Phones are the main audience: the author gates phones himself.
- There is no real collection to show (placeholder sleeves make the device the content).

## Performance

- Heavy page: Next.js + R3F + drei + postprocessing, a room with props, lights and
  shadows. The record logic itself is cheap (early exit when settled, shadows only on
  the active sleeve, procedural textures, cover images proxied and cached).
- One mesh per sleeve: fine at a few hundred; for thousands use `InstancedMesh` and
  promote the hovered/pulled one to its own mesh.
- Covers are fetched through the app's own cache (`/api/cover/[id]`) — keep that idea:
  never hot-link a third-party image CDN for hundreds of textures.

## Mobile

- The site detects phones and shows a gate that recommends a laptop (verified at 390);
  "continue anyway" starts the low tier. Scroll-wheel scanning and hover have no touch
  equivalent here.
- Our version needs a separately authored mobile: a horizontal swipe rail of covers
  (2D or a flat WebGL strip) with tap-to-open, not the 3D room.

## Accessibility

- Arrow-key stepping between records and real buttons in the panels (quality settings
  carry `aria-label`/`aria-expanded`); release facts are real text in the panel.
- The wall itself is canvas-only: there is no DOM list of the records, so screen-reader
  and keyboard users cannot reach an item without first opening one. Our version keeps
  a visually hidden (or visible, on mobile) list of links, each opening the same panel.
- Hover tooltips must have a focus equivalent.

## Reduced-motion fallback

Only the tooltip's CSS animation is disabled under `prefers-reduced-motion`; the
springs, bob, rock and dust run as usual. Designed fallback: no idle motion (no bob,
rock, dust or camera drift); a pull becomes a short cross-fade to the opened panel with
the cover shown flat; the wall stays still and fully navigable.

## Licence and attribution

MIT: copy and adapt with the notice kept. Album artwork and Discogs data are third-party
content fetched at runtime — not covered by the code licence, and not ours to reuse.
cratedigger is MIT (© 2015 Oz Conseil, © 2014 Daniel Tello); NotTheFinalVinyl has no
licence (study only); RecordPlayer is under the Codrops licence plus several CC-BY audio
and icon credits listed in its README.

## Implementation notes for our stack

- In a vanilla GSAP + Three.js project, port the mechanism, not the React tree: one
  `Group` per item at its cell centre; raycast on pointer move (throttled to rAF);
  hover = `gsap.quickTo` on `position.z` and `rotation.x`; pull = one timeline with
  overlapping position (extract → travel → float) and `rotation.y` (turn to camera)
  tweens, reversed on close. Pin three to the project's version.
- Render on demand: request a frame only while a tween is active or the pointer moves.
- `gsap.matchMedia()`: `(hover: hover) and (pointer: fine)` → the 3D wall; otherwise
  the 2D rail; reduced motion → static wall, panel cross-fade.
- Keep the DOM list of items as the source of truth (links with real titles); the
  canvas reads from it.
