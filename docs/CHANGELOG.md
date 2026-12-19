# Changelog

## 1.11.0 — 2026-12-19

- **Hidden photobooth**: an open hand held 2 s on 370 Jay St (past the left fence; fist-drag all the way left) opens a full-screen mirrored camera in an "ITP digi-garden photobooth" frame. Two thumbs up takes a 4-photo strip (3-2-1, flash, three more 2.2 s apart); 🤘 or 30 s idle goes back to the garden. The strip is saved to `booth/{visitId}` and shows on the visitor's page with a save button. Big instructions on the camera picture. `B` opens/closes it, Enter/Space shoots.
- **Visit recording**: `K` shares the tab once; each visit is recorded from the thumbs up until the visitor leaves (max `recordMax`, 90 s) and saved to Downloads (`recorder.js`, `recordVisits`). A dot bottom left shows armed/recording.
- **Goodbye is for scanning**: only the portrait, the garden title and a big pulsing "Scan me!" code (up to 480 px); Next person small and faded. It goes back to the start 15 s after it appears, whoever is in view.
- **Edge pan off** (`edgePan: false`): the fist drag is the way to look around.
- **Peace sign** reads more easily (relaxed fingers, 0.45 s) and fills the top meter while held; the guide closes when a visit ends.
- **Skip practice** can't be hovered in the first 5 s (it sat where hands land after the thumbs up) and needs a 2 s hover.

## 1.10.0 — 2026-12-19

- **Garden on six-hq.com**: six-hq.com/human-nature serves the show itself (portfolio rewrite on `master`, `<base>` in `app/index.html`). Run the show from one URL only: the garden saves to Firebase every 30 s and loads the newer copy on start.
- **Rock on 🤘 to leave**: index and pinky out, middle and ring folded (thumb either way), either hand, any height, held 1.2 s. Replaces the raised open hand (hard to get, easy to trigger). The top-right card reads "To leave · rock on 🤘 and hold it" with a shaking 🤘; the time-out card, practice toast and meter text match. `leaveGesture` in `show-config.js` turns it off. Two thumbs up and E still end a visit.
- **Edge pan**: a hand (not a fist, no other gesture) held in the outer 13% of the screen for 0.35 s moves the field that way, up to 0.75 screens a second, with a glow and arrow at that edge. Fist drag unchanged. `edgePan` switch in `show-config.js`.
- **Wave twice to skip practice**: two wind gusts within 6 s skip the practice round; the first says "Wave again to skip practice". The skip button reads "wave twice, or hover here".
- **Stay in the garden**: each visitor's page (take.html, their goodbye QR) has a sign-up card: 🌻 1–5 rating, name (pre-filled), email and "Send me updates about Human Nature"; then "Thank you for tending to ITP's digi garden!". Saved to a private `signups` collection (anyone adds, only the gallery admin reads); `gardeners.html?admin` downloads them as a CSV.
- **Faster gallery**: reads only the card fields over Firestore's REST API (never the full portraits), no sign-in; the newest gardener and your own card show at once, the rest in pages of 24 behind a growing-seedling loader; checks for new gardeners every 15 s.

## 1.9.1 — 2026-12-18

- **Gallery on six-hq.com**: six-hq.com/human-nature-gardeners serves the gallery itself (portfolio rewrite) instead of redirecting to GitHub; gardener pages open there too.
- **Leaving is easier**: one open hand counts with four fingers reaching out (fingers together or a bent pinky are fine), "high" is above the visitor's head when the body is seen (else the top 45% of the screen), dropped frames only slow the hold, and it takes 1.5 s instead of 2. The `D` overlay has a "leave:" line showing which check fails.
- **M shows the camera view** in the corner in the show again (a show-mode rule hid it).
- **"You" badge removed** (the visitor's cartoon and its toast); the corner camera view shows them instead.

## 1.9.0 — 2026-12-18

- **Peace sign opens the guide** in the show: hold up a peace sign for about 0.6 s to open (or close) the gestures card, instead of the hard-to-get time-out T. The T still works; outside the show the peace sign still chooses seeds and the T stays. The practice step and the "You're ready!" toast say "peace sign"; its drawing is a hand raising a peace sign with a pause badge.
- **Praying hands drawn like 🙏**: palms pressed together, fingertips meeting in a point, thumbs side by side in front, coming together from apart (card, practice and in-game picture).
- **Helpers no longer walk backwards**: Chris, Fatma, Queenie, Haoren, Luna and Nikki's head art faces left, and walking didn't account for it. The whole figure now mirrors from the fitted portrait for every drawn head; portraits and the head editor look the same as before.
- **Sound is always on**: mute is no longer remembered between visits (the old saved mute is cleared); V mutes only until a reload. Sound is tried at load, on any input and every second; a "Click for sound" badge shows while the browser still blocks it (or "Sound off · click to turn on" after V). For no click at all, run Chrome with `--autoplay-policy=no-user-gesture-required`.

## 1.8.0 — 2026-12-18

- **Gallery admin**: `gardeners.html?admin` signs in (password in the gitignored `tools/.admin-login`) and gives every card a Delete button; Firestore rules let only that account delete.
- **Gallery**: the "Welcome to the ITP digi-garden" window view as a banner; each card lists what the gardener picked; the goodbye QR opens the gallery with the visitor's own card first ("This is you · tap to save your picture"). Each gardener's page shows only the plants they harvested.
- **Leaving**: one open hand held up high for 2 s ends a visit (two thumbs up still works); a "To leave" card in the corner shows the gesture moving and lights up while it's held. The goodbye screen goes back to the start after 15 s with nobody in view.
- **Helpers sow** in the show: the OK sign and peace sign are off (no seed chip, no sow step); helpers plant crops at free spots, keep the field to about 46 plants, and put up the family-bed signs. At most 3 helpers at a time (the visitor's own character counts), more only for picnics and the slide.
- **Beds**: the tinted, dashed bed patches are gone; only the signs remain.
- **Sun**: raising both hands brings the sun (arms stretched wide still works); the card shows hands rising.
- **Wind**: the fan gust also blows bugs away.
- **Practice round**: the T is drawn as an actual T; closing the guide ends the practice; "one fist" for looking around, with a nudge when two fists are up; the card goes see-through while the visitor is trying a gesture; no too-much-rain/sun warnings (and no heat or soak build-up) during practice.
- **Thumbs up held too far back** shows "Reach your thumbs out toward the screen!".
- **Fists**: read when either the 3D or flat reading is clearly folded; a fist with the thumb on top no longer reads as a thumbs-up.
- **Height**: the pointer follows the visitor's shoulder height (`H` sets the reference).
- The "Want your picture?" name and email form is switched off. Shift+R also clears bed signs and today's Top Harvester.
- The opening's shelf QR goes to six-hq.com/human-nature-gardeners ("every gardener").

## 1.7.0 — 2026-12-18

- **The gardeners gallery** (`app/gardeners.html`, also at six-hq.com/human-nature-gardeners once the portfolio deploys): every visitor's portrait (painted when ready) and garden title, newest first, updating live as people finish. Each card opens that visitor's page.
- **Visits are saved** to the show's own Firebase project (`human-nature-garden`): portrait, painted portrait, small thumbnails, garden title and why, first name, haul. Never an email. The goodbye QR opens the visitor's own page, which can download their card; the corner and time-out QRs open the gallery.
- **Keep-your-picture form** on the show computer: a visitor types their name and email and their card (portrait, garden title, why) downloads; L downloads the list as CSV.
- **Practice round** replaces the welcome guide: sun, rain, sow, pick, look and the time-out T, one at a time in the middle of the screen; a done card turns green, fades out, and the next fades in.
- **Thumbs up**: works at any height (one thumb held 1 s or both 0.6 s starts a visit); ending needs both thumbs for 2 s and is ignored during practice. The opening says "Give two thumbs up to begin" on a bobbing yellow banner, "Waking up the garden…" until the hand model is ready.
- **Portrait timing**: taken at the thumbs up, then retaken once with the sun or rain drawn in when the visitor holds either for a second.
- **Hands**: the hand lock was replaced by a distance filter (hands too small/far back are ignored; `[` `]` tune it). The pointer adjusts for height by following the shoulders (`H` calibrates).
- **Sun**: arms stretched out wide, or open hands wide close to the camera. Rain comes every time in show mode.
- **Fist drag** keeps coasting when tracking drops for a moment.
- **Time-out card**: two pages (gestures, helpers) that flip by themselves, no finger-count paging, timer bar.
- **Plant card**: hero layout (option C) with sun and rain clock tiles.
- **Red arrows** at the screen edge point to pests on plants off screen.
- **Opening**: follows the visitor's face (zoom and slide); "connect with me" QR on the junk shelf.
- Goodbye screen waits for Enter, Space, N or Next; "Anyone there?" banner before a visit times out.

## 1.6.0 — 2026-12-18

- **Opening screen: a window onto the garden from ITP's floor.** A drawn room on the 4th floor of 370 Jay St (ceiling, window frames, a junk shelf, a table with a laptop and breadboard, a plant) looks out on rooftops, a hill, the fence, beds and trees under a sky with clouds. The sign says "Welcome to the ITP digi-garden".
- **Two thumbs up starts and ends a shift.** In show mode, hands are only tracked once someone gives two thumbs up; from then on only those hands (and the body they belong to) are followed, so a crowd behind them doesn't interfere. Two thumbs up again ends the visit.
- **370 Jay St past the left fence**, with ITP's lit 4th floor, and lobby doors that swing open when helpers come out to the garden or go back in.
- **A two-way street past the right fence**: cabs, cars and the B57 bus drive straight at you or away, with a crosswalk, sounds as they pass, the odd honk, and headlights in the rain.
- **Brooklyn skyline** behind the garden during the show, instead of hills. The fence corner on the right field is closed.
- **Head editor** (`app/head-fit.html`): place, size and flip each helper's head on their body by hand; Save writes `app/characters/head-fit.json`. The garden, the helpers page and the goodbye card use it, and a helper walking one way is the exact mirror of walking the other way.
- Helpers turn their heads to face the way they walk sooner. DJ's and Tianyi's heads no longer have Sammy's earring.

## 1.5.0 — 2026-12-18

- **Finger-count pages fixed**: the time-out card's 1–4 finger pages work in any order, and four fingers can be read. A finger counts when it reaches nearly as far as the longest raised finger and isn't bent much (easier for the pinky); the count that wins most of the last 0.4 s is used. `D` shows the live count.
- **Plant card rolled back** to the simpler layout (photo, status, about, fun fact, one hint), keeping the sun and rain clocks to ripeness. The rain clock and "Well watered" no longer disagree.
- **Two thumbs up** ends your visit at any time.
- **Garden titles**: the goodbye screen names how you tended the garden (Top Harvester of the day, Seed Sower, Rain Maker, Sun Bringer, Bug Shooer, Weed Warrior or Garden Visitor) next to your cartoon.
- **Welcome guide**: every new visitor sees all the gestures for 10 seconds.
- **QR codes to six-hq.com/human-nature**: on the goodbye screen, in the corner while playing, and on the time-out card.
- Operator: Space on the opening screen goes straight into the garden when nobody is in view.

## 1.4.0 — 2026-12-18

Show mode is now the default (`?classic` for the old single-player game).

- **ITP helpers** (`app/helpers.js`, `app/characters/`): 18 named classmates drawn from Sammy's Visual Language card, with the real SVG head art (back views for four of them) and coloured clothes. A few at a time come in through a new garden gate, wander, pick ripe fruit, pull weeds and dead plants, water plants with cans in dry spells, and chase bugs. Arms swing opposite to the legs; trips that go mostly into or out of the screen take a diagonal detour, so helpers always face the way they walk. Umbrellas in rain; a picnic every few minutes; a yellow slip and slide after a long, heavy rain. A wave-like fan gesture sends a gust that knocks them over.
- **Your character**: when a visitor starts, their skin tone (made vibrant), hat or hair, top and bottom colours are read from the camera and turned into a helper-style badge ("you"). Anything they plant says "Planted by you" on its card.
- **Creatures**: birds, bees, ladybugs, butterflies (they fly in from the sides and leave in rain), squirrels and ants. Pests eat plants; a chop brings out a slipper that sends them running instead of cutting. Birds drop seeds of wild plants.
- **More plants and families**: basil and lavender (mint family) and onion (onion family) can be sown, so there are 10 seed cards (keys 1–0). Wild raspberry and golden cherry tomato come from bird seeds; aloe vera (succulents) arrives as a helper's gift. Real photos and facts for all six (`tools/fetch-plants.mjs` now only fetches missing plants).
- **Family beds**: same-family crops growing close together become a tinted bed with a wooden sign (Nightshades, Roses, Mints, Onions…). The first bed of each family shows a family fact.
- **New plant card**: photo header with family chip, a life-stage track (seed → ripe), a coloured status line, sun and rain clocks side by side, a "Did you know?" box, relatives in the garden and the bed it's in, who planted it, and one gesture hint. A bug warning that never appeared now shows.
- **Weather with chance**: praying for rain works about two times in three (better after a miss); the sun sometimes comes out by itself for a while.
- **Gestures**: pointer then fist closes the plant card; T shows the time-out card and a fist closes it; while it's open, holding up 1–4 fingers turns its pages (how to play, garden stats, plants, helpers). Pointing reaches the bottom of the screen. Pointing down is no longer read as a pinch. Drawn hand pictures for rain (praying) and sun (rays).
- **Sound** (`app/sound.js`, Web Audio, no files): breeze, leaves, crickets, rain, bird calls, gentle music and a sound for each gesture and event. `V` mutes; `?mute`, `?music=off`.
- **Garden scenery**: a post-and-rail fence with a swinging gate, and trees in the fields.
- **Easier clearing**: dead plants crumble away on their own, and one chop clears every dead plant nearby.
- **Saved to disk**: `npm run dev` now runs `tools/serve.mjs`, which saves the garden to `saves/` (with hourly backups) so it survives a restart. The browser save is still kept.
- Admin: Space/Esc pause; Shift+R clears the garden.

## 1.3.0 — 2026-12-17

- **Gesture rework** (`app/gestures.js`): each hand is read as one pose — open, fist, pinch, OK, point or unclear — from the bend of each finger in 3D (handPose `keypoints3D`) instead of flat 2D ratios. A pose must hold briefly to count, and short "unclear" spells (a blurred hand) don't end it.
- **Pinch and OK are separate**: pinch (thumb + index touching, other fingers folded) selects, picks and closes; OK sign (other fingers up) held over the field sows seeds — no more shaking. A loose fist is no longer read as a pinch (the index must stay straighter than the folded fingers).
- **Smoother fist drag**: survives up to 0.4 s of lost tracking, re-matches a fast-moving fist, and lets you re-grab straight away. Hover-to-select waits until the drag ends, the view stops gliding, and the hand is open; the cursor no longer jumps when the hand opens or closes.
- `D` overlay shows each hand's pose, finger bends, thumb-to-index gap and tip-to-palm distance for tuning.
- Instructions updated. `npm run dev` added. `tools/gemini-art.mjs` for Gemini character and plant-growth art (not yet run).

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
