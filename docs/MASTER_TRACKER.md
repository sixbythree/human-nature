# Master tracker — Human Nature

Version 1.4.0 · updated 2026-12-18

## Done
- [x] Class version (1.0.0), frozen in `original/`
- [x] Gesture reliability pass: hands-on-head sun, O grace, Thunder model, 720p camera, chop smoothing off, easier pinch
- [x] Hover-to-select and `D` debug overlay
- [x] Real plant photos, summaries, "known for", uses (all 11 species)
- [x] Show mode: opening mirror, countdown portrait, collective garden, harvest tally, goodbye screen, QR, email form
- [x] Gemini portrait painting in the background + reveal (code; untested against the live API — billing not on yet)
- [x] Take-home page with live-updating portrait and plant guide
- [x] Firestore rules for visits and the garden
- [x] 2D plant character (`?mirror=character`): opening mirror, in-game corner box, big in the sky with weather moods (sun / happy rain / sad rain from garden health)
- [x] Gesture rework: one pose per hand from 3D finger bend angles (open / fist / pinch / OK / point / unclear) with hold + unclear grace; pinch (others folded) and OK sign (others up) are now separate gestures; OK held = sow (no shake); fist drag survives blur/lost tracking and re-grabs; hover blocked while/after dragging and while the view glides; steady cursor anchor; per-hand pose numbers on `D`. Verified on synthetic 3D hands + headless load only
- [x] `tools/gemini-art.mjs`: Gemini prompts for an original Garden Spirit character (model sheet + 5 moods) and 5-stage growth strips for all 11 species, styled from `field-4x3.png`
- [x] `npm run dev` (package.json, serves on :3000)
- [x] Show mode is the default (`?classic` for the old game); admin pause Space/Esc; Shift+R clears the garden
- [x] Gesture fixes from Fix Queue: pointer→fist closes the card, T opens the time-out card and a fist closes it, 1–4 fingers turn its pages, pointing reaches the bottom of the screen, pointing down no longer reads as pinch, fan gesture, drawn prayer/rays hand art
- [x] Garden scenery: fence with gate, trees in the fields
- [x] Creatures: birds, bees, ladybugs, butterflies (fly in/out), squirrel, ants; pests shooed by a chop's slipper; birds drop wild seeds
- [x] ITP helpers: 18 named characters with real SVG heads, coloured clothes, visits through the gate, picking, weeding, watering cans, bug chasing, umbrellas, picnics, slip and slide, fall over in a fan gust, face the way they walk
- [x] Visitor badge from the camera (skin, hat/hair, top/bottom colours); "Planted by you/<name>/a bird" on plant cards
- [x] Sound: ambience, birds, music, gesture/event sounds (Web Audio)
- [x] Random rain (prayers don't always work) and natural partly-cloudy sun
- [x] Dead plants crumble on their own; one chop clears nearby dead plants
- [x] New plants: basil, lavender, onion (sowable); raspberry, golden cherry tomato (wild, from birds); aloe (helper gift). Real photos + facts for all six
- [x] Family beds with signs, first-bed family facts
- [x] Plant card redesign for learning (stage track, status, clocks, Did you know, relatives/bed, planted by, one hint)
- [x] Garden saved to disk by `tools/serve.mjs` (`saves/`, hourly backups)
- [x] Live stylized feed tested and dropped: rt-lcm SD-Turbo on the M1 Max was laggy and off-style; island-look filter also rejected; all downloads removed

## In progress / blocked on accounts
- [ ] Firebase config (own project) — blocks QR, take-home pages, garden backup
- [ ] EmailJS IDs — blocks email option
- [ ] Gemini billing — blocks painted portraits (free tier has 0 image quota)
- [ ] Restart `npm run dev` so the disk-save server is running (the old `npx serve` doesn't save)
- [ ] Live-camera test of this session's work: fan gust, 1–4 finger pages, visitor badge colours, pointing at the bottom of the screen
- [ ] Live-camera gesture test with real people — especially the new pose classifier; tune thresholds at the top of `app/gestures.js` from the `D` numbers

## Not started
- [ ] Character: angry storm mood + its control (options: hold rain longer, both hands, shake, overwatering, arms flung wide)
- [ ] Run `node tools/gemini-art.mjs character` and `plants` once a key is in `tools/.gemini-key`; review output
- [ ] If plant strips are liked: swap procedural plant drawing for growth-stage sprites
- [ ] Decide whether `?mirror=character` becomes the show default; live-camera test of the character (arms in view, sad mood mid-game)
- [ ] Field/garden art pass
- [ ] Gesture training
- [ ] "What plant are you?" wheel at the start of a visit
