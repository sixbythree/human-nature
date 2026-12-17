# Roadmap

## Before / during the Winter Show (Dec 18–19, 2026)
- Create own Firebase project; paste config into `app/show-config.js`; publish `firestore.rules`; enable Anonymous auth; add `sixbythree.github.io` to authorized domains
- EmailJS: service + template (`{{to_email}}`, `{{link}}`, `{{harvest}}`); paste IDs into `show-config.js`
- Gemini: enable billing on a project you control; run `node tools/gemini-portrait.mjs` for timings; set the key on the show laptop with `?show&gemini=KEY`
- Test gestures on the real camera with the `D` overlay; tune `TUNING` in `app/gestures.js`
- Delete visitor photos/visits from Firestore after the show

## Next
- Live stylized webcam feed: test `~/GitHub/tools/rt-lcm` (radames Real-Time LCM / SD-Turbo) locally on the M1 Max, or on a rented Hugging Face GPU
- Art pass on the field and garden (AI-generated backdrop, restyled plants)
- Gesture training (ml5 neuralNetwork on keypoints) if heuristics still miss
- Short animated clip of the painted portrait (Veo) as a take-home extra
