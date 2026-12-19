# Master tracker — Human Nature

Version 1.11.0 · updated 2026-12-19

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
- [x] Day 1 reel frames: 55 visitor cards + the Winter Show poster, 1080×1920, transparent and on cream (Sammy's Desktop, "Human Nature – Day 1 Frames"); `tools/reel-frames.py` makes them for any show day
- [x] Finger-count pages fixed: any order works, the pinky can count (reach vs the longest finger + bend, vote over 0.4 s); live count on `D`
- [x] Plant card rolled back to the 1.3 layout (photo, status, about, known-for, hint), keeping the sun/rain clocks; clock and "Well watered" now agree
- [x] Five plant-card mockups on a design canvas (A rolled back, B countdown, C photo hero, D meters, E seed-packet tag): https://claude.ai/artifact/J5ivoxJwDMyKufnbDsva9g
- [x] Two thumbs up ends a visit; garden titles (Top Harvester of the day, Seed Sower, Rain Maker, Sun Bringer, Bug Shooer, Weed Warrior, Garden Visitor) with the visitor's cartoon on the goodbye screen
- [x] Welcome: the gesture guide opens for 10 s for each new visitor
- [x] QR codes go to six-hq.com/human-nature (goodbye, corner, time-out card); Space on the opening skips in when nobody is seen
- [x] Opening screen: window onto the garden from ITP's 4th floor at 370 Jay St (drawn room, sky, clouds, rooftops, trees); "Welcome to the ITP digi-garden" sign
- [x] Hand lock: two thumbs up starts tracking only that person's hands and body; two thumbs up again ends the visit
- [x] 370 Jay St building past the left fence with lobby doors helpers use; Brooklyn skyline behind the show garden; right fence corner closed
- [x] Two-way street past the right fence (cabs, cars, B57 bus, crosswalk, car sounds, headlights in rain)
- [x] Head editor (`app/head-fit.html` → `characters/head-fit.json`, saved via `POST /api/head-fit`); Sammy fitted all 17 front heads; walking left/right mirrors the whole figure
- [x] Earring removed from DJ's and Tianyi's head art (only Sammy has it)
- [x] Live stylized feed tested and dropped: rt-lcm SD-Turbo on the M1 Max was laggy and off-style; island-look filter also rejected; all downloads removed
- [x] Firebase project `human-nature-garden` created via CLI (Firestore nam5, Anonymous auth, rules deployed); config in `show-config.js`; visits saved with thumbnails
- [x] Gardeners gallery (`app/gardeners.html`), live; six-hq.com/human-nature-gardeners redirect added in portfolio `vercel.json`
- [x] Take-home page shows garden title and downloads the card (`card.js`); goodbye QR → personal page, corner/time-out QR → gallery
- [x] Keep-your-picture form on the show computer (name + email → card download; L → CSV)
- [x] Practice round (centered cards, fade between steps) replaces the welcome guide
- [x] Thumbs up at any height; ending needs both thumbs 2 s; ignored in practice; animated "Give two thumbs up to begin" banner
- [x] Portrait at thumbs up, retaken with sun/rain; hand lock replaced by distance filter (`[` `]`); pointer follows shoulder height (`H`)
- [x] Sun = arms stretched or open hands wide; rain always in show mode; fist drag coasts through tracking gaps
- [x] Time-out card: two auto-flipping pages; plant card option C with clock tiles; red pest arrows; opening face follow; shelf QR

- [x] Gallery admin delete (`?admin`, email/password account, rules by uid); gallery banner, harvest per card, own card first from the goodbye QR; take page lists only harvested plants
- [x] Leave gesture: one open hand up high (2 s) with a corner "To leave" card; goodbye returns to start after 15 s idle
- [x] Helpers sow (seed gestures off in show), put up bed signs; bed patches removed; max 3 helpers incl. visitor
- [x] Sun = raised hands; wind blows bugs away; T drawn properly; practice: guide close ends it, one-fist nudge, see-through while trying, no too-much warnings
- [x] Far-thumbs hint, fist reading fix, height-adaptive pointer, keep form off, shelf QR → gallery
- [x] six-hq.com/human-nature-gardeners redirect live (portfolio master; checked live 2026-12-18)
- [x] six-hq.com/human-nature-gardeners serves the gallery itself (Vercel rewrite on portfolio master `a3330e7`, `<base>` in gardeners.html); checked live: 10 cards, gardener pages open on six-hq
- [x] Leave gesture loosened (four fingers out, above the head, 1.5 s, `D` "leave:" line); M shows the corner camera in the show; "You" badge removed (1.9.1)
- [x] Peace sign opens the guide in the show (T still works); praying hands drawn like 🙏; helpers with left-facing heads no longer walk backwards; sound always on with a "Click for sound" badge (1.9.0)
- [x] six-hq.com/human-nature serves the garden itself (portfolio master `4211a4d`, `<base>` in app/index.html); the show runs from that one URL (1.10.0)
- [x] Rock on 🤘 (1.2 s, either hand) ends a visit, replacing the raised open hand; "To leave" card, time-out card, toast and meter updated; `leaveGesture` switch (1.10.0)
- [x] Edge pan: hand held at the left/right edge moves the field, with an edge glow and arrow; `edgePan` switch (1.10.0)
- [x] Two waves (wind gusts within 6 s) skip the practice round (1.10.0)
- [x] "Stay in the garden" sign-up on each visitor's page (rating, name, email, updates opt-in) → private `signups` collection, rules deployed and tested; admin CSV download (1.10.0)
- [x] Gallery loads fast: REST with a field mask, newest/own card first, pages of 24 behind a seedling loader, polls every 15 s (1.10.0)
- [x] Hidden photobooth at 370 Jay St (hover 2 s, `B`): mirrored camera, 4-photo strip, saved to `booth/{visitId}`, shown on the visitor's page; rule deployed and tested (1.11.0)
- [x] Visit recording to Downloads (`K`, recorder.js) (1.11.0)
- [x] Goodbye simplified to portrait, title and big "Scan me!"; returns to start 15 s after it appears (1.11.0)
- [x] Edge pan turned off (fist drag only); peace sign easier with a meter; skip-practice hover grace (1.11.0)

## In progress / blocked on accounts
- [ ] Show computer: launch Chrome with `--autoplay-policy=no-user-gesture-required` so sound needs no click
- [ ] Real-camera test of 🤘 to leave and the two-wave practice skip (rock pose in gestures.js with `D`)
- [ ] Real-camera test of the photobooth: hovering on 370 Jay St, a real strip saved and shown on the visitor page
- [ ] Show computer: turn off macOS Video Effects → Background (it replaces the camera background with blue, in the booth and portraits)
- [ ] Send one real sign-up from a phone on a visitor page; check it in the admin CSV, then delete it in the Firebase console
- [ ] Real-camera test of the peace-sign guide and the new praying-hands drawing
- [ ] EmailJS IDs — blocks email option
- [ ] Gemini billing — blocks painted portraits (free tier has 0 image quota)
- [ ] Restart `npm run dev` so the disk-save server is running (the old `npx serve` doesn't save)
- [ ] Live-camera test: fan gust, 1–4 finger pages (new counting), two thumbs up + hand lock with a crowd (`maxHands` 4 performance), visitor badge colours, pointing at the bottom of the screen
- [ ] Calibrate height (`H`) and hand distance (`[` `]`) on site; real-camera test of leave gesture, raised-hands sun, fists, practice fade
- [ ] Delete Sammy's test visits from the gallery (`gardeners.html?admin`)
- [ ] Decide: multiple hands (only the two closest garden, extras faded + note) — proposed, not built
- [ ] Delete visits from Firestore after the show if wanted (console or `firebase firestore:delete`)
- [ ] Live-camera gesture test with real people — especially the new pose classifier; tune thresholds at the top of `app/gestures.js` from the `D` numbers

## Not started
- [ ] Character: angry storm mood + its control (options: hold rain longer, both hands, shake, overwatering, arms flung wide)
- [ ] Run `node tools/gemini-art.mjs character` and `plants` once a key is in `tools/.gemini-key`; review output
- [ ] If plant strips are liked: swap procedural plant drawing for growth-stage sprites
- [ ] Decide whether `?mirror=character` becomes the show default; live-camera test of the character (arms in view, sad mood mid-game)
- [ ] Field/garden art pass
- [ ] Gesture training
- [ ] "What plant are you?" wheel at the start of a visit
