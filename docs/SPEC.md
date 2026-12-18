# Spec — Human Nature

A field of plants tended with the body through a webcam (ml5 bodyPose + handPose), with real plant information, and a Winter Show mode for a collective garden.

## Pages
- `app/index.html` — the game. `?show` turns on show mode. Other flags: `?debug`, `?fast`, `?hover=off`, `?speed=N`, `?gemini=KEY|clear` (show laptop only), `?mirror=character` (2D plant character instead of the camera picture; see below).
- `app/take.html?v=<visitId>` — a visitor's take-home page; without `v`, a guide to every plant.

## Gestures
Sun: O over the head, or hands on head · Rain: back of an open hand · Sow: hold an OK sign (other three fingers up) · Select/pick: pinch (other three fingers folded) or hover ~1.1 s with an open hand · Cut: karate chop · Look: fist drag · Choose seed: point and move.

## Show flow
opening (light mirror; body seen 2.5 s → 3-2-1 → filter snapshot + plain frame) → playing (Gemini paints in background; harvest tally; "I'm done" or 15 s absent) → goodbye (portrait/painting, haul, QR, email; 90 s) → opening.

## Plant character (`?mirror=character`, opt-in)
`app/character.js` draws the visitor as a flat, ink-outlined 2D plant person driven by bodyPose points (green plant skin, stem neck and arms, leaf hands, leafy hair, a sprout that blooms; shirt colour sampled from the camera). One look (plant colour + flower) per visitor, reset on each new visit. Used in three places: the opening mirror (standing in a drawn garden; its snapshot is the portrait, Gemini still paints from the plain frame), the in-game "Show me" corner box, and big in the game's sky. In the sky it is the weather: sun → glows with rays and sparkles, eyes shut, open smile (replaces the sun disc while present); rain on a healthy garden → happy tears with the sun peeking out; rain when >~30% of plants are bad (weeds, dead, barren) → sad: brows, frown, heavier tears, drooping flower, storm cloud.

## Data (show's own Firebase project)
- `visits/{12-char id}`: createdAt, day, portrait (JPEG data URL), portraitPainted (added later), fruit, seeds, sowed, cut. Get-only by id; no listing; create/update by anonymous auth.
- `gardens/itp`: `{ data: JSON profile, savedAt }`, written every 30 s.
- Local: `human-nature-show-garden-v1` (show), `human-nature-profile-v2` (normal), `human-nature-gemini-key`.

## External services
iNaturalist + Wikipedia (snapshot at build time), Gemini image API (`gemini-2.5-flash-image` default, set in `show-config.js`), EmailJS, Firebase (Firestore + Anonymous auth), MediaPipe selfie segmenter (opening mirror).
