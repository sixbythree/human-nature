# Session handoff — Human Nature

**Version 1.5.0 · 2026-12-18 · Winter Show Dec 18–19 (4 h each day)**

Run locally: `npm run dev` → http://localhost:3000/app/ (show mode is the default; `?classic` for the old game, `&debug` for the `D` overlay). Restart dev if it's still the old `npx serve` — only `tools/serve.mjs` saves the garden to `saves/` so it survives a restart.

**New in 1.5.0:** finger-count pages work in any order (pinky counts); plant card rolled back to the simple layout with sun/rain clocks (5 mockups to choose from: https://claude.ai/artifact/J5ivoxJwDMyKufnbDsva9g); two thumbs up ends a visit; goodbye screen gives a garden title with the visitor's cartoon; gesture guide opens for each new visitor; QR codes (goodbye, corner, time-out card) go to six-hq.com/human-nature. 1.4.0 added the ITP helpers, creatures, sound, new plants and family beds.

**Not yet tried on a real camera:** fan gust, new finger counting (`D` shows "fingers up N"), two thumbs up, visitor badge colours, bottom-of-screen pointing.

**Next:** pick a card variation; build the take-home page at six-hq.com/human-nature (per-visitor needs Firebase).

**Blocked on accounts:**
1. Firebase project → config into `app/show-config.js`, publish `firestore.rules`, Anonymous auth, authorized domain `sixbythree.github.io`.
2. EmailJS IDs → `show-config.js`.
3. Gemini billing/key → `?gemini=KEY` on the show laptop; `tools/.gemini-key` for `node tools/gemini-art.mjs hands|character|plants`.

**Never commit:** `SVG/` (classmates' photos, names, emails), `saves/`, `ITP NB/` (unreviewed), any key file.

Operator keys: E end visit · N next person · Space skip wait (straight in if nobody is seen) / pause · Esc pause · Shift+R clear garden · D debug · V mute. Delete visitor data after the show.
