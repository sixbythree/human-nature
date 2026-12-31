# Roadmap

## Before / during the Winter Show (Dec 18–19, 2026)
- On site: press `H` with an average-height person to set the pointer height; tune `[` `]` hand distance; real-camera check of the practice round
- Delete test visits via `gardeners.html?admin`
- Day 2 reel frames after the show: `python3 tools/reel-frames.py 2026-12-19 "Winter Show · Day 2 · Dec 19" ~/Desktop/"Human Nature – Day 2 Frames"`
- Show computer: Chrome with `--autoplay-policy=no-user-gesture-required` (sound with no click); real-camera check of the peace-sign guide
- Real-camera check of 🤘 to leave and the two-wave practice skip; one real test sign-up from a phone
- Photobooth: real-camera check (hover on 370 Jay St, strip on the visitor page); turn off macOS Video Effects background on the show computer
- Background recording of the camera (per visit, to `saves/`) for documentation, with the opening line changed to say video is recorded — discussed, not built
- Point the goodbye and corner QR codes (`gardenersUrl`, `contactUrl`) at six-hq.com/human-nature-gardeners
- Multiple hands: only the two closest garden; extras drawn faded with a "Lots of hands!" note; optional group gesture (3+ open hands waving → rainbow)
- EmailJS: service + template (`{{to_email}}`, `{{link}}`, `{{harvest}}`); paste IDs into `show-config.js`
- Gemini: enable billing on a project you control; run `node tools/gemini-portrait.mjs` for timings; set the key on the show laptop with `?show&gemini=KEY`
- Test the reworked gestures on the real camera with the `D` overlay (per-hand pose, finger bends, touch, tip-palm); tune `TUNING` in `app/gestures.js`
- Try `?show&mirror=character` on the real camera; decide if it becomes the show default
- Delete visitor photos/visits from Firestore after the show
- Restart `npm run dev` on the show laptop so the garden saves to disk
- Real-camera check of the fan gust, finger-count pages (new counting), two thumbs up and the hand lock with people behind, visitor badge and bottom-of-screen pointing
- Gesture pictures: put a Gemini key in `tools/.gemini-key`, run `node tools/gemini-art.mjs hands`, review on the card (G); rerun single ones (`hands sun rain`) until they're right

## Next
- Everyday game: your gardener kept between visits, a plant book, lasting garden titles; then neighbors, then look-only ITP visits for people with access
- The Meadow follows real life: time of day and season from the player's clock; later plants from their region (they pick it, no location tracking)
- Show the gardeners gallery on the opening screen between visits (recent portraits + titles)
- Gallery moderation: hide a visit without deleting it
- Plant discovery: a "what plant are you?" wheel each new visitor spins at the start (new species and families shipped in 1.4.0)
- Plant character: angry storm mood (wind, dark sky) and how visitors trigger it
- Plant character: generate the Garden Spirit with `tools/gemini-art.mjs character` (model sheet + calm/sunny/happy-rain/sad/asleep), then cut into parts and rig as a cutout puppet
- Clearer plant illustrations: generate growth strips with `tools/gemini-art.mjs plants`; if liked, replace procedural plants with stage sprites
- Art pass on the field and garden (AI-generated backdrop, restyled plants)
- Gesture training (ml5 neuralNetwork on keypoints) if heuristics still miss
- Short animated clip of the painted portrait (Veo) as a take-home extra
- More plant families (e.g. legumes: beans and peas) and a family collection page
- Helpers plant gifts and wild seeds into the matching family bed
- After the show: visitors keep their own garden (with fruit and seeds they harvested) and can always visit the ITP garden as a field; first step a view-only ITP garden in the classic game, from a Firebase copy
- Back-of-head art for the other 14 helpers (only Jenn, DJ, Ray and Tianyi have it)
