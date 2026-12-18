// Body and hand gestures from the webcam with ml5 (bodyPose for arms, handPose for fingers).
//
// Gestures:
//   O       both arms up over your head, hands together, elbows out   -> sun (held)
//   or      both hands on top of your head, elbows out to the sides   -> sun (held)
//   rain    show the back of an open hand to the camera              -> rain (held)
//   sow     an OK sign: thumb and index touching, the other three fingers up -> seeds fall (held)
//   chop    one flat hand swings down fast                            -> cut the selected plant
//   fist    close a hand and move it                                  -> drag the view
//   pinch   thumb and index touching, the other three folded down     -> select / pick a plant, close
//   point   index finger up, the others curled, moved left and right  -> choose a seed (held)
//
// Each hand is read as one pose at a time (open, fist, pinch, ok, point or unclear) from the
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
  touchOn: 0.38,        // thumb tip to index tip, in palm sizes (wrist to middle knuckle), 3D
  touchOff: 0.55,
  // How long a pose must hold before it counts, and how long "unclear" frames are ignored.
  poseHold: { open: 0.1, fist: 0.1, pinch: 0.12, ok: 0.18, point: 0.2 },
  unclearGrace: 0.35,
  sowEvery: 0.2,        // seconds between seeds while sowing
  pointHold: 0.1,       // extra seconds pointing before the seed picker opens
  pointRelease: 0.35,   // seconds without pointing before it closes (and the seed is chosen)
  dragLost: 0.4,        // seconds the dragging fist can vanish (blur, lost tracking) before the drag ends
  regrab: 0.3,          // a new fist this close (screen share) to where the old one was carries on the drag
  // Back of the hand: how flat-on the hand must be (0 is edge-on, 1 is fully flat) and
  // how long it has to be shown before the rain starts or stops.
  backFlatness: 0.25,
  backHold: 0.3,
  backRelease: 0.35,
  handTimeout: 0.45,    // seconds a hand stays after it was last seen
  dragSmoothing: 0.55,  // 0..1, how much of each new fist position is used (lower is smoother)
  dragDeadZone: 0.0015, // fist movements smaller than this (share of the screen) are ignored
  // Gestures never overlap: after one ends (or a quick one fires), nothing new starts for this long.
  afterHeld: 0.45,      // after sun, rain, sowing or a fist drag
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

export function createGestures({ video, onEvent, onStatus, view }) {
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
    bodyPts: null,    // { name: { u, v } } mirrored camera points, while a body is in view
    debug: { o: { seen: [], o: false, head: false }, lastChop: null, lastPinch: null },
  };

  let vw = 640;
  let vh = 480;
  let body = null;
  let bodyAt = 0;
  const wristHist = { left: [], right: [] };
  let oTime = 0;
  let oMissing = 0;
  let sunEndedAt = -10;
  let lastSwing = -10;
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
  const free = (t) => active === null && t >= quietUntil && oTime === 0;
  function endActive(t, quiet) {
    active = null;
    dragHand = null;
    sowHand = null;
    seedHand = null;
    quietUntil = Math.max(quietUntil, t + quiet);
  }
  let flash = { text: "", until: 0 };
  // Tracked hands, matched between frames by where they are.
  let tracked = [];

  const now = () => performance.now() / 1000;
  const mirror = (kp) => ({ u: 1 - kp.x / vw, v: kp.y / vh });

  // Camera to screen with one scale for both axes (no stretching): the middle of the
  // camera frame fills the screen, so you don't have to reach the edges.
  function toScreen(p) {
    const { w, h } = view();
    const s = Math.max(w / (0.72 * vw), h / (0.8 * vh));
    return {
      x: (w / 2 + (p.u * vw - vw / 2) * s) / w,
      y: (h / 2 + (p.v * vh - vh / 2) * s) / h,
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

  function gotBody(results) {
    body = results && results[0] ? results[0] : null;
    bodyAt = now();
    state.bodyPts = null;
    if (!body) return;
    state.bodyPts = {};
    for (const k of body.keypoints) if ((k.confidence ?? 0) >= TUNING.minConfidence) state.bodyPts[k.name] = mirror(k);
    const t = bodyAt;
    for (const side of ["left", "right"]) {
      const w = bodyPoint(`${side}_wrist`);
      const h = wristHist[side];
      if (w) h.push({ t, u: w.u, v: w.v });
      while (h.length && t - h[0].t > 0.6) h.shift();
    }
    checkSwings(t);
  }

  // A fast one-armed swing down (chop). A chop can come from body tracking or hand tracking. It fires when nothing else is
  // running, and it also cuts off rain that has started, since raising a flat hand to chop
  // often shows its back for a moment first.
  function chopAllowed(t) {
    if (t - lastSwing < TUNING.swingCooldown || state.sun || oTime > 0 || t - sunEndedAt < 0.8) return false;
    if (active !== null && active !== "rain") return false;
    if (active === null && t < quietUntil) return false;
    return !tracked.some((tr) => t - tr.t < 0.3 && tr.pinchFired);
  }

  function tryChop(t, x) {
    if (!chopAllowed(t)) return false;
    if (active === "rain") endActive(t, 0);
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
    dbg.head = false;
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
      // Hands on the head: both wrists by the head (above the shoulders, inside the elbows),
      // elbows out to the sides and at least near shoulder height.
      const cu = nose ? nose.u : (ls.u + rs.u) / 2;
      const nearHead = (w) => w.v < shoulderV - sw * 0.15 && Math.abs(w.u - cu) * aspect < sw * 0.9;
      const elbowsWide = Math.abs(le.u - re.u) * aspect > sw * 1.3;
      const elbowsHigh = le.v < shoulderV + sw * 0.25 && re.v < shoulderV + sw * 0.25;
      dbg.head = nearHead(lw) && nearHead(rw) && elbowsWide && elbowsHigh;
    } else {
      // No wrists: elbows clearly above the shoulders and out wide (arms raised in an O).
      dbg.o = le.v < shoulderV - sw * 0.35 && re.v < shoulderV - sw * 0.35 && elbowsOut;
    }
    return dbg.o || dbg.head;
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
    const touch = d3(4, 8) / palm3;
    const c3 = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + k3[i].x / 5, y: a.y + k3[i].y / 5, z: a.z + k3[i].z / 5 }), { x: 0, y: 0, z: 0 });
    const tipPalm = len(sub(k3[8], c3)) / palm3;
    return { pts, size, bend, fingers, straight, curled, touch, tipPalm, palm, pinchAt, facing: facing(hand, pts), has3D: !!hand.keypoints3D };
  }

  // One raw pose from one frame. `touching` has hysteresis, so it's passed in.
  // Fist vs pinch: in a pinch the index reaches out to meet the thumb; in a fist it's folded
  // into the palm (bent hard, tip near the palm), even when the thumb rests on it.
  // Pinch vs OK: the same thumb-to-index touch, but the other three fingers folded (pinch)
  // or held up (OK). Anything in between is "unclear" and does nothing.
  function rawPose(info, touching) {
    const [index, middle, ring, pinky] = info.fingers;
    const others = [middle, ring, pinky];
    const othersUp = others.filter((s) => s === "straight").length;
    const othersDown = others.filter((s) => s !== "straight").length;
    const othersCurled = others.filter((s) => s === "curled").length;
    const indexTucked = info.bend[0] > TUNING.indexTucked || info.tipPalm < TUNING.tipInPalm;
    if (touching && !indexTucked) {
      if (othersUp >= 2 && middle === "straight") return "ok";
      // A loose fist also has the thumb near the index tip; a pinch keeps the index straighter
      // than the fingers folded under it.
      const othersBend = (info.bend[1] + info.bend[2] + info.bend[3]) / 3;
      if (othersDown === 3 && othersCurled >= 1 && othersBend - info.bend[0] >= TUNING.pinchGap) return "pinch";
      return "unclear";
    }
    if (index !== "straight" && othersCurled >= 2 && middle === "curled" && (indexTucked || index === "curled")) return "fist";
    if (index === "straight" && othersCurled >= 2 && !touching) return "point";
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
    const seen = (results || []).filter((h) => h.keypoints && h.keypoints.length >= 21).map(readHand);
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
      const tr = best || { pose: "unclear", rawPose: "unclear", rawSince: t, poseSince: t, touching: false, pinch: false, fist: false, back: false, backSince: null, notBackSince: null, smooth: null, alpha: 0, lastPalm: null };

      // Read the pose. Thumb-to-index touch has hysteresis so a pinch doesn't flicker.
      if (!tr.touching && info.touch < TUNING.touchOn) tr.touching = true;
      else if (tr.touching && info.touch > TUNING.touchOff) tr.touching = false;
      const raw = rawPose(info, tr.touching);
      const before = tr.pose;
      settlePose(tr, raw, t);

      // Back of an open hand toward the camera, held for a moment, brings rain.
      const showingBack = info.facing === -1 && raw === "open";
      if (showingBack) {
        tr.notBackSince = null;
        tr.backSince ??= t;
        if (!tr.back && t - tr.backSince > TUNING.backHold) tr.back = true;
      } else {
        tr.backSince = null;
        tr.notBackSince ??= t;
        if (tr.back && t - tr.notBackSince > TUNING.backRelease) tr.back = false;
      }

      // Pinch: fires once as the pose settles into a pinch.
      tr.pinch = tr.pose === "pinch";
      if (!tr.pinch) tr.pinchFired = false;
      if (tr.pinch && before !== "pinch" && !tr.pinchFired && free(t)) {
        tr.pinchFired = true;
        quietUntil = t + TUNING.afterQuick;
        const sp = screenHand(info);
        emit("pinch", { x: clamp01((sp[4].x + sp[8].x) / 2), y: clamp01((sp[4].y + sp[8].y) / 2) });
      }
      // OK sign: sows while it's held.
      tr.ok = tr.pose === "ok";
      // Fist.
      const wasFist = tr.fist;
      tr.fist = tr.pose === "fist";
      // Pointing, held for a moment, opens the seed picker.
      if (tr.pose === "point") {
        tr.notPointSince = null;
        tr.pointSince ??= t;
        if (!tr.point && t - tr.pointSince > TUNING.pointHold) tr.point = true;
      } else {
        tr.pointSince = null;
        tr.notPointSince ??= t;
        if (tr.point && t - tr.notPointSince > TUNING.pointRelease) tr.point = false;
      }
      // Fist drag: follow a smoothed palm and ignore tiny jitter.
      if (active === "drag" && tr === dragHand && tr.fist && wasFist && tr.lastPalm) {
        const a = TUNING.dragSmoothing;
        const sm = { u: tr.lastPalm.u + (info.palm.u - tr.lastPalm.u) * a, v: tr.lastPalm.v + (info.palm.v - tr.lastPalm.v) * a };
        const p0 = toScreen(tr.lastPalm);
        const p1 = toScreen(sm);
        if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > TUNING.dragDeadZone) {
          onEvent("drag", { dx: p1.x - p0.x, dy: p1.y - p0.y });
          tr.lastPalm = sm;
        }
      } else {
        tr.lastPalm = tr.fist ? info.palm : null;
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
    for (const tr of tracked) if (!next.includes(tr) && t - tr.t < TUNING.handTimeout) { tr.lost = true; next.push(tr); }
    tracked = next;
  }

  // ---------- every animation frame ----------

  function update(dt) {
    const t = now();
    const bodyFresh = body && t - bodyAt < 0.6;
    state.bodySeen = !!bodyFresh;
    if (!bodyFresh) state.bodyPts = null;

    // Sun: hold an O over your head.
    // The O wins over everything: forming it stops rain or a drag.
    if (bodyFresh && checkO()) {
      if (active === "rain" || active === "drag" || active === "sow") endActive(t, 0);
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

    // Hands: smooth the points toward the latest sample and fade lost hands.
    tracked = tracked.filter((tr) => t - tr.t < TUNING.handTimeout);
    let anyBack = false;
    const k = Math.min(1, dt * 16);
    state.hands = tracked.map((tr) => {
      const target = screenHand(tr.info);
      if (!tr.smooth) tr.smooth = target.map((p) => ({ ...p }));
      tr.smooth.forEach((p, i) => { p.x += (target[i].x - p.x) * k; p.y += (target[i].y - p.y) * k; });
      const fresh = t - tr.t < 0.2;
      tr.alpha += ((fresh ? 1 : 0) - tr.alpha) * Math.min(1, dt * 8);
      if (fresh) {
        anyBack ||= tr.back;
      }
      return { pts: tr.smooth, pinch: tr.pinch, fist: tr.fist, open: tr.info.straight >= 3, back: tr.back, facing: tr.info.facing, alpha: tr.alpha };
    });
    state.handsSeen = tracked.filter((tr) => t - tr.t < 0.2).length;

    // Rain, sowing and fist drag: start only when free, and end when the hand lets go.
    const fresh = (tr) => t - tr.t < 0.25;
    if (active === "rain" && !tracked.some((tr) => fresh(tr) && tr.back)) endActive(t, TUNING.afterHeld);
    // The drag survives the fist vanishing for a moment (a fast hand blurs); it ends when the
    // hand opens, or after dragLost without any sight of it.
    if (active === "drag") {
      const gone = !dragHand || t - dragHand.t > TUNING.dragLost;
      const opened = dragHand && fresh(dragHand) && !dragHand.fist;
      if (gone || opened) { endActive(t, TUNING.afterHeld); dragEndedAt = t; }
    }
    if (active === "sow" && !(sowHand && tracked.includes(sowHand) && fresh(sowHand) && sowHand.ok)) endActive(t, TUNING.afterHeld);
    if (active === "seeds" && !(seedHand && tracked.includes(seedHand) && seedHand.point)) {
      endActive(t, TUNING.afterHeld);
      onEvent("seedsDone", {});
    }
    // A new fist right after a drag carries on dragging (re-grabbing to pull further), so
    // the quiet time after a drag doesn't apply to another drag.
    const dragFree = active === null && oTime === 0 && (t >= quietUntil || t - dragEndedAt < TUNING.afterHeld + 0.05);
    if (dragFree) {
      const fistHand = tracked.find((tr) => fresh(tr) && tr.fist);
      if (fistHand) {
        active = "drag";
        dragHand = fistHand;
        dragHand.lastPalm = null;
      }
    }
    if (free(t)) {
      const okHand = tracked.find((tr) => fresh(tr) && tr.ok);
      const pointer = tracked.find((tr) => fresh(tr) && tr.point);
      if (okHand) {
        active = "sow";
        sowHand = okHand;
        lastSow = 0;
      } else if (pointer) {
        active = "seeds";
        seedHand = pointer;
        onEvent("seedsOpen", {});
      } else if (anyBack) {
        active = "rain";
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
      h.back = active === "rain" && tr.back;
      h.pinch = !!tr.pinchFired && active !== "sow";
      h.sow = active === "sow" && tr === sowHand;
      h.point = active === "seeds" && tr === seedHand;
    }
    // While choosing a seed, where the index fingertip is (screen 0..1).
    if (active === "seeds" && seedHand) {
      const i = tracked.indexOf(seedHand);
      const tip = state.hands[i]?.pts[8];
      state.seedPick = tip ? { x: tip.x, y: tip.y } : state.seedPick;
    } else {
      state.seedPick = null;
    }
    state.active = active;
    state.debug.oTime = oTime;
    state.debug.quiet = Math.max(0, quietUntil - t);
    state.backShown = active === "rain";
    state.rain += ((active === "rain" ? 1 : 0) - state.rain) * Math.min(1, dt * 2.5);

    // The cursor: the dragging hand while dragging, otherwise the first hand. It sits halfway
    // between the palm and the thumb-and-index point, so it doesn't jump when the hand
    // closes or opens (a jump used to land it on a plant the moment a drag ended).
    const first = (active === "drag" && dragHand && t - dragHand.t < 0.3 && dragHand) || tracked.find((tr) => t - tr.t < 0.3);
    if (first) {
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
      pose: tr.pose, raw: tr.rawPose, bend: tr.info.bend, touch: tr.info.touch, tipPalm: tr.info.tipPalm, has3D: tr.info.has3D,
    }));

    if (state.sun) state.label = "O: the sun is out";
    else if (active === "rain") state.label = "Back of the hand: rain";
    else if (active === "sow") state.label = "OK sign: sowing seeds";
    else if (active === "seeds") state.label = "Pointing: choose a seed";
    else if (active === "drag") state.label = "Fist: dragging";
    else if (t < flash.until) state.label = flash.text[0].toUpperCase() + flash.text.slice(1);
    else if (oTime > 0) state.label = "Hold it…";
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
    const handPose = await ml5.handPose({ maxHands: 2, modelType: "full", flipped: false });
    if (handPose.ready) await handPose.ready;
    bodyPose.detectStart(video, gotBody);
    handPose.detectStart(video, gotHands);
    state.ready = true;
    onStatus("");
  }

  return { state, start, update, size: () => ({ vw, vh }) };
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
