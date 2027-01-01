# Handoff — Human Nature

## Stack
Plain HTML/CSS/ES modules, no build step. Hosted on GitHub Pages from `main` (https://sixbythree.github.io/human-nature/). The gallery is also served at https://www.six-hq.com/human-nature-gardeners by a rewrite in the portfolio's `vercel.json` (`master`): `/human-nature-gardeners` → `app/gardeners.html`, `/human-nature-gardeners/:path+` → `app/:path+`; `gardeners.html` sets `<base href="/human-nature-gardeners/">` there. The game is at https://www.six-hq.com/human-nature (show mode: `?itp`) by the same kind of rewrite (`/human-nature`, `/human-nature/` → `app/index.html`, `/human-nature/:path+` → `app/:path+`; `app/index.html` sets `<base href="/human-nature/">`). Portfolio changes go on `master` (use a worktree from origin/master; `redesign` is often checked out). ml5 1.4 (bodyPose MoveNet, handPose), MediaPipe tasks-vision 0.10.14 (selfie segmenter), Firebase compat 10.14 (Firestore, Auth), qrcode-generator, EmailJS browser SDK, Gemini REST API.

## Folders
- `app/` — working version
  - `script.js` game loop, drawing, input · `gestures.js` gesture detection + `TUNING` · `plants.js` species and growth · `farm.js` profile, saving · `scenery.js` backdrops, trees · `helpers.js` ITP helper characters · `creatures.js` birds, insects, pests · `sound.js` Web Audio sound · `hand-art.js` drawn hands for the gestures card
  - `show.js` show-mode flow, Firestore, dwell buttons · `opening.js` opening mirror (light mode by default) · `character.js` 2D plant character (`?mirror=character`) · `paint.js` Gemini portraits · `show-config.js` show settings (public)
  - `window-view.js` the view out of ITP's window on the opening screen · `head-fit.html` head editor (`characters/head-fit.json`)
  - `booth.js` the hidden photobooth · `recorder.js` visit recording (K) · `take.html` / `take.js` take-home page · `gardeners.html` / `gardeners.js` gallery of every visitor · `card.js` the 1600×900 keepsake card · `practice.js` the practice round · `meadow-edges.js` cottage, pond and wildflowers around the Meadow · `book.js` the plant book · `plant-info.js` + `plant-photos/` generated plant data · `characters/` helper head SVGs (vectors only, extracted from Sammy's art)
- `original/` — class version, frozen
- `tools/serve.mjs` — dev server (`npm run dev`), saves the garden to `saves/` and head fits to `app/characters/head-fit.json` (`POST /api/head-fit`); refuses `.git`, `SVG/`, `saves/`, key files
- `tools/reel-frames.py` — reel frames for one show day: reads visits from Firestore, renders a 1080×1920 gallery-style card per visitor (portrait, title, "Human Nature · <label>" footer, drop shadow) with headless Chrome; `python3 tools/reel-frames.py <YYYY-MM-DD> "<footer label>" <out dir>` (needs Chrome + Pillow)
- `tools/fetch-plants.mjs` — fetch plant info for species missing from `plant-info.js` (`--all` refetches) · `tools/gemini-portrait.mjs` — try Gemini styles (`tools/gemini-test/` is gitignored) · `tools/gemini-art.mjs` — Garden Spirit character + plant growth strips, style ref `field-4x3.png` (output in gitignored `tools/gemini-art/out/`)
- `firestore.rules`, `firebase.json`, `.firebaserc` — the show's Firebase project `human-nature-garden` (owned by Sammy's Google account); deploy with `firebase deploy --only firestore:rules,auth`. Auth: anonymous (sign-ups, booth strips, painted portraits) + email/password (one gallery admin, `admin@human-nature-garden.firebaseapp.com`, password in gitignored `tools/.admin-login`; rules allow delete only for its uid, and reading the `signups` collection, writing `gardens`, and creating `visits`). The admin uid appears four times in `firestore.rules`; all four line fingerprints are in `.gitleaksignore` for the bouncer pre-commit hook (update them if those lines move)

## Run locally
`npm run dev` then http://localhost:3000/app/ (your own garden) or `/app/?itp` (Winter Show mode). `npx serve .` still works but doesn't save to disk. Camera needs localhost or https.

## Secrets
None in the repo. Gemini key lives only in the show laptop's localStorage. For the tool scripts, a key can go in `tools/.gemini-key` (gitignored).

`SVG/` (Sammy's source art with classmates' reference photos, names and emails) is gitignored and never served; only the extracted vector heads in `app/characters/` are used. `saves/` is gitignored.
