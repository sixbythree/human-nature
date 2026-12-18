# Session handoff — Human Nature

**Version 1.3.0 · 2026-12-17 · Winter Show Dec 18–19 (4 h each day)**

Run locally: `npm run dev` → http://localhost:3000/app/?show&debug

**Gestures reworked (1.3.0), untested on a real camera:** each hand is read as one pose from 3D finger bends. Pinch = thumb+index touching, others folded (select/pick/close). OK sign = others up, held (sow — no shaking). Fist drag no longer drops on blur or when passing plants; hover waits until the drag and view glide are done. Press `D` for per-hand pose numbers and tune `TUNING` from them.

**Gemini art:** `node tools/gemini-art.mjs character|plants` — needs `tools/.gemini-key`.

Show mode is built: open `https://sixbythree.github.io/human-nature/app/?show`. Collective ITP garden, opening mirror with countdown portrait, Gemini-painted portrait revealed at goodbye, QR/email to a take-home page with real plant photos and facts. Gestures retuned (hands on head = sun, hover to select, `D` debug).

New, opt-in: `?show&mirror=character` turns the visitor into a 2D plant character — in the opening mirror, the corner box, and big in the sky where it is the weather (beams as the sun, happy tears in rain, sad tears + storm cloud when the garden is struggling). Not yet tried on the real camera. Next on it: an angry storm mood (pick a trigger) and Gemini-designed art once a key is in `tools/.gemini-key`. The live AI-stylized feed (rt-lcm) was tried and dropped.

**Blocked on accounts before the show:**
1. Firebase project → config into `app/show-config.js`, publish `firestore.rules`, Anonymous auth on, add `sixbythree.github.io` to authorized domains.
2. EmailJS IDs → `show-config.js`.
3. Gemini billing → on the show laptop open `?show&gemini=KEY` once.
4. Test the reworked gestures on the real camera (`D` overlay).

Operator keys: E end visit · N next person · Space skip wait · D debug. Delete visitor data after the show.
