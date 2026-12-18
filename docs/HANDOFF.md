# Handoff — Human Nature

## Stack
Plain HTML/CSS/ES modules, no build step. Hosted on GitHub Pages from `main` (https://sixbythree.github.io/human-nature/). ml5 1.4 (bodyPose MoveNet, handPose), MediaPipe tasks-vision 0.10.14 (selfie segmenter), Firebase compat 10.14 (Firestore, Auth), qrcode-generator, EmailJS browser SDK, Gemini REST API.

## Folders
- `app/` — working version
  - `script.js` game loop, drawing, input · `gestures.js` gesture detection + `TUNING` · `plants.js` species and growth · `farm.js` profile, saving · `scenery.js` backdrops
  - `show.js` show-mode flow, Firestore, dwell buttons · `opening.js` opening mirror (light mode by default) · `character.js` 2D plant character (`?mirror=character`) · `paint.js` Gemini portraits · `show-config.js` show settings (public)
  - `take.html` / `take.js` take-home page · `plant-info.js` + `plant-photos/` generated plant data
- `original/` — class version, frozen
- `tools/fetch-plants.mjs` — regenerate plant info · `tools/gemini-portrait.mjs` — try Gemini styles (`tools/gemini-test/` is gitignored) · `tools/gemini-art.mjs` — Garden Spirit character + plant growth strips, style ref `field-4x3.png` (output in gitignored `tools/gemini-art/out/`)
- `firestore.rules` — paste into the show's Firebase project

## Run locally
`npm run dev` (or `npx serve .`) then http://localhost:3000/app/ (or `/app/?show`). Camera needs localhost or https.

## Secrets
None in the repo. Gemini key lives only in the show laptop's localStorage. For the tool scripts, a key can go in `tools/.gemini-key` (gitignored).
