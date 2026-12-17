# Changelog

## 1.1.0 — 2026-12-17

Winter Show build.

- **Show mode (`?show`)**: one collective ITP garden every visitor tends in turn (unlimited seeds, backed up to Firestore). Each visit: opening mirror with a countdown portrait → tend the garden (per-visitor harvest tally, "I'm done" button) → goodbye screen with portrait, harvest, QR code and optional email link. Operator keys E / N / Space.
- **Gemini portraits** (`app/paint.js`): a plain camera frame is painted into an animated plant spirit while the visitor gardens; revealed on the goodbye screen and their take-home page. Key stored only in the show laptop's browser (`?show&gemini=KEY`).
- **Take-home page** (`app/take.html`): portrait (live-updates when the painting lands), seeds and fruit as real-plant cards, guide to every plant.
- **Real plant info**: 3 openly licensed iNaturalist photos per species with credits, Wikipedia summaries, hand-written "known for" and uses (`tools/fetch-plants.mjs` → `app/plant-info.js`). The in-game plant card shows a real photo.
- **Gestures**: hands on head also brings the sun; one missed frame no longer resets the O; 1280×720 camera and MoveNet Thunder (`?fast` for Lightning); body smoothing off so chops register; easier pinch; hover-to-select with a filling ring (`?hover=off`); debug overlay on `D`.

## 1.0.0 — 2026-11-03

Class version (Shared Minds, Assignment 8): a field tended with body gestures — O for sun, back of hand for rain, shaken OK sign to sow, pinch to select/pick, karate chop to cut, fist to drag, point to choose seeds. Market, coins, five farm locations, Firebase save with Google sign-in. Frozen in `original/`.
