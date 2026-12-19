// Body and hand gestures from the webcam with ml5 (bodyPose for arms, handPose for fingers).
//
// Gestures:
//   O       both arms up over your head, hands together, elbows out   -> sun (held)
//   or      arms or open hands stretched out wide                      -> sun (held)
//   rain    praying hands: palms together in front of your chest      -> rain (held)
//   sow     an OK sign: thumb and index touching, the other three fingers up -> seeds fall (held)
//   chop    one flat hand swings down fast                            -> cut the selected plant
//   fist    close a hand and move it                                  -> drag the view
//   point   index finger out, the others curled: rest it on a plant   -> select / pick a plant
//   pinch   thumb and index touching, the other three folded down     -> select / pick a plant, close
//   peace   index and middle up, the others curled, moved left/right  -> choose a seed (held)
//   T       a time-out: one flat hand upright, the other flat across its fingertips -> show the gestures
//   peace   (the show, where seeds aren't chosen by gesture) a peace sign held up -> show the gestures
//
// Rays and praying are read from the body when it's in view, and from the two hands when
// you're too close for the camera to see your shoulders.
//
// Each hand is read as one pose at a time (open, fist, pinch, ok, point, peace or unclear) from the
// bend of each finger in 3D (handPose's keypoints3D), which, unlike the flat picture, still
// works when fingers point at the camera. A pose has to hold for a moment before it counts,
// and a frame or two of "unclear" (a blurred, moving hand) doesn't end it.
//
// Camera positions are mirrored and normalized: u is 0 at the left, v is 0 at the top.
// state.hands carries the same points mapped onto the screen, for the ghost hands.

const ML5_SRC = "https://unpkg.com/ml5@1.4.0/dist/ml5.min.js";

export const TUNING = {
  minConfidence: 0.3,
  oHold: 0.35,          // seconds the O must be held before the sun comes out
  oGrace: 0.25,         // a missed frame or two while forming the O doesn't start the count again
  oRelease: 0.35,       // seconds without the O before the sun goes
  swingWindow: 0.45,    // seconds a chop can take
  reachFrom: 0.4,       // screen height below which hands are stretched downward...
  reachStretch: 0.6,    // ...by this much, so the bottom of the screen is easy to reach
  // Height: the pointer follows where the person's shoulders sit in the camera, so a child and
  // a tall adult reach the same parts of the screen with their hands at chest height.
  heightRef: 0.42,      // shoulder line (share of camera height) the screen mapping was set for
  heightFollow: 0.85,   // how much of the difference from heightRef is made up
  heightMax: 0.2,       // the most the mapping shifts (share of camera height)
  countHold: 0.4,       // seconds a finger count must lead before it flips the card's page
  countAgree: 0.7,      // …agreeing in this share of the frames in that time (jitter is fine)
  countReach: 1.3,      // a counted finger's tip reaches past its knuckle by this (fold ratio)
  countReachPinky: 1.15,
  countShare: 0.8,      // …and at least this share of the furthest finger's reach
  countBend: 110,       // …and bends less than this, in degrees
  countBendPinky: 125,
  // Two thumbs up ends the visit: both hands, thumb pointing up, the other fingers folded.
  thumbsHold: 0.6,      // seconds both thumbs must be up
  thumbHoldOne: 1.0,    // to start, one thumb up held this long also counts (low hands: often only one is found)
  thumbsEndHold: 2.0,   // to end a visit: both thumbs up, held this long (a short or one-thumb read ended visits by accident)
  exitHold: 1.2,        // or: rock on (🤘) held this long ends a visit
  exitHigh: 0.45,       // …above the head when the body is seen, else the palm in this top share of the screen
  thumbReach: 0.4,      // thumb tip to its base, over the palm size (in the picture)
  thumbUpright: 0.8,    // the thumb rises at least this much for each unit it leans sideways
  thumbCurled: 1.35,    // a finger counts as folded for a thumbs-up under this fold (3D or picture)
  thumbClear: 0.3,      // thumbs up: the thumb tip at least this far (palm sizes, in the picture) from
                        // the folded fingers' middle joints; in a fist it lies against them
    // Show mode: hands further from the camera than this are ignored. It's the hand's size in
  // the picture, wrist to middle knuckle, in screen heights (about 0.12 at arm's length from
  // the camera, 0.04 at 2 m). Tune it live with [ and ].
  handMinSize: 0.055,
  handBehind: 0.5,      // …and hands under this share of the nearest hand's size (people behind)
  fanWindow: 1.1,       // seconds a fan (open hand waved side to side) is read over
  fanTurns: 3,          // direction changes needed for a fan
  fanReach: 0.5,        // hand sizes each sweep of the fan has to travel
  fanCooldown: 1.5,     // seconds between gusts
  chopDistance: 0.7,    // shoulder widths a wrist must drop (body tracking)
  otherArmStill: 1.6,   // the other wrist moves less than this, in shoulder widths
  handChopDrop: 2.2,    // hand sizes the hand must drop (hand tracking, for when you're close)
  handChopWindow: 0.35, // seconds that drop can take
  handChopMin: 0.15,    // …and at least this share of the camera's height (edge-on hands look small)
  swingCooldown: 1.1,
  // Hands. A finger's bend is the sum of the angles at its three joints, in degrees, in 3D:
  // about 0–40 straight, 200+ in a tight fist. Press D to see each hand's numbers live.
  straightBelow: 70,    // a finger bent less than this is straight
  curledAbove: 140,     // …and more than this is curled
  indexTucked: 150,     // an index bent past this is folded into a fist, not pinching
  pinchGap: 25,         // in a pinch the index is bent at least this much less than the folded fingers
  tipInPalm: 0.7,       // index tip this close to the palm centre (in palm sizes) is a fist too
  // A fist, from any side: the fingertips fold back closer to the wrist than their own
  // knuckles are. "Fold" is fingertip-to-wrist over knuckle-to-wrist (middle, ring and pinky
  // averaged): about 0.5–0.8 in a fist, 1.4+ when the fingers reach out (open, flat, OK,
  // pinched together, edge-on). Read in 3D and in the flat picture; a fist needs both.
  foldFist: 1.0,
  foldDragging: 1.1,    // looser while already dragging, so turning the fist doesn't drop it
  foldOpen: 1.3,        // past this (in 3D or the picture) the fingers are out: ends a drag
  fingerOut: 1.35,      // one finger reaching out (pointing, peace): its own fold past this
  fingerIn: 1.15,       // one finger folded back: its own fold under this
  touchOn: 0.38,        // thumb tip to index tip, in palm sizes (wrist to middle knuckle), 3D
  touchOff: 0.55,
  // How long a pose must hold before it counts, and how long "unclear" frames are ignored.
  poseHold: { open: 0.1, fist: 0.1, pinch: 0.12, ok: 0.18, point: 0.15, peace: 0.2, rock: 0.15 },
  unclearGrace: 0.35,
  sowEvery: 0.2,        // seconds between seeds while sowing
  pointHold: 0.1,       // extra seconds pointing (or making a peace sign) before it counts
  pointRelease: 0.25,   // seconds without it before it ends (a peace sign then chooses the seed)
  tHold: 0.5,           // seconds the time-out T must be held to show the gestures
  peaceHold: 0.45,      // seconds a peace sign must be held to show the gestures (the show)
  palmHold: 0.5,        // seconds one open hand held still counts as a resting palm
  palmStill: 0.8,       // …moving less than this many hand sizes
  dupGap: 0.45,         // two hands found this close (hand sizes) are one hand found twice
  dragLost: 0.8,        // seconds the dragging fist can vanish (blur, lost tracking) before the drag ends (the view coasts meanwhile)
  regrab: 0.3,          // a new fist this close (screen share) to where the old one was carries on the drag
  // Praying hands (rain), from body tracking: wrists this close together (shoulder widths),
  // held this long before the rain starts, and gone this long before it stops.
  prayGap: 0.55,
  prayHold: 0.3,
  prayRelease: 0.4,
  // Sun: arms stretched out. Each wrist this many shoulder widths from its shoulder, the arm
  // this straight (shoulder-to-wrist over upper arm plus forearm), the wrist no lower than
  // this many shoulder widths below the shoulders, and the wrists this far apart.
  stretchReach: 1.15,
  stretchStraight: 0.85,
  stretchLow: 0.5,
  stretchSpread: 2.6,
  raysSpread: 1.8,      // or: both wrists above the shoulders, open hands, this far apart
  // Up close, from the hands alone: two open hands this many hand sizes apart are the sun,
  // and two upright hands with palms this close are praying.
  raysHandSpread: 3.2,
  prayHandGap: 1.3,
  // Palm vs back of the hand (only for the ghost hands now): 0 is edge-on, 1 fully flat.
  backFlatness: 0.25,
  handTimeout: 0.45,    // seconds a hand stays after it was last seen
  dragSmoothing: 0.55,  // 0..1, how much of each new fist position is used (lower is smoother)
  dragDeadZone: 0.0015, // fist movements smaller than this (share of the screen) are ignored
  // Gestures never overlap: after one ends (or a quick one fires), nothing new starts for this long.
  afterHeld: 0.45,      // after sun, rain or sowing
  afterDrag: 0.3,       // after a fist drag, before a new one can start
  dragReleaseFrames: 2, // hand readings in a row with the fingers open that end a drag
  dragVelWindow: 0.3,   // seconds over which the fling speed is measured
  afterQuick: 0.6,      // after a pinch or chop
  ghostHandSize: 0.1,   // largest drawn hand, wrist to middle knuckle, as a share of the screen
};

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.ml5) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Couldn't load ml5."));
    document.head.appendChild(s);
  });
}

// u and v are normalized by width and height, so horizontal distances are scaled by the aspect ratio.
let aspect = 4 / 3;
const dist = (a, b) => Math.hypot((a.u - b.u) * aspect, a.v - b.v);

const FINGERS = ["index_finger", "middle_finger", "ring_finger", "pinky_finger"];

// lockHands (the show): nobody's hands do anything until someone gives two thumbs up, which
// starts a shift ("shiftStart") until unlock(); thumbs up during a shift ends it
// ("thumbsUp"). Only hands near the camera count (handMinSize), so people further back
// can't start or play. (Locking onto one person's two hands lost a hand too often.)
export function createGestures({ video, onEvent: deliver, onStatus, view, lockHands = false, seedGestures = true }) {
  let lock = null;        // truthy while someone's shift is on
  let lockFree = false;   // operator override: every hand counts (testing without a lock)
  const gated = () => lockHands && !lock && !lockFree;
  const onEvent = (type, data) => { if (!gated()) deliver(type, data); };
  const state = {
    ready: false,
    sun: false,
    rain: 0,          // 0..1
    backShown: false,
    cursor: { x: 0.5, y: 0.5, visible: false, pinch: false, fist: false },
    label: "",
    bodySeen: false,
    handsSeen: 0,
    hands: [],        // [{ pts: [{x,y}] (21, screen 0..1), pinch, fist, open, back, alpha }]
    oProgress: 0,
    thumbsProgress: 0,
    thumbsStarting: true,
    bodyPts: null,    // { name: { u, v } } mirrored camera points, while a body is in view
    debug: { o: { seen: [], o: false, rays: false }, pray: false, handRays: false, handPray: false, t: false, lastChop: null, lastPinch: null },
    art: null,        // { kind: "pray", at: {x,y} } or { kind: "rays", at: [{x,y},{x,y}] }, screen 0..1
    pointAt: null,    // the pointing fingertip (screen 0..1) while pointing
  };

  let vw = 640;
  let vh = 480;
  let body = null;
  let bodyAt = 0;
  let shoulderSeenAt = 0;
  const wristHist = { left: [], right: [] };
  let oTime = 0;
  let oMissing = 0;
  let prayTime = 0;
  let prayMissing = 0;
  let tTime = 0;
  let tFired = false;
  let thumbsTime = 0, thumbsFired = false;
  let exitTime = 0, exitFired = false;
  let lastHandsAt = 0, handGap = 0.05;
  // Seconds a hand reading stays usable: the usual window, or longer when handPose is slow.
  const keep = (base) => Math.max(base, handGap * 2.5);
  let pointHand = null;
  let raysAt = null, raysSeenAt = -10, prayAt = null;
  let sunEndedAt = -10;
  let lastSwing = -10;
  let lastFan = -10;
  let countFired = 0;
  const countLog = [];
  let sowHand = null;
  let seedHand = null;
  let lastSow = 0;
  // One gesture at a time. `active` is the held gesture running now ("sun", "rain", "sow"
  // or "drag"); while it runs, no other gesture can start. When any gesture ends or fires,
  // nothing new can start until `quietUntil`, so letting go of one doesn't trigger another.
  let active = null;
  let dragHand = null;
  let quietUntil = 0;
  let dragEndedAt = -10;
  const free = (t) => active === null && t >= quietUntil && oTime === 0 && prayTime === 0 && tTime === 0;
  function endActive(t, quiet) {
    active = null;
    dragHand = null;
    sowHand = null;
    seedHand = null;
    pointHand = null;
    quietUntil = Math.max(quietUntil, t + quiet);
  }
  let flash = { text: "", until: 0 };
  // Tracked hands, matched between frames by where they are.
  let tracked = [];

  const now = () => performance.now() / 1000;
  const mirror = (kp) => ({ u: 1 - kp.x / vw, v: kp.y / vh });

  // Camera to screen with one scale for both axes (no stretching): the middle of the
  // camera frame fills the screen, so you don't have to reach the edges.
  // Camera to screen. The lower part of the picture is stretched, so a hand at a comfortable
  // height (about three quarters of the way down the camera) reaches the bottom of the screen;
  // otherwise pointing at the nearest plants meant pushing your hand out of the camera's view.
  function toScreen(p) {
    const { w, h } = view();
    const s = Math.max(w / (0.72 * vw), h / (0.8 * vh));
    const y = (h / 2 + ((p.v - heightShift()) * vh - vh / 2) * s) / h;
    return {
      x: (w / 2 + (p.u * vw - vw / 2) * s) / w,
      y: y > TUNING.reachFrom ? y + (y - TUNING.reachFrom) * TUNING.reachStretch : y,
    };
  }
  const clamp01 = (n) => Math.max(0, Math.min(1, n));

  // A hand's 21 points on screen. Hands close to the camera would cover the field, so the
  // drawn hand is shrunk around the palm to at most a set size; it still moves with you.
  function screenHand(info) {
    const { w, h } = view();
    const pts = info.pts.map(toScreen);
    const palmIdx = [0, 5, 9, 17];
    const cx = palmIdx.reduce((a, i) => a + pts[i].x, 0) / 4;
    const cy = palmIdx.reduce((a, i) => a + pts[i].y, 0) / 4;
    const sizePx = Math.hypot((pts[0].x - pts[9].x) * w, (pts[0].y - pts[9].y) * h);
    const cap = Math.min(w, h) * TUNING.ghostHandSize;
    const k = sizePx > cap ? cap / sizePx : 1;
    return pts.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }));
  }

  function bodyPoint(name) {
    if (!body) return null;
    const kp = body.keypoints.find((k) => k.name === name);
    if (!kp || (kp.confidence ?? 0) < TUNING.minConfidence) return null;
    return mirror(kp);
  }

  function emit(type, data = {}) {
    flash = { text: type, until: now() + 0.9 };
    state.debug.lastEvent = { type, t: now() };
    onEvent(type, data);
  }

  // ---------- body ----------

  // Where this person's shoulders sit in the camera, eased so it doesn't wobble. Taller people
  // have higher shoulders (smaller v); the pointer mapping moves with them (see toScreen).
  function trackShoulders(t) {
    const l = state.bodyPts?.left_shoulder;
    const r = state.bodyPts?.right_shoulder;
    if (!l || !r) {
      if (t - shoulderSeenAt > 3) state.shoulderV = null; // gone: the next person starts fresh
      return;
    }
    const v = (l.v + r.v) / 2;
    shoulderSeenAt = t;
    state.shoulderV = state.shoulderV == null ? v : state.shoulderV + (v - state.shoulderV) * 0.06;
  }
  function heightShift() {
    if (state.shoulderV == null) return 0;
    const d = (state.shoulderV - TUNING.heightRef) * TUNING.heightFollow;
    return Math.max(-TUNING.heightMax, Math.min(TUNING.heightMax, d));
  }

  function gotBody(results) {
    body = results && results[0] ? results[0] : null;
    bodyAt = now();
    state.bodyPts = null;
    if (!body) { trackShoulders(bodyAt); return; }
    state.bodyPts = {};
    for (const k of body.keypoints) if ((k.confidence ?? 0) >= TUNING.minConfidence) state.bodyPts[k.name] = mirror(k);
    const t = bodyAt;
    trackShoulders(t);
    for (const side of ["left", "right"]) {
      const w = bodyPoint(`${side}_wrist`);
      const h = wristHist[side];
      if (w) h.push({ t, u: w.u, v: w.v });
      while (h.length && t - h[0].t > 0.6) h.shift();
    }
    checkSwings(t);
  }

  // A fast one-armed swing down (chop). A chop can come from body tracking or hand tracking.
  // It fires only when nothing else is running (bringing hands down to pray isn't a chop).
  function chopAllowed(t) {
    if (t - lastSwing < TUNING.swingCooldown || state.sun || oTime > 0 || prayTime > 0 || tTime > 0 || t - sunEndedAt < 0.8) return false;
    if (active !== null) return false;
    if (active === null && t < quietUntil) return false;
    return !tracked.some((tr) => t - tr.t < 0.3 && tr.pinchFired);
  }

  function tryChop(t, x) {
    if (!chopAllowed(t)) return false;
    lastSwing = t;
    quietUntil = t + TUNING.afterQuick;
    emit("chop", { x });
    clearHist();
    for (const tr of tracked) tr.hist = [];
    return true;
  }

  function checkSwings(t) {
    if (t - lastSwing < TUNING.swingCooldown || t - sunEndedAt < 0.8) return;
    const ls = bodyPoint("left_shoulder");
    const rs = bodyPoint("right_shoulder");
    if (!ls || !rs) return;
    const sw = Math.max(0.05, dist(ls, rs));
    const shoulderV = (ls.v + rs.v) / 2;

    const travel = (h) => {
      const last = h[h.length - 1];
      const win = h.filter((s) => last && last.t - s.t <= TUNING.swingWindow);
      if (win.length < 3) return null;
      let high = win[0];
      let low = win[0];
      for (const s of win) {
        if (s.v < high.v) high = s;
        if (s.v > low.v) low = s;
      }
      return { last, high, low, range: (low.v - high.v) / sw };
    };

    const L = travel(wristHist.left);
    const R = travel(wristHist.right);
    for (const [a, b] of [[L, R], [R, L]]) {
      if (!a) continue;
      if (b && b.range > TUNING.otherArmStill) continue;
      const { last, high } = a;
      const drop = (last.v - high.v) / sw;
      if (drop > TUNING.chopDistance && high.t < last.t && high.v < shoulderV + 0.4 * sw && last.v > shoulderV + 0.15 * sw) {
        if (tryChop(t, clamp01(toScreen(last).x))) return;
      }
    }
  }

  function clearHist() {
    wristHist.left.length = 0;
    wristHist.right.length = 0;
  }

  function checkO() {
    const nose = bodyPoint("nose");
    const lw = bodyPoint("left_wrist");
    const rw = bodyPoint("right_wrist");
    const le = bodyPoint("left_elbow");
    const re = bodyPoint("right_elbow");
    const ls = bodyPoint("left_shoulder");
    const rs = bodyPoint("right_shoulder");
    const dbg = state.debug.o;
    dbg.seen = [["wrists", lw && rw], ["elbows", le && re], ["shoulders", ls && rs], ["nose", nose]].filter(([, ok]) => !ok).map(([n]) => n);
    dbg.o = false;
    dbg.rays = false;
    if (!le || !re || !ls || !rs) return false;
    const sw = Math.max(0.05, dist(ls, rs));
    const shoulderV = (ls.v + rs.v) / 2;
    const elbowsOut = Math.abs(le.u - re.u) * aspect > sw * 1.05;
    // Wrists over the head often leave the top of the frame; elbows high and wide is
    // enough when the wrists are lost but the elbows are well above the shoulders.
    if (lw && rw) {
      const top = nose ? nose.v : shoulderV - sw * 0.6;
      const handsUp = lw.v < top && rw.v < top;
      const handsTogether = dist(lw, rw) < sw * 1.0;
      const elbowsUp = le.v < shoulderV && re.v < shoulderV;
      dbg.o = handsUp && handsTogether && elbowsUp && elbowsOut;
      // The sun stretch: both arms stretched out away from the body, sideways or up, like a
      // big morning stretch. Each arm reaches well past its shoulder and is fairly straight
      // (shoulder to wrist nearly the length of the arm), the wrists aren't hanging down, and
      // they're far apart. What the hands do doesn't matter.
      const arm = (s, e, w) => {
        const reach = dist(s, w);
        const straight = reach / Math.max(1e-6, dist(s, e) + dist(e, w));
        return reach > sw * TUNING.stretchReach && straight > TUNING.stretchStraight && w.v < shoulderV + sw * TUNING.stretchLow;
      };
      const wide = Math.abs(lw.u - rw.u) * aspect > sw * TUNING.stretchSpread;
      // …or both hands raised above the shoulders and spread wide, open (a closed hand, like a
      // fist or pointing, means it isn't the sun).
      const up = (w) => w.v < shoulderV - sw * 0.1;
      const spread = Math.abs(lw.u - rw.u) * aspect > sw * TUNING.raysSpread;
      const closed = tracked.some((tr) => now() - tr.t < 0.25 && ["fist", "pinch", "point", "ok"].includes(tr.pose));
      // …or simply both hands raised above the head (the gesture the card shows), apart or not.
      dbg.rays = (arm(ls, le, lw) && arm(rs, re, rw) && wide) || (up(lw) && up(rw) && spread && !closed) || (handsUp && !closed);
      if (dbg.rays) { raysAt = [toScreen(lw), toScreen(rw)]; raysSeenAt = now(); }
    } else {
      // No wrists (stretched past the edge of the picture, or raised in an O over the head):
      // elbows out wide at shoulder height or above is the stretch; up high is the O.
      dbg.o = le.v < shoulderV - sw * 0.35 && re.v < shoulderV - sw * 0.35 && elbowsOut;
      dbg.rays = !dbg.o && Math.abs(le.u - re.u) * aspect > sw * 1.9 && le.v < shoulderV + sw * 0.3 && re.v < shoulderV + sw * 0.3;
    }
    return dbg.o || dbg.rays;
  }

  // Praying hands: both wrists together in front of the chest, below the face, above the waist.
  function checkPray() {
    const lw = bodyPoint("left_wrist");
    const rw = bodyPoint("right_wrist");
    const ls = bodyPoint("left_shoulder");
    const rs = bodyPoint("right_shoulder");
    state.debug.pray = false;
    if (!lw || !rw || !ls || !rs) return false;
    const sw = Math.max(0.05, dist(ls, rs));
    const shoulderV = (ls.v + rs.v) / 2;
    const mid = { u: (lw.u + rw.u) / 2, v: (lw.v + rw.v) / 2 };
    const together = dist(lw, rw) < sw * TUNING.prayGap;
    const atChest = mid.v > shoulderV - sw * 0.45 && mid.v < shoulderV + sw * 1.7;
    const centred = Math.abs(mid.u - (ls.u + rs.u) / 2) * aspect < sw * 0.7;
    state.debug.pray = together && atChest && centred;
    if (state.debug.pray) prayAt = toScreen(mid);
    return state.debug.pray;
  }

  // ---------- two-handed poses, from the hands alone ----------

  const freshHands = () => tracked.filter((tr) => !tr.lost && now() - tr.t < 0.25);
  // Up close: two open hands, fingers up, stretched wide apart: the sun.
  function checkHandRays() {
    state.debug.handRays = false;
    const hs = freshHands();
    if (hs.length !== 2) return false;
    const [a, b] = hs;
    const size = (a.info.size + b.info.size) / 2;
    const apart = Math.abs(a.info.palm.u - b.info.palm.u) * aspect > size * TUNING.raysHandSpread;
    const open = (tr) => tr.pose === "open" && tr.info.straight >= 3;
    const level = Math.abs(a.info.palm.v - b.info.palm.v) < size * 2;
    state.debug.handRays = apart && level && open(a) && open(b) && !across(a.info) && !across(b.info);
    if (state.debug.handRays) { raysAt = [toScreen(a.info.palm), toScreen(b.info.palm)]; raysSeenAt = now(); }
    return state.debug.handRays;
  }

  // Which way a hand points, wrist to middle fingertip, in screen-shaped units (y down).
  const handDir = (info) => ({ x: (info.pts[12].u - info.pts[0].u) * aspect, y: info.pts[12].v - info.pts[0].v });
  const upright = (info) => { const d = handDir(info); return d.y < 0 && Math.abs(d.x) < -d.y * 0.6; };
  const across = (info) => { const d = handDir(info); return Math.abs(d.y) < Math.abs(d.x) * 0.6; };



  // Up close: two upright hands with their palms together.
  function checkHandPray() {
    state.debug.handPray = false;
    const hs = freshHands();
    if (hs.length !== 2) return false;
    const [a, b] = hs;
    const size = (a.info.size + b.info.size) / 2;
    const close = dist(a.info.palm, b.info.palm) < size * TUNING.prayHandGap;
    const flat = (tr) => tr.info.straight >= 2 && tr.pose !== "fist";
    state.debug.handPray = close && upright(a.info) && upright(b.info) && flat(a) && flat(b);
    if (state.debug.handPray) prayAt = toScreen({ u: (a.info.palm.u + b.info.palm.u) / 2, v: (a.info.palm.v + b.info.palm.v) / 2 });
    return state.debug.handPray;
  }

  // The time-out T: one flat hand upright, the other flat across the top of its fingers.
  // Forgiving on purpose: the hand model loses track where hands overlap, so the hands only
  // need to be roughly upright and roughly level, flat (fingers reaching out, read by reach,
  // not bend angles), and the bar's hand somewhere over the top of the stem's fingers.
  function checkT() {
    state.debug.t = false;
    const hs = freshHands();
    if (hs.length !== 2) return false;
    const dirOf = (info) => handDir(info);
    const flat = (info) => info.out.filter(Boolean).length >= 3 || info.straight >= 3;
    for (const [s, c] of [[hs[0], hs[1]], [hs[1], hs[0]]]) {
      const ds = dirOf(s.info);
      const dc = dirOf(c.info);
      const stemUp = ds.y < 0 && Math.abs(ds.x) < -ds.y * 0.9;      // within ~42° of straight up
      const barLevel = Math.abs(dc.y) < Math.abs(dc.x) * 0.9;        // within ~42° of level
      if (!stemUp || !barLevel || !flat(s.info) || !flat(c.info)) continue;
      const size = (s.info.size + c.info.size) / 2;
      // The stem's top: its fingertips, or its knuckles when the tips are lost behind the bar.
      const top = [8, 12, 16, 5, 9, 13].map((i) => s.info.pts[i]);
      const near = c.info.pts.some((p) => top.some((q) => dist(p, q) < size * 1.3));
      const above = c.info.palm.v < s.info.palm.v - size * 0.3;
      if (near && above) { state.debug.t = true; return true; }
    }
    return false;
  }

  // ---------- hands ----------

  function readHand(hand) {
    const pts = hand.keypoints.map(mirror);
    const by = {};
    hand.keypoints.forEach((k, i) => { by[k.name] = pts[i]; });
    const wrist = by.wrist;
    const size = Math.max(0.005, dist(wrist, by.middle_finger_mcp));
    const palm = {
      u: (wrist.u + by.index_finger_mcp.u + by.middle_finger_mcp.u + by.pinky_finger_mcp.u) / 4,
      v: (wrist.v + by.index_finger_mcp.v + by.middle_finger_mcp.v + by.pinky_finger_mcp.v) / 4,
    };
    const pinchAt = { u: (by.thumb_tip.u + by.index_finger_tip.u) / 2, v: (by.thumb_tip.v + by.index_finger_tip.v) / 2 };

    // 3D points (metres, from handPose). Without them, fall back to the flat picture.
    const k3 = hand.keypoints3D && hand.keypoints3D.length >= 21
      ? hand.keypoints3D.map((k) => ({ x: k.x, y: k.y, z: k.z || 0 }))
      : pts.map((p) => ({ x: p.u * aspect, y: p.v, z: 0 }));
    const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
    const len = (a) => Math.hypot(a.x, a.y, a.z);
    const d3 = (i, j) => len(sub(k3[i], k3[j]));
    const angle = (a, b, c) => {
      const p = sub(k3[b], k3[a]);
      const q = sub(k3[c], k3[b]);
      const cos = (p.x * q.x + p.y * q.y + p.z * q.z) / Math.max(1e-9, len(p) * len(q));
      return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
    };
    const palm3 = Math.max(1e-6, d3(0, 9));
    // Bend of index, middle, ring, pinky: wrist→knuckle→middle joint→end joint→tip.
    const bend = [5, 9, 13, 17].map((m) => angle(0, m, m + 1) + angle(m, m + 1, m + 2) + angle(m + 1, m + 2, m + 3));
    const fingers = bend.map((b) => (b < TUNING.straightBelow ? "straight" : b > TUNING.curledAbove ? "curled" : "bent"));
    const straight = fingers.filter((f) => f === "straight").length;
    const curled = fingers.filter((f) => f === "curled").length;
    // Thumb tip to index tip, and how close the index tip is to the middle of the palm.
    // It has to look touching in the picture too: pointing down at the camera, the 3D guess
    // puts the thumb on the index tip when it's nowhere near it (that read as a pinch).
    const touch = Math.max(d3(4, 8) / palm3, dist(pts[4], pts[8]) / Math.max(1e-6, dist(pts[0], pts[9])));
    const c3 = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + k3[i].x / 5, y: a.y + k3[i].y / 5, z: a.z + k3[i].z / 5 }), { x: 0, y: 0, z: 0 });
    const tipPalm = len(sub(k3[8], c3)) / palm3;
    // Fold: fingertip-to-wrist over knuckle-to-wrist, in 3D and in the flat picture.
    const fold = (d, pairs) => pairs.reduce((a, [tip, mcp]) => a + d(tip, 0) / Math.max(1e-6, d(mcp, 0)), 0) / pairs.length;
    const d2 = (i, j) => dist(pts[i], pts[j]);
    const OTHERS = [[12, 9], [16, 13], [20, 17]];
    const fold3 = fold(d3, OTHERS);
    const fold2 = fold(d2, OTHERS);
    const idxFold3 = fold(d3, [[8, 5]]);
    const idxFold2 = fold(d2, [[8, 5]]);
    // Each finger on its own (index, middle, ring, pinky): out (tip well past its knuckle, in
    // 3D or in the picture) or in (folded back, in both). Curved or straight doesn't matter.
    const PAIRS = [[8, 5], [12, 9], [16, 13], [20, 17]];
    const f3 = PAIRS.map((pr) => fold(d3, [pr]));
    const f2 = PAIRS.map((pr) => fold(d2, [pr]));
    const out = f3.map((v, i) => v > TUNING.fingerOut || f2[i] > TUNING.fingerOut + 0.05);
    const tucked = f3.map((v, i) => v < TUNING.fingerIn && f2[i] < TUNING.fingerIn + 0.1);
    // Counting fingers held up (for the time-out card's pages). "out" above is loose on
    // purpose (it catches a hooked pointing finger), so a finger lowered only halfway still
    // reads as out, and counts would only ever go up. Here a finger is up when it reaches
    // nearly as far as the hand's furthest finger AND isn't bent hard. The pinky is short and
    // rarely held dead straight, so it gets an easier bar.
    const reach = f3.map((v, i) => Math.max(v, f2[i]));
    const most = Math.max(...reach);
    const up = reach.map((r, i) => {
      const minReach = i === 3 ? TUNING.countReachPinky : TUNING.countReach;
      const maxBend = i === 3 ? TUNING.countBendPinky : TUNING.countBend;
      return r > minReach && r > most * TUNING.countShare && bend[i] < maxBend;
    });
    // Thumb up: at least three fingers folded (in 3D or in the picture: a sideways fist fools
    // the 3D guess), none held up, the thumb reaching out and pointing up (v grows downward),
    // its tip above every finger knuckle. Kept loose on purpose: the strict version almost
    // never fired at the show.
    const palm2 = Math.max(1e-6, d2(0, 9));
    const tdx = pts[4].u - pts[2].u;
    const tdy = pts[2].v - pts[4].v;
    const folded = f3.filter((v, i) => Math.min(v, f2[i]) < TUNING.thumbCurled).length;
    // With the hands held low (chest or waist), the thumb often points partly at the camera:
    // in the picture it looks short and leans. So the thumb counts as up if either the
    // picture or the 3D reading (y down, like the picture) says so.
    const thumbLen2 = d2(4, 2) / palm2;
    const up2 = thumbLen2 > TUNING.thumbReach && tdy > Math.abs(tdx) * aspect * TUNING.thumbUpright;
    const tv = sub(k3[4], k3[2]);
    const thumbLen3 = len(tv) / palm3;
    const up3 = !!hand.keypoints3D && thumbLen3 > TUNING.thumbReach && -tv.y > Math.hypot(tv.x, tv.z) * 0.7;
    const thumbLen = Math.max(thumbLen2, thumbLen3);
    // The tip above the index knuckle (the top one in a thumbs-up); it used to have to clear
    // every knuckle, which a tilted, low hand rarely does.
    const tipHigh = pts[4].v < pts[5].v;
    // Clear of the fingers: in a fist the thumb rests on the folded index and middle (from the
    // side it even points up), which read as a thumbs-up and blocked the fist.
    const thumbGap = Math.min(...[6, 7, 10, 11].map((i) => d2(4, i))) / palm2;
    const thumbUp = folded >= 3 && !up.some(Boolean) && (up2 || up3) && (tipHigh || up3) && thumbGap > TUNING.thumbClear;
    return { pts, size, bend, fingers, straight, curled, touch, tipPalm, fold3, fold2, idxFold3, idxFold2, out, tucked, up, thumbUp, folded, thumbLen, thumbGap, palm, pinchAt, facing: facing(hand, pts), has3D: !!hand.keypoints3D, score: hand.confidence ?? 1 };
  }

  // One raw pose from one frame. `touching` has hysteresis, so it's passed in.
  // Fist vs pinch: in a pinch the index reaches out to meet the thumb; in a fist it's folded
  // into the palm (bent hard, tip near the palm), even when the thumb rests on it.
  // Pinch vs OK: the same thumb-to-index touch, but the other three fingers folded (pinch)
  // or held up (OK). Anything in between is "unclear" and does nothing.
  function rawPose(info, touching, dragging = false) {
    const [index, middle, ring, pinky] = info.fingers;
    // A fist: every fingertip folded back nearer the wrist than its knuckle, in 3D and in the
    // picture. This is the only way a hand counts as a fist (finger bend angles alone are
    // fooled by edge-on and bunched-up hands).
    const lim = dragging ? TUNING.foldDragging : TUNING.foldFist;
    const both = info.fold3 < lim && info.fold2 < lim + 0.05 && info.idxFold3 < lim + 0.1 && info.idxFold2 < lim + 0.25;
    // The 3D guess is often wrong for a closed hand (it pushes folded fingers out toward the
    // camera), and the picture is wrong for some angles. So one reading that is clearly folded
    // is enough, as long as the other doesn't say the fingers are out.
    const one = (a, b, ia, ib) => a < lim - 0.15 && ia < lim && b < TUNING.foldOpen && ib < TUNING.foldOpen + 0.1;
    const fistShape = both || one(info.fold3, info.fold2, info.idxFold3, info.idxFold2) || one(info.fold2, info.fold3, info.idxFold2, info.idxFold3);
    const fingersOut = info.fold3 > TUNING.foldOpen || info.fold2 > TUNING.foldOpen + 0.05;
    const others = [middle, ring, pinky];
    const othersUp = others.filter((s) => s === "straight").length;
    const othersDown = others.filter((s) => s !== "straight").length;
    const othersCurled = others.filter((s) => s === "curled").length;
    const indexTucked = info.bend[0] > TUNING.indexTucked || info.tipPalm < TUNING.tipInPalm;
    // A thumbs-up is folded like a fist; keep it from starting a drag.
    if (info.thumbUp && !dragging) return "unclear";
    // Rock on 🤘: index and pinky out, middle and ring folded, thumb either way. Ends a visit.
    // Checked before the point (which also has the middle and ring folded); the pinky must
    // clearly be up, so a point with a loose pinky doesn't read as it.
    const [idxOut, , , pinkyOut] = info.out;
    const [, midIn, ringIn] = info.tucked;
    if (!touching && (idxOut || index === "straight") && (info.up[3] || pinky === "straight") && pinkyOut
      && (midIn || middle === "curled") && (ringIn || ring === "curled") && middle !== "straight" && ring !== "straight") return "rock";
    if (fistShape) return "fist";
    if (touching && !indexTucked) {
      if (othersUp >= 2 && middle === "straight") return "ok";
      // A loose fist also has the thumb near the index tip; a pinch keeps the index straighter
      // than the fingers folded under it.
      const othersBend = (info.bend[1] + info.bend[2] + info.bend[3]) / 3;
      if (othersDown === 3 && othersCurled >= 1 && othersBend - info.bend[0] >= TUNING.pinchGap) return "pinch";
      return "unclear";
    }
    // Fingers reaching out but not read as straight (edge-on flat hand): open.
    if (fingersOut && info.straight < 3 && !touching && index !== "straight") return "open";
    if (index === "straight" && middle === "straight" && ring !== "straight" && pinky !== "straight" && (ring === "curled" || pinky === "curled") && !touching) return "peace";
    // A relaxed peace sign (fingers a little bent, a ring finger half down, the thumb out or
    // holding the others): index and middle clearly reaching out, ring and pinky not, and at
    // least one of those two folded back. Checked before the point, which it would read as.
    const [iOut0, mOut0, rOut0, pOut0] = info.out;
    const [, , rIn0, pIn0] = info.tucked;
    if (!touching && (iOut0 || index === "straight") && mOut0 && !rOut0 && !pOut0
      && ring !== "straight" && pinky !== "straight" && (rIn0 || pIn0 || ring === "curled" || pinky === "curled")) return "peace";
    if (index === "straight" && middle !== "straight" && othersCurled >= 2 && !touching) return "point";
    // The same two by reach, for a hooked or turned finger the bend angles miss: the index
    // (and for peace, the middle) out past its knuckle, the rest folded back.
    const [iOut, mOut] = info.out;
    const [, mIn, rIn, pIn] = info.tucked;
    if (!touching && iOut && mOut && rIn && pIn) return "peace";
    if (!touching && iOut && !mOut && mIn && (rIn || pIn)) return "point";
    if (info.straight >= 3 && !touching) return "open";
    return "unclear";
  }

  // Settle the hand's pose: a new pose must hold for poseHold, and unclear frames are ignored
  // until they've lasted unclearGrace.
  function settlePose(tr, raw, t) {
    if (raw !== tr.rawPose) { tr.rawPose = raw; tr.rawSince = t; }
    if (raw === tr.pose) return;
    const need = raw === "unclear" ? TUNING.unclearGrace : TUNING.poseHold[raw];
    if (t - tr.rawSince >= need) { tr.pose = raw; tr.poseSince = t; }
  }

  // Palm or back toward the camera. In the camera's own (unmirrored) image, a right hand with
  // its palm toward the camera has its index knuckle on the inner side of the pinky knuckle,
  // which makes this cross product negative; the back of the hand flips it, and a left hand
  // is the mirror image. Checked on real handPose output from photos of palms.
  // Which hand it is comes from the body model when a body wrist is close by (more reliable),
  // otherwise from handPose's own guess, which labels your right hand "Left" in an unmirrored image.
  // Returns 1 for the palm, -1 for the back, 0 when the hand is edge-on.
  function facing(hand, pts) {
    const kp = (n) => hand.keypoints.find((k) => k.name === n);
    const w = kp("wrist");
    const i = kp("index_finger_mcp");
    const k = kp("pinky_finger_mcp");
    const ax = i.x - w.x, ay = i.y - w.y, bx = k.x - w.x, by = k.y - w.y;
    const flat = (ax * by - ay * bx) / Math.max(1e-6, Math.hypot(ax, ay) * Math.hypot(bx, by));
    if (Math.abs(flat) < TUNING.backFlatness) return 0;
    let isRight = hand.handedness ? hand.handedness === "Left" : null;
    if (body && now() - bodyAt < 0.6) {
      const wr = mirror(w);
      const L = bodyPoint("left_wrist");
      const R = bodyPoint("right_wrist");
      const dL = L ? dist(L, wr) : Infinity;
      const dR = R ? dist(R, wr) : Infinity;
      if (Math.min(dL, dR) < 0.15) isRight = dR < dL;
    }
    if (isRight === null) return 0;
    const palm = isRight ? flat < 0 : flat > 0;
    return palm ? 1 : -1;
  }

  // Runs once per new handPose result.
  function gotHands(results) {
    const t = now();
    // How often handPose answers. On the opening screen the mirror's cut-out model shares the
    // GPU and it can drop to a few readings a second; the "is this hand still here" windows
    // below stretch to match, or a thumbs-up was never fresh enough to count.
    if (lastHandsAt) handGap += (Math.min(1, t - lastHandsAt) - handGap) * 0.2;
    lastHandsAt = t;
    state.handRate = handGap > 0 ? 1 / handGap : 0;
    // handPose sometimes finds the same hand twice; keep the surer one.
    const seen = [];
    for (const info of (results || []).filter((h) => h.keypoints && h.keypoints.length >= 21).map(readHand).sort((a, b) => b.score - a.score)) {
      const size = Math.max(info.size, 0.01);
      const dup = seen.some((o) => dist(o.palm, info.palm) < size * TUNING.dupGap && dist(o.pts[0], info.pts[0]) < size * TUNING.dupGap);
      if (!dup) seen.push(info);
    }
    // The show: only hands near the camera count. A hand's size in the picture (wrist to
    // middle knuckle, in screen heights) says how far away it is, so hands smaller than
    // handMinSize (too far back) are ignored, and so are hands much smaller than the nearest
    // one in view (someone standing behind the player). handMinSize can be tuned live with
    // [ and ] (see script.js); the D overlay shows each hand's size.
    if (lockHands) {
      const biggest = seen.reduce((m, h) => Math.max(m, h.size), 0);
      const far = seen.filter((h) => h.size < TUNING.handMinSize || h.size < biggest * TUNING.handBehind);
      state.farHands = far.length;
      // Thumbs up too far back to count (hands held close to the body): the opening asks them
      // to reach toward the screen.
      state.farThumbs = far.filter((h) => h.thumbUp).length;
      const near = seen.filter((h) => h.size >= TUNING.handMinSize && h.size >= biggest * TUNING.handBehind);
      seen.length = 0;
      seen.push(...near);
    }
    const next = [];
    for (const info of seen) {
      // Match to the closest tracked hand from the last result.
      let best = null;
      // A fast hand can jump far between samples; with one hand in view, allow more.
      let bestD = seen.length === 1 ? 0.45 : 0.25;
      for (const tr of tracked) {
        if (next.includes(tr)) continue;
        const d = dist(tr.info.palm, info.palm);
        if (d < bestD) { bestD = d; best = tr; }
      }
      // A fast-moving fist can jump too far to match; if the dragging hand went missing, a hand
      // near where it was is the same hand, so the drag carries on instead of starting over.
      if (!best && dragHand && !next.includes(dragHand) && dist(dragHand.info.palm, info.palm) < TUNING.regrab) best = dragHand;
      const tr = best || { pose: "unclear", rawPose: "unclear", rawSince: t, poseSince: t, touching: false, pinch: false, fist: false, openRun: 0, smooth: null, alpha: 0, lastPalm: null };

      // Read the pose. Thumb-to-index touch has hysteresis so a pinch doesn't flicker.
      if (!tr.touching && info.touch < TUNING.touchOn) tr.touching = true;
      else if (tr.touching && info.touch > TUNING.touchOff) tr.touching = false;
      const raw = rawPose(info, tr.touching, active === "drag" && tr === dragHand);
      const before = tr.pose;
      settlePose(tr, raw, t);
      // Pointing, then closing the hand into a fist: closes a plant's card. (Pointing a moment
      // ago counts too, so a quick unclear frame between the two doesn't hide it.)
      if (before === "point" || tr.pose === "point") tr.pointedAt = t;
      if (tr.pose === "fist" && before !== "fist" && t - (tr.pointedAt ?? -10) < 0.8) onEvent("pointToFist", {});
      // Any hand closing into a fist (closes the gestures card).
      if (tr.pose === "fist" && before !== "fist") onEvent("fistOn", {});

      // Pinch: fires once as the pose settles into a pinch.
      tr.pinch = tr.pose === "pinch";
      if (!tr.pinch) tr.pinchFired = false;
      if (tr.pinch && before !== "pinch" && !tr.pinchFired && free(t)) {
        tr.pinchFired = true;
        quietUntil = t + TUNING.afterQuick;
        const sp = screenHand(info);
        emit("pinch", { x: clamp01((sp[4].x + sp[8].x) / 2), y: clamp01((sp[4].y + sp[8].y) / 2) });
      }
      // One open hand held still for a moment (closes a plant's card). Moving it (a chop on
      // its way) starts the count again.
      if (tr.pose === "open" && raw !== "unclear") {
        if (!tr.palmAt || dist(tr.palmAt, info.palm) > info.size * TUNING.palmStill) { tr.palmAt = info.palm; tr.palmSince = t; }
        if (!tr.palmFired && t - tr.palmSince > TUNING.palmHold && active === null && tTime === 0 && prayTime === 0 && oTime === 0 && tracked.filter((o) => !o.lost && t - o.t < 0.25).length <= 1) {
          tr.palmFired = true;
          onEvent("palm", {});
        }
      } else if (tr.pose !== "open") {
        tr.palmAt = null;
        tr.palmFired = false;
      }
      // Fanning: an open hand waved side to side, quickly, a few times -> a gust of wind.
      if (["open", "flat", "unclear"].includes(tr.pose)) {
        const fh = (tr.fanHist ||= []);
        fh.push({ t, u: info.palm.u * aspect, size: info.size });
        while (fh.length && t - fh[0].t > TUNING.fanWindow) fh.shift();
        // Count direction changes that each travelled far enough.
        let turns = 0, dir = 0, from = fh[0]?.u;
        for (let i = 1; i < fh.length; i++) {
          const du = fh[i].u - fh[i - 1].u;
          if (!du) continue;
          const d = Math.sign(du);
          if (dir === 0) dir = d;
          else if (d !== dir) {
            if (Math.abs(fh[i - 1].u - from) > fh[i].size * TUNING.fanReach) { turns++; from = fh[i - 1].u; }
            dir = d;
          }
        }
        if (turns >= TUNING.fanTurns && t - (lastFan || 0) > TUNING.fanCooldown && active === null) {
          lastFan = t;
          fh.length = 0;
          const sp = screenHand(info);
          emit("fan", { x: clamp01(sp[9].x), y: clamp01(sp[9].y) });
        }
      } else if (tr.fanHist) tr.fanHist.length = 0;
      // OK sign: sows while it's held.
      tr.ok = tr.pose === "ok";
      // Fist.
      tr.fist = tr.pose === "fist";
      // Pointing (select a plant) and the peace sign (choose a seed), each held for a moment.
      for (const [pose, key] of [["point", "point"], ["peace", "peace"]]) {
        const since = `${key}Since`, notSince = `not${key}Since`;
        if (tr.pose === pose) {
          tr[notSince] = null;
          tr[since] ??= t;
          if (!tr[key] && t - tr[since] > TUNING.pointHold) tr[key] = true;
        } else {
          tr[since] = null;
          tr[notSince] ??= t;
          if (tr[key] && t - tr[notSince] > TUNING.pointRelease) tr[key] = false;
        }
      }
      // Fist drag. The view follows the hand only while this very reading is a fist: the
      // moment the fingers start to open (or the hand blurs), it stops following, so letting
      // go never drags the view back with the hand. A couple of readings with the fingers
      // open end the drag and the view glides on with the fling (script.js).
      if (active === "drag" && tr === dragHand) {
        // Any clear pose that isn't a fist (pointing, peace, OK, pinch, open), or any finger
        // reaching back out past its knuckle (the index included), ends the drag.
        const fingerOut = info.fold3 > TUNING.foldOpen || info.fold2 > TUNING.foldOpen + 0.05 || info.idxFold3 > TUNING.foldOpen || info.idxFold2 > TUNING.foldOpen + 0.1;
        tr.openRun = raw === "fist" ? 0 : (raw !== "unclear" || fingerOut) ? tr.openRun + 1 : tr.openRun;
        if (tr.openRun >= TUNING.dragReleaseFrames) {
          endDrag(t);
        } else if (raw === "fist" && tr.lastPalm && t - (tr.dragReadAt ?? t) > keep(0.15)) {
          // Back after a gap: the view coasted meanwhile (script.js), so start measuring again
          // from here instead of jumping by everything the hand did while it was unseen.
          tr.lastPalm = info.palm;
          tr.dragReadAt = t;
        } else if (raw === "fist" && tr.lastPalm) {
          tr.dragReadAt = t;
          const a = TUNING.dragSmoothing;
          const sm = { u: tr.lastPalm.u + (info.palm.u - tr.lastPalm.u) * a, v: tr.lastPalm.v + (info.palm.v - tr.lastPalm.v) * a };
          const p0 = toScreen(tr.lastPalm);
          const p1 = toScreen(sm);
          const moved = Math.hypot(p1.x - p0.x, p1.y - p0.y) > TUNING.dragDeadZone;
          // Still fists report too (no movement), so the fling speed drops to zero when the hand stops.
          onEvent("drag", moved ? { dx: p1.x - p0.x, dy: p1.y - p0.y } : { dx: 0, dy: 0 });
          if (moved) tr.lastPalm = sm;
        } else if (raw === "fist") {
          tr.lastPalm = info.palm;
          tr.dragReadAt = t;
        }
      } else {
        tr.lastPalm = null;
        tr.openRun = 0;
      }

      // Chop from hand tracking: the hand drops fast and mostly straight down.
      tr.hist = (tr.hist || []).filter((h) => t - h.t <= TUNING.handChopWindow);
      tr.hist.push({ t, u: info.pts[0].u, v: info.pts[0].v });
      if (!tr.fist && tr.hist.length >= 2) {
        let high = tr.hist[0];
        for (const h of tr.hist) if (h.v < high.v) high = h;
        const last = tr.hist[tr.hist.length - 1];
        const dv = last.v - high.v;
        const du = Math.abs(last.u - high.u) * aspect;
        if (high.t < last.t && dv > Math.max(TUNING.handChopMin, TUNING.handChopDrop * info.size) && du < dv * 0.9) {
          tryChop(t, clamp01(toScreen(last).x));
        }
      }

      tr.info = info;
      tr.t = t;
      tr.lost = false;
      next.push(tr);
    }
    // Keep unmatched hands for a moment so they fade instead of blinking out.
    for (const tr of tracked) if (!next.includes(tr) && t - tr.t < keep(TUNING.handTimeout)) { tr.lost = true; next.push(tr); }
    tracked = next;
  }

  function endDrag(t) {
    endActive(t, 0);
    quietUntil = Math.max(quietUntil, t + TUNING.afterDrag);
    dragEndedAt = t;
    onEvent("dragEnd", {});
  }

  // ---------- every animation frame ----------

  function update(dt) {
    const t = now();
    const bodyFresh = body && t - bodyAt < 0.6;
    state.bodySeen = !!bodyFresh;
    if (!bodyFresh) state.bodyPts = null;

    // The time-out T shows the gestures. It's checked first, so it isn't read as anything else.
    // In the show (no seed gestures), a peace sign held up does it too: much easier to get.
    const peaceUp = !seedGestures && active !== "drag" && tracked.some((tr) => t - tr.t < keep(0.25) && !tr.lost && tr.peace);
    const timeout = checkT() || peaceUp;
    if (timeout) {
      tTime += dt;
      if (tTime > (peaceUp ? TUNING.peaceHold : TUNING.tHold) && !tFired) {
        tFired = true;
        if (active === "drag") endDrag(t);
        else if (active && active !== "sun" && active !== "rain") endActive(t, 0);
        emit("guide");
      }
    } else if (tTime > 0) {
      // A lost frame or two (hands overlapping) only eats into the hold slowly.
      tTime = Math.max(0, tTime - dt * 0.7);
      if (tTime === 0) tFired = false;
    }
    const tForming = tTime > 0;
    // For the on-screen meter (the show): how far along a peace-sign hold is.
    state.guideProgress = peaceUp && !tFired ? Math.min(1, tTime / TUNING.peaceHold) : 0;
    state.debug.guide = { peace: tracked.filter((tr) => !tr.lost && tr.peace).length, raw: tracked.filter((tr) => !tr.lost && tr.rawPose === "peace").length };

    // Two thumbs up, from one person (two hands of about the same size, near each other):
    // starts a shift, or, during one, ends it.
    const ups = tracked.filter((tr) => t - tr.t < keep(0.25) && tr.info?.thumbUp);
    let pair = null;
    for (let i = 0; i < ups.length && !pair; i++) for (let j = i + 1; j < ups.length && !pair; j++) {
      const a = ups[i].info, b = ups[j].info;
      const k = Math.max(a.size, b.size) / Math.max(1e-6, Math.min(a.size, b.size));
      if (k < 1.6 && dist(a.palm, b.palm) < 9 * Math.max(a.size, b.size)) pair = [ups[i], ups[j]];
    }
    const thumbs = pair ? 2 : ups.length;
    // Starting: two thumbs, or one held a little longer (with the hands held low the model
    // often finds only one). Only hands near the camera are read at all (handMinSize), so
    // someone walking past further back can't start a visit.
    // Ending: both thumbs, held a good while, so a hand that only looks like a thumbs-up for a
    // moment (a fist, a loose grip mid-gesture) can't end someone's visit.
    const ending = !!lock;
    const one = !pair && ups.length > 0 && !ending;
    const need = ending ? TUNING.thumbsEndHold : pair ? TUNING.thumbsHold : TUNING.thumbHoldOne;
    if (pair || one) {
      thumbsTime += dt;
      if (thumbsTime > need && !thumbsFired) {
        thumbsFired = true;
        if (active === "drag") endDrag(t);
        else if (active && active !== "sun" && active !== "rain") endActive(t, 0);
        if (lock) { flash = { text: "two thumbs up", until: t + 0.9 }; deliver("thumbsUp", {}); }
        else {
          lock = { since: t };
          state.locked = true;
          flash = { text: "two thumbs up", until: t + 0.9 };
          deliver("shiftStart", {});
        }
      }
    } else {
      // A dropped frame or two only eats into the hold slowly.
      thumbsTime = Math.max(0, thumbsTime - dt * 0.5);
      if (thumbsTime === 0) thumbsFired = false;
    }
    state.debug.thumbs = thumbs;
    // For the on-screen meter: how far along the thumbs-up hold is (0 when nobody's doing it).
    state.thumbsProgress = thumbsFired ? 0 : Math.min(1, thumbsTime / need);
    state.thumbsStarting = !lock;

    // Ending a visit: rock on 🤘 (index and pinky out, middle and ring folded) with either
    // hand, at any height, held for exitHold. It replaced one open hand held up high, which
    // was hard to get and easy to trigger by accident.
    if (lock) {
      const live = tracked.filter((tr) => t - tr.t < keep(0.3));
      const rock = live.filter((tr) => tr.pose === "rock");
      state.debug.exit = { rock: rock.length, raw: live.filter((tr) => tr.rawPose === "rock").length };
      if (window.showConfig?.leaveGesture !== false && rock.length >= 1 && active !== "drag") {
        exitTime += dt;
        if (exitTime > TUNING.exitHold && !exitFired) {
          exitFired = true;
          flash = { text: "rock on: goodbye", until: t + 0.9 };
          deliver("thumbsUp", { by: "hand" });
        }
      } else {
        // A dropped frame or two (a raised hand blurs) only eats into the hold slowly.
        exitTime = Math.max(0, exitTime - dt * 0.6);
        if (exitTime === 0) exitFired = false;
      }
    } else { exitTime = 0; exitFired = false; }
    state.exitProgress = exitFired ? 0 : Math.min(1, exitTime / TUNING.exitHold);

    // Sun: stretch your arms or open hands out wide, or hold an O over your head.
    // The O wins over everything: forming it stops rain or a drag.
    const bodySun = bodyFresh && checkO();
    const handSun = !tForming && checkHandRays();
    if (!tForming && (bodySun || handSun)) {
      if (active === "rain" || active === "sow" || active === "point") endActive(t, 0);
      if (active === "drag") endDrag(t);
      if (active === "seeds") { endActive(t, 0); onEvent("seedsDone", { cancel: true }); }
      oTime += dt;
      oMissing = 0;
      if (!state.sun && oTime > TUNING.oHold && active === null && t >= quietUntil) {
        state.sun = true;
        active = "sun";
        emit("sun", { on: true });
      }
    } else {
      oMissing += dt;
      if (!state.sun && oMissing > TUNING.oGrace) oTime = 0;
      if (state.sun) {
        if (oMissing > TUNING.oRelease) {
          state.sun = false;
          sunEndedAt = t;
          endActive(t, TUNING.afterHeld);
          onEvent("sun", { on: false });
        }
      }
    }
    state.oProgress = state.sun ? 1 : Math.min(1, oTime / TUNING.oHold);

    // Rain: praying hands, held. Forming them stops a drag or sowing, like the O does.
    const bodyPray = bodyFresh && !state.sun && oTime === 0 && !tForming && checkPray();
    const handPray = !state.sun && oTime === 0 && !tForming && checkHandPray();
    if (bodyPray || handPray) {
      prayMissing = 0;
      prayTime += dt;
      if (active !== "rain" && prayTime > TUNING.prayHold) {
        if (active === "drag") endDrag(t);
        if (active === "sow" || active === "point") endActive(t, 0);
        if (active === "seeds") { endActive(t, 0); onEvent("seedsDone", { cancel: true }); }
        if (active === null) active = "rain";
      }
    } else {
      if (!bodyFresh) state.debug.pray = false;
      prayMissing += dt;
      if (prayMissing > TUNING.prayRelease) {
        prayTime = 0;
        if (active === "rain") endActive(t, TUNING.afterHeld);
      }
    }

    // Hands: smooth the points toward the latest sample and fade lost hands.
    tracked = tracked.filter((tr) => t - tr.t < keep(TUNING.handTimeout));
    const k = Math.min(1, dt * 16);
    state.hands = tracked.map((tr) => {
      const target = screenHand(tr.info);
      if (!tr.smooth) tr.smooth = target.map((p) => ({ ...p }));
      tr.smooth.forEach((p, i) => { p.x += (target[i].x - p.x) * k; p.y += (target[i].y - p.y) * k; });
      const fresh = t - tr.t < 0.2;
      tr.alpha += ((fresh ? 1 : 0) - tr.alpha) * Math.min(1, dt * 8);
      return { pts: tr.smooth, pinch: tr.pinch, fist: tr.fist, open: tr.info.straight >= 3, back: false, facing: tr.info.facing, alpha: tr.alpha };
    });
    state.handsSeen = tracked.filter((tr) => t - tr.t < keep(0.2)).length;

    // Sowing and fist drag: start only when free, and end when the hand lets go.
    const fresh = (tr) => t - tr.t < 0.25;
    // The drag survives the fist vanishing for a moment (a fast hand blurs); it ends when the
    // fingers open (in gotHands), or after dragLost without any sight of it.
    if (active === "drag" && (!dragHand || t - dragHand.t > keep(TUNING.dragLost))) endDrag(t);
    if (active === "sow" && !(sowHand && tracked.includes(sowHand) && fresh(sowHand) && sowHand.ok)) endActive(t, TUNING.afterHeld);
    if (active === "point" && !(pointHand && tracked.includes(pointHand) && pointHand.point)) endActive(t, 0.15);
    if (active === "seeds" && !(seedHand && tracked.includes(seedHand) && seedHand.peace)) {
      endActive(t, TUNING.afterHeld);
      onEvent("seedsDone", {});
    }
    if (free(t)) {
      const fistHand = tracked.find((tr) => fresh(tr) && tr.fist);
      if (fistHand) {
        active = "drag";
        dragHand = fistHand;
        dragHand.lastPalm = null;
        dragHand.openRun = 0;
      }
    }
    if (free(t)) {
      // seedGestures off (the show): the OK sign and the peace sign do nothing; helpers sow.
      const okHand = seedGestures && tracked.find((tr) => fresh(tr) && tr.ok);
      const peace = seedGestures && tracked.find((tr) => fresh(tr) && tr.peace);
      const pointer = tracked.find((tr) => fresh(tr) && tr.point);
      if (okHand) {
        active = "sow";
        sowHand = okHand;
        lastSow = 0;
      } else if (peace) {
        active = "seeds";
        seedHand = peace;
        onEvent("seedsOpen", {});
      } else if (pointer) {
        active = "point";
        pointHand = pointer;
      }
    }
    // Sowing: seeds fall from between your fingers, a few a second.
    if (active === "sow" && t - lastSow >= TUNING.sowEvery) {
      lastSow = t;
      const sp = screenHand(sowHand.info);
      onEvent("sow", { x: clamp01((sp[4].x + sp[8].x) / 2), y: clamp01((sp[4].y + sp[8].y) / 2) });
    }
    // What each ghost hand shows is only the gesture that's actually running.
    for (let i = 0; i < state.hands.length; i++) {
      const tr = tracked[i];
      const h = state.hands[i];
      h.fist = active === "drag" && tr === dragHand;
      h.back = active === "rain";
      h.pinch = !!tr.pinchFired && active !== "sow";
      h.sow = active === "sow" && tr === sowHand;
      h.point = (active === "seeds" && tr === seedHand) || (active === "point" && tr === pointHand);
    }
    // While choosing a seed, where the two raised fingertips are (screen 0..1).
    if (active === "seeds" && seedHand) {
      const tips = state.hands[tracked.indexOf(seedHand)]?.pts;
      state.seedPick = tips ? { x: (tips[8].x + tips[12].x) / 2, y: (tips[8].y + tips[12].y) / 2 } : state.seedPick;
    } else {
      state.seedPick = null;
    }
    // Counting fingers (1 to 4 held up, thumb not counted), for flipping pages of the
    // gestures card. Fires once each time a new count has been held for a moment.
    // Any order works: the count that wins most of the last moment's frames is the one shown,
    // so a flicker while fingers move doesn't restart the wait. With two hands up, the hand
    // showing more fingers counts.
    const counters = tracked.filter((tr) => t - tr.t < 0.25 && tr.info);
    const n = counters.reduce((m, tr) => Math.max(m, tr.info.up.filter(Boolean).length), 0);
    countLog.push({ t, n });
    while (countLog.length && t - countLog[0].t > TUNING.countHold) countLog.shift();
    const spanOk = countLog.length > 3 && t - countLog[0].t > TUNING.countHold * 0.85;
    if (spanOk) {
      const votes = [0, 0, 0, 0, 0];
      for (const c of countLog) votes[c.n]++;
      const lead = votes.indexOf(Math.max(...votes));
      if (votes[lead] >= countLog.length * TUNING.countAgree) {
        if (lead >= 1 && lead !== countFired) onEvent("count", { n: lead });
        countFired = lead;
      }
    }
    state.debug.count = n;
    // While pointing, the fingertip of the hand as it's drawn on screen (the drawn hand is
    // shrunk around the palm), so the pick lands exactly where you see your finger.
    if (active === "point" && pointHand) {
      const drawn = state.hands[tracked.indexOf(pointHand)];
      const tip = drawn ? drawn.pts[8] : toScreen(pointHand.info.pts[8]);
      state.pointAt = { x: tip.x, y: tip.y };
    } else {
      state.pointAt = null;
    }
    // Praying hands and sun rays are drawn as pictures instead of the ghost hands.
    if (prayAt && (prayTime > 0 || active === "rain")) state.art = { kind: "pray", at: prayAt, on: active === "rain" };
    else if (raysAt && ((state.sun && t - raysSeenAt < 0.6) || (!state.sun && oTime > 0 && t - raysSeenAt < 0.15))) state.art = { kind: "rays", at: raysAt, on: state.sun };
    else state.art = null;
    state.active = active;
    state.debug.oTime = oTime;
    state.debug.quiet = Math.max(0, quietUntil - t);
    state.backShown = active === "rain";
    state.rain += ((active === "rain" ? 1 : 0) - state.rain) * Math.min(1, dt * 2.5);

    // The cursor: the dragging hand while dragging, otherwise the first hand. It sits halfway
    // between the palm and the thumb-and-index point, so it doesn't jump when the hand
    // closes or opens (a jump used to land it on a plant the moment a drag ended).
    const first = (active === "drag" && dragHand && t - dragHand.t < 0.3 && dragHand) || tracked.find((tr) => t - tr.t < 0.3);
    if (state.pointAt) {
      state.cursor.x = state.pointAt.x;
      state.cursor.y = state.pointAt.y;
      state.cursor.visible = true;
      state.cursor.pinch = false;
      state.cursor.fist = false;
      state.cursor.pose = "point";
    } else if (first) {
      const sp = screenHand(first.info);
      const palmX = (sp[0].x + sp[5].x + sp[9].x + sp[17].x) / 4;
      const palmY = (sp[0].y + sp[5].y + sp[9].y + sp[17].y) / 4;
      const p = { x: (palmX + (sp[4].x + sp[8].x) / 2) / 2, y: (palmY + (sp[4].y + sp[8].y) / 2) / 2 };
      const kc = Math.min(1, dt * 14);
      state.cursor.x += (clamp01(p.x) - state.cursor.x) * kc;
      state.cursor.y += (clamp01(p.y) - state.cursor.y) * kc;
      state.cursor.visible = true;
      state.cursor.pinch = !!first.pinchFired;
      state.cursor.fist = first.fist || (active === "drag" && first === dragHand);
      state.cursor.pose = first.pose;
    } else {
      state.cursor.visible = false;
      state.cursor.pose = null;
    }
    state.dragEndedAt = dragEndedAt;
    // For the D overlay: what each hand reads as.
    state.debug.hands = tracked.filter((tr) => t - tr.t < 0.3).map((tr) => ({
      pose: tr.pose, raw: tr.rawPose, bend: tr.info.bend, touch: tr.info.touch, tipPalm: tr.info.tipPalm, fold3: tr.info.fold3, fold2: tr.info.fold2, idxFold3: tr.info.idxFold3, idxFold2: tr.info.idxFold2, out: tr.info.out, size: tr.info.size, thumbUp: tr.info.thumbUp, folded: tr.info.folded, thumbLen: tr.info.thumbLen, thumbGap: tr.info.thumbGap, has3D: tr.info.has3D,
    }));

    if (state.sun) state.label = "O: the sun is out";
    else if (active === "rain") state.label = "Praying hands: rain";
    else if (active === "sow") state.label = "OK sign: sowing seeds";
    else if (active === "seeds") state.label = "Peace sign: choose a seed";
    else if (active === "point") state.label = "Pointing: rest on a plant";
    else if (active === "drag") state.label = "Fist: dragging";
    else if (t < flash.until) state.label = flash.text[0].toUpperCase() + flash.text.slice(1);
    else if (oTime > 0 || prayTime > 0 || tTime > 0) state.label = "Hold it…";
    else if (bodyFresh || state.handsSeen) state.label = `Watching${state.handsSeen ? ` · ${state.handsSeen} hand${state.handsSeen > 1 ? "s" : ""}` : ""}`;
    else state.label = "Step into view";
  }

  async function start() {
    onStatus("Asking for the camera…");
    // A sharper picture gives more pixels per hand when the player stands back, so fingers read better.
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
    video.srcObject = stream;
    await video.play();
    vw = video.videoWidth || 640;
    vh = video.videoHeight || 480;
    aspect = vw / vh;
    // handPose reads the element's width and height attributes, not the stream's size.
    // Left unset they're 0 and it never finds a hand. (CSS still keeps the element tiny.)
    video.width = vw;
    video.height = vh;
    onStatus("Loading ml5…");
    await loadScript(ML5_SRC);
    // Without p5, ml5 returns a promise for each model.
    onStatus("Loading the body model…");
    // Thunder is the more accurate MoveNet. Add ?fast to the address on a slow computer.
    // Smoothing is off: it lags fast moves and flattens chops; the hold timers absorb jitter.
    const fast = new URLSearchParams(location.search).has("fast");
    const bodyPose = await ml5.bodyPose("MoveNet", { modelType: fast ? "SINGLEPOSE_LIGHTNING" : "SINGLEPOSE_THUNDER", enableSmoothing: false });
    if (bodyPose.ready) await bodyPose.ready;
    onStatus("Loading the hand model…");
    // Up to four hands, so in a crowd the gardener's two aren't crowded out by bystanders'.
    // Up to four hands, so the player's two aren't crowded out by people behind (who are then
    // dropped by distance).
    const handPose = await ml5.handPose({ maxHands: lockHands ? 4 : 2, modelType: "full", flipped: false });
    if (handPose.ready) await handPose.ready;
    bodyPose.detectStart(video, gotBody);
    handPose.detectStart(video, gotHands);
    state.ready = true;
    onStatus("");
  }

  // The shift ended; the next two thumbs up starts one.
  function unlock() { lock = null; lockFree = false; state.locked = false; }
  // Operator testing: every hand counts until the next unlock().
  function freeAll() { lockFree = true; }
  // Live tuning of how far away a hand can be: returns the new limit.
  function nearer(step) { TUNING.handMinSize = Math.max(0.01, Math.min(0.3, TUNING.handMinSize + step)); return TUNING.handMinSize; }
  return { state, start, update, unlock, free: freeAll, locked: () => !!lock, size: () => ({ vw, vh }), nearer, handMinSize: () => TUNING.handMinSize,
    // Height: set the reference shoulder line (the current person's, by default), and read it.
    setHeightRef(v = state.shoulderV) { if (v != null) TUNING.heightRef = v; return TUNING.heightRef; },
    height: () => ({ ref: TUNING.heightRef, shoulders: state.shoulderV, shift: heightShift() }) };
}

// Bones of the hand, by keypoint index (wrist 0, thumb 1–4, index 5–8, middle 9–12, ring 13–16, pinky 17–20).
export const HAND_BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12],
  [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
];
export const PALM = [0, 1, 5, 9, 13, 17];
