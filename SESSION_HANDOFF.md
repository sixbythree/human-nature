# Session handoff — Human Nature

**Version 1.11.0 · 2026-12-19 · Winter Show Dec 18–19 (4 h each day)**

**Day 1 done:** 55 visits saved. Reel frames for all of them (plus the poster) are on Sammy's Desktop in "Human Nature – Day 1 Frames"; `tools/reel-frames.py` makes day 2's (see roadmap). Firestore backed up to `backup/sixbythree/human-nature/db-backups/`.

**After the show (2026-12-31):** the main link now opens the everyday game, each player's own garden. The show runs only with `?itp` (https://www.six-hq.com/human-nature?itp). The ITP garden is look-only for the public: to run a show and have it saved, first sign in at https://www.six-hq.com/human-nature-gardeners?admin in the same browser. Older notes below that call the show the default, or mention `?classic`, are out of date.

**Solo game decisions:** calm and educational; no portrait; classmates, 370 Jay St and the street only in the ITP garden; people with ITP access can look, not tend. Done: ITP things out of the solo game; the Meadow has a cottage, pond and wildflowers past its fences (`app/meadow-edges.js`); one-time practice round (`human-nature-practiced`, "Practice again" on the How to play card); the opening is the cottage window (camera or keyboard, two thumbs up to step outside); the peace sign opens the guide and seeds are chosen by pointing at the Sowing button; prayers always bring rain; plants dry half as fast and wait for rain instead of dying; the plant book (`app/book.js`). Only the admin login can create gallery visits. Next: your gardener, lasting titles; then neighbors and ITP travel/access.

**Run the show from https://www.six-hq.com/human-nature** (one URL only, one tab: the garden is saved to Firebase every 30 s and the newer copy loads on start; two copies open overwrite each other). Also live at https://sixbythree.github.io/human-nature/app/. Locally: `npm run dev` → http://localhost:3000/app/ (`?classic` for the old game, `&debug` for the `D` overlay).

**New in 1.11.0:** hidden photobooth (open hand 2 s on 370 Jay St, or `B`): mirrored camera, two thumbs up for a 4-photo strip, saved to the visitor's page; 🤘 leaves. Visit recording (`K`, to Downloads). Goodbye is just portrait, title and a big "Scan me!", back to start after 15 s. Edge pan off (fist drag only). **Show computer:** turn off macOS Video Effects → Background (it turns the camera background blue).

**1.10.0:** rock on 🤘 (1.2 s, either hand) ends a visit, replacing the raised open hand (`leaveGesture`); edge pan, a hand held at the left/right edge moves the field (`edgePan`); two waves within 6 s skip the practice round; "Stay in the garden" sign-up on each visitor's page (rating, name, email, updates opt-in → private `signups`; CSV from `gardeners.html?admin`); gallery loads fast (REST, card fields only, newest/own card first, seedling loader); six-hq.com/human-nature serves the show.

**New in 1.9.1:** six-hq.com/human-nature-gardeners serves the gallery itself (rewrite); leave gesture loosened (four fingers out, above the head, 1.5 s; `D` shows a "leave:" line); M shows the corner camera view in the show; "You" badge removed.

**1.9.0:** peace sign held ~0.6 s opens the guide in the show (T still works); praying hands drawn like 🙏; the six helpers with left-facing heads no longer walk backwards; sound always on (no remembered mute, V is session-only, "Click for sound" badge while the browser blocks it).

**1.8.0:** gallery admin delete (`gardeners.html?admin`, password in `tools/.admin-login`); gallery banner, harvest per card, goodbye QR opens the gallery with the visitor's card first; take page shows only harvested plants. Leave = one open hand up high 2 s (corner "To leave" card); goodbye returns to start after 15 s idle. Helpers sow and put up bed signs (seed gestures off; bed patches gone; max 3 helpers). Sun = raised hands; wind blows bugs; practice fixes (real T, ends when guide closes, one fist, see-through while trying, no too-much warnings). Fist and far-thumb fixes; height-adaptive pointer (`H`).

**1.7.0:** visits are saved to the show's own Firebase project (`human-nature-garden`, made via the Firebase CLI on Sammy's account) and shown live on the gardeners gallery (`app/gardeners.html`; six-hq.com/human-nature-gardeners, redirect live, checked 2026-12-18). Goodbye QR → the visitor's own page (card download); corner/time-out QR → gallery. Keep form on the show computer (name + email → card JPEG; L → CSV). Practice round replaces the welcome guide (centered cards that fade). Thumbs up works at any height; ending needs both thumbs for 2 s. Distance filter replaces the hand lock; pointer follows shoulder height. Sun = arms stretched or open hands wide; rain always works. Time-out card has two auto-flipping pages; plant card option C with clocks; red arrows to off-screen pests.

**On site before opening:** press `M` for the corner camera view; launch Chrome with `--autoplay-policy=no-user-gesture-required` (sound without a click); press `H` with an average-height person at chest height (sets pointer height); tune `[` `]` until only the visitor's hands count (`D` shows sizes).

**Not yet tried on a real camera:** the photobooth, 🤘 to leave, two-wave practice skip, peace-sign guide, height adjustment, practice round fades, thumbs at low height, coasting drag. **Not yet tried for real:** sending a sign-up from a phone (send one, check the CSV, delete it in the console).

**Still to do:** delete test visits in the gallery; decide on multiple-hands handling (two closest only). EmailJS IDs (email box hidden until then). Gemini billing for painted portraits. Delete visits after the show if wanted.

**Never commit:** `SVG/` (classmates' photos, names, emails), `saves/`, `ITP NB/` (unreviewed), any key file.

Operator keys: B photobooth (Enter/Space shoots) · K visit recording · E end visit · Enter/Space/N next person on goodbye · L keep list CSV · Esc pause · Shift+R clear garden · D debug · H set height · [ ] hand distance · V mute (until reload).
