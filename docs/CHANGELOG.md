# Changelog

## 1.2.0 — 2026-12-17

- **2D plant character (`?mirror=character`, opt-in)** (`app/character.js`): the visitor appears as a flat, ink-outlined plant person in the garden's style, driven by their pose — green plant skin, stem neck and arms, leaf hands, leafy hair and a sprout that blooms; shirt colour sampled from the camera; one look per visitor. Shown in the opening mirror (its snapshot becomes the portrait), in the in-game "Show me" corner box instead of the webcam, and big in the sky.
- **Weather moods**: in the sky the character is the weather — glows as the sun (replacing the sun disc), cries happy tears in the rain with the sun peeking out, or sad tears under a storm cloud when the garden is struggling.
- Tried and dropped: a live AI-stylized webcam feed (Real-Time LCM / SD-Turbo, laggy and off-style on the M1 Max) and an "island" filter look.

## 1.1.0 — 2026-12-17

Winter Show build.

- **Show mode (`?show`)**: one collective ITP garden every visitor tends in turn (unlimited seeds, backed up to Firestore). Each visit: opening mirror with a countdown portrait → tend the garden (per-visitor harvest tally, "I'm done" button) → goodbye screen with portrait, harvest, QR code and optional email link. Operator keys E / N / Space.
- **Gemini portraits** (`app/paint.js`): a plain camera frame is painted into an animated plant spirit while the visitor gardens; revealed on the goodbye screen and their take-home page. Key stored only in the show laptop's browser (`?show&gemini=KEY`).
- **Take-home page** (`app/take.html`): portrait (live-updates when the painting lands), seeds and fruit as real-plant cards, guide to every plant.
- **Real plant info**: 3 openly licensed iNaturalist photos per species with credits, Wikipedia summaries, hand-written "known for" and uses (`tools/fetch-plants.mjs` → `app/plant-info.js`). The in-game plant card shows a real photo.
- **Gestures**: hands on head also brings the sun; one missed frame no longer resets the O; 1280×720 camera and MoveNet Thunder (`?fast` for Lightning); body smoothing off so chops register; easier pinch; hover-to-select with a filling ring (`?hover=off`); debug overlay on `D`.

## 1.0.0 — 2026-11-03

Class version (Shared Minds, Assignment 8): a field tended with body gestures — O for sun, back of hand for rain, shaken OK sign to sow, pinch to select/pick, karate chop to cut, fist to drag, point to choose seeds. Market, coins, five farm locations, Firebase save with Google sign-in. Frozen in `original/`.
