# Spec — Human Nature

A field of plants tended with the body through a webcam (ml5 bodyPose + handPose), with real plant information, and a Winter Show mode for a collective garden.

## Pages
- `app/index.html` — the game. Show mode is the default; `?classic` gives the old single-player game (intro, market, farms). Other flags: `?mute` (muted for this load only; mute is never remembered, and a "Click for sound" badge shows while sound is blocked or muted), `?music=off`, `?debug`, `?fast`, `?hover=off`, `?speed=N`, `?gemini=KEY|clear` (show laptop only), `?mirror=character` (2D plant character instead of the camera picture; see below).
- `app/take.html?v=<visitId>` — a visitor's take-home page: portrait, garden title + why, card download (`card.js`), link to the gallery; without `v`, a guide to every plant.
- `app/gardeners.html` — banner (`gardeners-hero.jpg`), then every visitor (thumbnail, title, why, first name, date), newest first, live (`watchVisits`, limit 300). six-hq.com/human-nature-gardeners redirects here. `?v=<id>` pins that visitor's card first ("This is you"); `?admin` shows a password sign-in, then a Delete button per card. Cards list what each gardener picked; their page (take.html) lists only harvested plants.
- `app/head-fit.html` — head editor: drag/nudge, size and flip each helper's head on the body; Save posts to `/api/head-fit` → `app/characters/head-fit.json` (`{ name: { x, y, size, flip } }`, head radii). Every portrait is fitted looking left (flip set on the right-facing art); in the garden every drawn head's figure is that portrait walking left and its mirror walking right.

## Gestures
Sun: both hands raised above the head, arms stretched out wide, or open hands wide up close · Rain: back of an open hand · Sow: hold an OK sign (other three fingers up) · Select/pick: pinch (other three fingers folded) or hover ~1.1 s with an open hand · Cut: karate chop · Look: fist drag · Choose seed: point and move (10 crops, keys 1–0) · Close the plant card: point, then fist · Time-out card: T, or in the show a peace sign held ~0.6 s (fist closes; two pages, gestures and helpers, flip by themselves) · Start: two thumbs up (one held 1 s also works, any height) · Leave: one open hand held up high 1.5 s (above the head), or both thumbs up 2 s (not during practice) · Fan a hand: gust knocks helpers over and blows bugs away · In the show, sowing gestures (OK, peace) are off; helpers sow · Fan a hand over helpers: a gust knocks them over.

## Show flow
opening (window view from ITP's 4th floor behind the face-following mirror; "Give two thumbs up to begin" banner; shelf QR to `connectUrl`; thumbs up → portrait snapshot + plain frame) → playing (practice round: sun, rain, sow, pick, look, T (peace sign in the show), centered cards that fade; portrait retaken once with sun/rain held 1 s; Gemini paints in background; both thumbs 2 s, E, or 15 s absent ends it) → goodbye (portrait/painting, garden title, haul, QR to `gardenersUrl?v=<id>`; keep form hidden; Enter/Space/N/Next, or 15 s with nobody in view (`goodbyeIdle`)) → opening. A "To leave" card (top right) shows the leave gesture while playing. The corner and time-out QR (`contactUrl`) go to the gallery. M shows the camera view bottom left (remembered); the visitor's "You" cartoon badge is off. Hands smaller than `handMinSize` are ignored (`[` `]`); the pointer follows shoulder height (`H` sets the reference, saved locally).

## Plant character (`?mirror=character`, opt-in)
`app/character.js` draws the visitor as a flat, ink-outlined 2D plant person driven by bodyPose points (green plant skin, stem neck and arms, leaf hands, leafy hair, a sprout that blooms; shirt colour sampled from the camera). One look (plant colour + flower) per visitor, reset on each new visit. Used in three places: the opening mirror (standing in a drawn garden; its snapshot is the portrait, Gemini still paints from the plain frame), the in-game "Show me" corner box, and big in the game's sky. In the sky it is the weather: sun → glows with rays and sparkles, eyes shut, open smile (replaces the sun disc while present); rain on a healthy garden → happy tears with the sun peeking out; rain when >~30% of plants are bad (weeds, dead, barren) → sad: brows, frown, heavier tears, drooping flower, storm cloud.

## Data (show's own Firebase project)
- Firebase project `human-nature-garden` (Firestore nam5, Anonymous auth; `firebase.json`/`.firebaserc` in the repo; `firebase deploy --only firestore:rules,auth`).
- `visits/{12-char id}`: createdAt, day, portrait (JPEG data URL), thumb (480 px), portraitPainted + thumbPainted (added later), fruit, seeds, sowed, cut, title, titleWhy, name (first name, optional), acts. Public read and list (gallery); create/update by anonymous auth with a field whitelist; no email stored.
- `gardens/itp`: `{ data: JSON profile, savedAt }`, written every 30 s.
- Local: `human-nature-keep` (keep-form list for the CSV), `human-nature-hand-min-size`, `human-nature-height-ref`, `human-nature-best` (today's top harvest, for the Top Harvester title), `human-nature-show-garden-v1` (show), `human-nature-profile-v2` (normal), `human-nature-gemini-key`.

## External services
iNaturalist + Wikipedia (snapshot at build time), Gemini image API (`gemini-2.5-flash-image` default, set in `show-config.js`), EmailJS, Firebase (Firestore + Anonymous auth), MediaPipe selfie segmenter (opening mirror).

## Garden life (1.4.0)
- **Plants** (`app/plants.js`): 10 sowable crops (tomato, pepper, eggplant, blueberry, strawberry, sunflower, pumpkin, basil, lavender, onion), wild raspberry and golden cherry tomato (bird seeds), aloe vera (a helper's gift), 4 weeds. `FAMILIES` maps each to a plant family.
- **Family beds** (`script.js`): every second, same-family living crops within 0.32 (x) / 0.26 (z) of each other are chained into beds of 2+. No soil patch is drawn; a helper puts up the bed's sign (signJob/postSign), and the first bed of each family shows a fact.
- **Plant card** (rolled back in 1.5.0): kind chip, name, latin, photo + credit, status, sun/rain clocks, about, known-for (`PLANT_INFO.knownFor`), one gesture hint.
- **Helpers** (`app/helpers.js`): 18 named ITP characters (`app/characters/*.svg`, vectors only), at most 3 at a time including the visitor's character (4 for the slide; picnic groups extra); tasks wander / shoo / pick / weed / water / sign / plant (show: keep the field to ~46 plants) / slide / picnic.
- **Creatures** (`app/creatures.js`): birds, bees, ladybugs, butterflies, squirrel, ants; pests (caterpillars etc.) eat plants.
- **Weather**: rain prayers succeed ~65% (+20% per miss); natural sun for 10–20 s every 40–80 s.
- **Scenery** (1.6.0): left of the field, 370 Jay St (`JAY_X`) with lobby doors helpers enter and leave by; right of the field, a two-way street with traffic (`drawStreet`, `stepCars`); show mode uses a Brooklyn skyline (`scenery.js` `brooklyn()`).
- **Saving**: browser localStorage as before; with `tools/serve.mjs`, also `GET/POST /api/garden?mode=show|classic` → `saves/garden-<mode>.json` (gitignored), hourly backups in `saves/backups/`.
