# Provenance — motion techniques catalog

- **Created:** 2026-12-03, for the Design DNA system (Alex's request: a curated library of
  advanced web interactions so agents stop defaulting to fade-up / translateY).
- **What this folder contains:** our own written descriptions only. **No third-party code,
  shaders, models, fonts or media were vendored.** Each source was cloned read-only outside
  the repository at the commit named in its entry, read, and not executed beyond opening
  its public demo (or, where noted, serving its repository statically without a build or
  install).
- **Sources and licences** — see each entry's front matter. In short: MIT (02 README-only,
  03, 04, 10), Unlicense (09), GSAP Standard "no charge" licence (07), no licence — study
  only (01, 05 code, 06, 08). 05 bundles CC-BY-4.0 models and Apple SF Pro fonts that are
  not reusable here.
- **Verification limits:** demos were opened in headless Chromium with software WebGL;
  tympanus.net and codepen.io answered with a Cloudflare bot check (HTTP 403), so 06 and
  the live page of 10 were not seen live. No real phones or GPUs were used. 08: no
  scroll-driven genie implementation was found anywhere; the entry documents the closest
  click-driven one and says so.
- **Not taken:** any install, any CDN `@latest`, any second animation system. The two
  requested names that did not match their content are recorded: the "liquid cursor"
  repository is a licence-less fork of `cortiz2894/mouse-effects` and a damped wave
  equation, not a fluid simulation; "GSAP scroll & clip-path" has clip-path in one of its
  seven effects.

- **Entries 11–20 (2026-12-03, the portfolio effects):** dot matrix reveal, liquid
  distortion, particle morph, record wall, rift transition, floral scramble, grid collage,
  book flip, warped grid, walkthrough zoom. Same method: cloned read-only outside the
  repository, read at the listed commit, demos opened in headless Chromium or the
  repository's prebuilt files served statically. Licences: MIT (11, 12, 13, 14, 15, 17,
  18, 19), GSAP Standard licence (16), none — study only (20). Approximations are labelled
  in the entry name: "floral scramble" and "warped grid" have no exact published
  implementation; the rift tear works between two images, not whole pages. tympanus.net
  answered 403 to automation throughout. Each entry carries an `evidence_level`
  (README, "Evidence levels"); a listing is not a production-readiness claim.
