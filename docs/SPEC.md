# Spec — Human Nature

A field of plants tended with the body through a webcam (ml5 bodyPose + handPose), with real plant information, and a Winter Show mode for a collective garden.

## Pages
- `app/index.html` — the game. `?show` turns on show mode. Other flags: `?debug`, `?fast`, `?hover=off`, `?speed=N`, `?gemini=KEY|clear` (show laptop only).
- `app/take.html?v=<visitId>` — a visitor's take-home page; without `v`, a guide to every plant.

## Gestures
Sun: O over the head, or hands on head · Rain: back of an open hand · Sow: shake an OK sign · Select/pick: pinch (OK sign held still) or hover ~1.1 s · Cut: karate chop · Look: fist drag · Choose seed: point and move.

## Show flow
opening (light mirror; body seen 2.5 s → 3-2-1 → filter snapshot + plain frame) → playing (Gemini paints in background; harvest tally; "I'm done" or 15 s absent) → goodbye (portrait/painting, haul, QR, email; 90 s) → opening.

## Data (show's own Firebase project)
- `visits/{12-char id}`: createdAt, day, portrait (JPEG data URL), portraitPainted (added later), fruit, seeds, sowed, cut. Get-only by id; no listing; create/update by anonymous auth.
- `gardens/itp`: `{ data: JSON profile, savedAt }`, written every 30 s.
- Local: `human-nature-show-garden-v1` (show), `human-nature-profile-v2` (normal), `human-nature-gemini-key`.

## External services
iNaturalist + Wikipedia (snapshot at build time), Gemini image API (`gemini-2.5-flash-image` default, set in `show-config.js`), EmailJS, Firebase (Firestore + Anonymous auth), MediaPipe selfie segmenter (opening mirror).
