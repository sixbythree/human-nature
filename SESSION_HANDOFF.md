# Session handoff — Human Nature

**Version 1.4.0 · 2026-12-18 · Winter Show Dec 18–19 (4 h each day)**

Run locally: `npm run dev` → http://localhost:3000/app/ (show mode is the default; `?classic` for the old game, `&debug` for the `D` overlay). Restart dev if it's still the old `npx serve` — only `tools/serve.mjs` saves the garden to `saves/` so it survives a restart.

**New in 1.4.0:** ITP helpers (18 classmates from the Visual Language card) visit through the gate, pick, weed, water, chase bugs, picnic, slide in heavy rain, and fall over when fanned. Birds, bees, ladybugs, butterflies, squirrel, ants and pests. Sound (V mutes). Basil, lavender and onion join the seeds (keys 1–0); wild and gift plants arrive on their own. Same-family plants form signed beds. The plant card was redesigned for learning. Rain prayers don't always work; the sun sometimes comes out by itself. T opens the time-out card; 1–4 fingers turn its pages; a fist closes it.

**Not yet tried on a real camera:** fan gust, finger-count pages, visitor badge colours, bottom-of-screen pointing.

**Blocked on accounts:**
1. Firebase project → config into `app/show-config.js`, publish `firestore.rules`, Anonymous auth, authorized domain `sixbythree.github.io`.
2. EmailJS IDs → `show-config.js`.
3. Gemini billing/key → `?gemini=KEY` on the show laptop; `tools/.gemini-key` for `node tools/gemini-art.mjs hands|character|plants`.

**Never commit:** `SVG/` (classmates' photos, names, emails), `saves/`, `ITP NB/` (unreviewed), any key file.

Operator keys: E end visit · N next person · Space skip wait / pause · Esc pause · Shift+R clear garden · D debug · V mute. Delete visitor data after the show.
