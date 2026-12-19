# Session handoff — Human Nature

**Version 1.9.1 · 2026-12-19 · Winter Show Dec 18–19 (4 h each day)**

**Day 1 done:** 55 visits saved. Reel frames for all of them (plus the poster) are on Sammy's Desktop in "Human Nature – Day 1 Frames"; `tools/reel-frames.py` makes day 2's (see roadmap). Firestore backed up to `backup/sixbythree/human-nature/db-backups/`.

Run locally: `npm run dev` → http://localhost:3000/app/ (show mode is the default; `?classic` for the old game, `&debug` for the `D` overlay). Live: https://sixbythree.github.io/human-nature/app/

**New in 1.9.1:** six-hq.com/human-nature-gardeners serves the gallery itself (rewrite); leave gesture loosened (four fingers out, above the head, 1.5 s; `D` shows a "leave:" line); M shows the corner camera view in the show; "You" badge removed.

**1.9.0:** peace sign held ~0.6 s opens the guide in the show (T still works); praying hands drawn like 🙏; the six helpers with left-facing heads no longer walk backwards; sound always on (no remembered mute, V is session-only, "Click for sound" badge while the browser blocks it).

**1.8.0:** gallery admin delete (`gardeners.html?admin`, password in `tools/.admin-login`); gallery banner, harvest per card, goodbye QR opens the gallery with the visitor's card first; take page shows only harvested plants. Leave = one open hand up high 2 s (corner "To leave" card); goodbye returns to start after 15 s idle. Helpers sow and put up bed signs (seed gestures off; bed patches gone; max 3 helpers). Sun = raised hands; wind blows bugs; practice fixes (real T, ends when guide closes, one fist, see-through while trying, no too-much warnings). Fist and far-thumb fixes; height-adaptive pointer (`H`).

**1.7.0:** visits are saved to the show's own Firebase project (`human-nature-garden`, made via the Firebase CLI on Sammy's account) and shown live on the gardeners gallery (`app/gardeners.html`; six-hq.com/human-nature-gardeners, redirect live, checked 2026-12-18). Goodbye QR → the visitor's own page (card download); corner/time-out QR → gallery. Keep form on the show computer (name + email → card JPEG; L → CSV). Practice round replaces the welcome guide (centered cards that fade). Thumbs up works at any height; ending needs both thumbs for 2 s. Distance filter replaces the hand lock; pointer follows shoulder height. Sun = arms stretched or open hands wide; rain always works. Time-out card has two auto-flipping pages; plant card option C with clocks; red arrows to off-screen pests.

**On site before opening:** press `M` for the corner camera view; launch Chrome with `--autoplay-policy=no-user-gesture-required` (sound without a click); press `H` with an average-height person at chest height (sets pointer height); tune `[` `]` until only the visitor's hands count (`D` shows sizes).

**Not yet tried on a real camera:** looser leave gesture, peace-sign guide, height adjustment, practice round fades, thumbs at low height, coasting drag.

**Still to do:** delete test visits in the gallery; decide on multiple-hands handling (two closest only). (six-hq.com/human-nature-gardeners now serves the gallery itself via a rewrite.) Optional: something at six-hq.com/human-nature (currently 404; the show doesn't link there). EmailJS IDs (email box hidden until then). Gemini billing for painted portraits. Delete visits after the show if wanted.

**Never commit:** `SVG/` (classmates' photos, names, emails), `saves/`, `ITP NB/` (unreviewed), any key file.

Operator keys: E end visit · Enter/Space/N next person on goodbye · L keep list CSV · Esc pause · Shift+R clear garden · D debug · H set height · [ ] hand distance · V mute (until reload).
