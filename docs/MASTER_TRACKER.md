# Master tracker — Human Nature

Version 1.2.0 · updated 2026-12-17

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
- [x] Live stylized feed tested and dropped: rt-lcm SD-Turbo on the M1 Max was laggy and off-style; island-look filter also rejected; all downloads removed

## In progress / blocked on accounts
- [ ] Firebase config (own project) — blocks QR, take-home pages, garden backup
- [ ] EmailJS IDs — blocks email option
- [ ] Gemini billing — blocks painted portraits (free tier has 0 image quota)
- [ ] Live-camera gesture test with real people

## Not started
- [ ] Character: angry storm mood + its control (options: hold rain longer, both hands, shake, overwatering, arms flung wide)
- [ ] Character: Gemini-designed illustrations (model sheet in four moods) — needs key in `tools/.gemini-key`
- [ ] Decide whether `?mirror=character` becomes the show default; live-camera test of the character (arms in view, sad mood mid-game)
- [ ] Field/garden art pass
- [ ] Gesture training
