// Drawn hands in the garden's own style (flat cream shapes with an ink outline), for the
// gestures card's little animations and for the pictures that stand in for the tracked hands
// while you pray for rain or raise your hands for the sun.
//
// drawHand works in "palm units": the palm is about 1 wide and 1 tall, the wrist at (0, 0)
// and the fingers pointing up (-y). A right hand (as you see your own, palm out, in a mirror)
// has its thumb on the left; side "left" mirrors it.

const INK = "#26301f";
const SKIN = "#fbf1df";
const SUN = "#ffcf4a";
const RAIN = "#6fa8e8";
const SEED = "#c9a36a";

const FINGERS = [
  { x: -0.33, len: 0.86, w: 0.21 },  // index
  { x: -0.11, len: 0.97, w: 0.22 },  // middle
  { x: 0.11, len: 0.9, w: 0.21 },    // ring
  { x: 0.32, len: 0.7, w: 0.19 },    // pinky
];

export const POSES = {
  open: { curl: [0, 0, 0, 0, 0], spread: 0.7 },
  flat: { curl: [0.25, 0, 0, 0, 0], spread: 0 },
  fist: { curl: [1, 1, 1, 1, 1], spread: 0 },
  point: { curl: [0.85, 0, 1, 1, 1], spread: 0 },
  peace: { curl: [0.85, 0, 0, 1, 1], spread: 1 },
  rock: { curl: [0.5, 0, 1, 1, 0], spread: 0.8 },
  ok: { curl: [0, 0, 0, 0, 0], spread: 0.6, ok: true },
};

const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

// Blend two poses (k from 0, a, to 1, b).
export function blend(a, b, k) {
  return { curl: a.curl.map((c, i) => lerp(c, b.curl[i], k)), spread: lerp(a.spread, b.spread, k), ok: k < 0.5 ? a.ok : b.ok };
}

function capsule(ctx, len, w) {
  // From (0, 0) up to (0, -len), w wide, round at both ends.
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(-r, -len + r);
  ctx.arc(0, -len + r, r, Math.PI, 0);
  ctx.lineTo(r, 0);
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function finger(ctx, f, angle, curl) {
  const shown = f.len * (1 - 0.74 * curl);
  ctx.save();
  // Folded fingers sit lower, over the front of the palm.
  ctx.translate(f.x, -0.92 + curl * 0.14);
  ctx.rotate(angle * (1 - curl));
  capsule(ctx, shown, f.w);
  if (curl > 0.5) {
    ctx.beginPath();
    ctx.moveTo(-f.w * 0.3, -shown * 0.45);
    ctx.lineTo(f.w * 0.3, -shown * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

function thumb(ctx, curl) {
  ctx.save();
  ctx.translate(-0.4, lerp(-0.22, -0.42, curl));
  ctx.rotate(lerp(-0.95, 1.3, curl));
  capsule(ctx, lerp(0.62, 0.56, curl), 0.25);
  ctx.restore();
}

// o: { x, y, size (px per palm unit), angle (0 = fingers up), side, pose, fill, ink, alpha, line }
export function drawHand(ctx, o) {
  const pose = o.pose || POSES.open;
  const [tc, ...fc] = pose.curl;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.angle || 0);
  ctx.scale(o.side === "left" ? -o.size : o.size, o.size);
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.lineWidth = (o.line ?? 2.4) / o.size;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = o.ink || INK;
  ctx.fillStyle = o.fill || SKIN;
  const spreadAt = (i) => (i - 1.5) * pose.spread * 0.2;

  // Wrist, straight fingers (behind the palm's top edge), thumb when it's out.
  ctx.beginPath();
  ctx.rect(-0.3, -0.1, 0.6, 0.55);
  ctx.fill();
  ctx.stroke();
  FINGERS.forEach((f, i) => {
    if (pose.ok && i === 0) return;
    if (fc[i] <= 0.5) finger(ctx, f, spreadAt(i), fc[i]);
  });
  if (!pose.ok && tc <= 0.35) thumb(ctx, tc);

  // Palm.
  ctx.beginPath();
  ctx.roundRect(-0.46, -1.0, 0.92, 1.05, 0.24);
  ctx.fill();
  ctx.stroke();

  // Folded fingers and thumb in front of the palm.
  FINGERS.forEach((f, i) => {
    if (pose.ok && i === 0) return;
    if (fc[i] > 0.5) finger(ctx, f, spreadAt(i), fc[i]);
  });
  if (!pose.ok && tc > 0.35) thumb(ctx, tc);

  // OK sign: thumb and index make a ring you can see through.
  if (pose.ok) {
    ctx.beginPath();
    ctx.arc(-0.5, -1.02, 0.3, 0, Math.PI * 2);
    ctx.arc(-0.5, -1.02, 0.13, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.beginPath();
    ctx.arc(-0.5, -1.02, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-0.5, -1.02, 0.13, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Where a pose's fingertip ends up (index tip, or the OK ring), in screen pixels.
export function tipOf(o, which = "index") {
  const a = o.angle || 0;
  const s = o.side === "left" ? -1 : 1;
  const local = which === "ring" ? { x: -0.5, y: -1.02 } : { x: -0.33, y: -0.92 - FINGERS[0].len };
  const lx = local.x * s * o.size;
  const ly = local.y * o.size;
  return { x: o.x + lx * Math.cos(a) - ly * Math.sin(a), y: o.y + lx * Math.sin(a) + ly * Math.cos(a) };
}

// ---------- small scenery for the animations ----------

function rays(ctx, x, y, r, t, color, n = 12) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.5);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(2, r * 0.14);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = 1 + 0.15 * Math.sin(t * 5 + i * 1.7);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25);
    ctx.lineTo(Math.cos(a) * r * 1.75 * p, Math.sin(a) * r * 1.75 * p);
    ctx.stroke();
  }
  ctx.restore();
}

function sunDisc(ctx, x, y, r, t) {
  rays(ctx, x, y, r, t, SUN);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = SUN;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drop(ctx, x, y, s, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.75, y + s * 0.1, x, y + s * 0.6);
  ctx.quadraticCurveTo(x - s * 0.75, y + s * 0.1, x, y - s);
  ctx.fillStyle = RAIN;
  ctx.fill();
  ctx.restore();
}

function ground(ctx, w, y) {
  ctx.fillStyle = "#a9c27a";
  ctx.fillRect(0, y, w, 200);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(w, y);
  ctx.stroke();
}

function plant(ctx, x, y, h, { fruit = false, weed = false, fall = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(fall * 1.4);
  ctx.globalAlpha *= 1 - Math.max(0, fall - 0.6) * 2.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = weed ? "#8a9a3c" : "#5ea04c";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -h);
  ctx.stroke();
  for (const [ly, dir] of [[0.35, -1], [0.6, 1], [0.85, -1]]) {
    ctx.beginPath();
    ctx.ellipse(dir * h * 0.16, -h * ly, h * 0.17, h * 0.08, dir * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (weed) {
    ctx.fillStyle = "#b07ad0";
    ctx.beginPath();
    ctx.arc(0, -h, h * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (fruit) {
    ctx.fillStyle = "#e0503a";
    ctx.beginPath();
    ctx.arc(h * 0.18, -h * 0.5, h * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function ring(ctx, x, y, r, k) {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(38,48,31,0.2)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ---------- the gestures card: one looping animation per gesture ----------
// Each draws into a 200 × 140 box; t is seconds.

const W = 200;
const H = 140;
const loop = (t, len) => (t % len) / len;

export const CARD_ANIMS = {
  // Both hands rising straight up, open, and the sun coming up between them.
  sun(ctx, t) {
    const p = loop(t, 3.2);
    const up = ease(p / 0.4);
    if (p > 0.35) {
      ctx.save();
      ctx.globalAlpha = ease((p - 0.35) / 0.15) * (p > 0.92 ? 1 - (p - 0.92) / 0.08 : 1);
      sunDisc(ctx, W / 2, 34, 15, t);
      ctx.restore();
    }
    const y = lerp(150, 78, up);
    const dx = 40;
    drawHand(ctx, { x: W / 2 - dx, y, size: 30, angle: lerp(0.12, -0.05, up), side: "left", pose: POSES.open });
    drawHand(ctx, { x: W / 2 + dx, y, size: 30, angle: lerp(-0.12, 0.05, up), side: "right", pose: POSES.open });
  },

  rain(ctx, t) {
    const p = loop(t, 3.2);
    const k = ease(p / 0.35);
    if (p > 0.35) {
      for (let i = 0; i < 9; i++) {
        const x = 18 + i * 21;
        const y = ((t * 90 + i * 37) % 150) - 10;
        drop(ctx, x, y, 5, ease((p - 0.35) / 0.15) * (p > 0.92 ? 1 - (p - 0.92) / 0.08 : 1));
      }
    }
    drawPray(ctx, W / 2, 120, 30, k);
  },

  sow(ctx, t) {
    ground(ctx, W, 122);
    const x = W / 2 + Math.sin(t * 1.4) * 38;
    const hand = { x, y: 92, size: 28, angle: 0.15, side: "right", pose: POSES.ok };
    const tip = tipOf(hand, "ring");
    for (let i = 0; i < 6; i++) {
      const age = (t + i * 0.22) % 1.3;
      const sx = tip.x - Math.sin((t - age) * 1.4) * 38 * 0 + (i % 3 - 1) * 3;
      const sy = tip.y + age * age * 60;
      if (sy > 122) continue;
      ctx.fillStyle = SEED;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.6, 3.6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawHand(ctx, hand);
  },

  seeds(ctx, t) {
    const colors = ["#e0503a", "#f08a2c", "#7bb04a"];
    const x = W / 2 + Math.sin(t * 1.3) * 52;
    colors.forEach((c, i) => {
      const cx = 48 + i * 52;
      const near = Math.abs(x - cx) < 26;
      ctx.beginPath();
      ctx.arc(cx, 120, near ? 12 : 9, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.lineWidth = near ? 3 : 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    });
    drawHand(ctx, { x, y: 92, size: 27, side: "right", pose: POSES.peace });
  },

  pick(ctx, t) {
    const p = loop(t, 3);
    ground(ctx, W, 128);
    const picked = p > 0.72;
    plant(ctx, 140, 128, 52, { fruit: !picked });
    const reach = ease(p / 0.3);
    const hand = { x: lerp(52, 96, reach), y: lerp(122, 118, reach), size: 26, angle: 0.75, side: "right", pose: POSES.point };
    drawHand(ctx, hand);
    const tip = tipOf(hand);
    if (p > 0.3 && p < 0.72) ring(ctx, tip.x, tip.y, 10, (p - 0.3) / 0.42);
    if (picked) {
      const k = (p - 0.72) / 0.28;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = "#e0503a";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(150, 102 - k * 40, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "700 14px Inter, sans-serif";
      ctx.fillStyle = INK;
      ctx.fillText("+1", 160, 96 - k * 40);
      ctx.restore();
    }
  },

  cut(ctx, t) {
    const p = loop(t, 2.6);
    ground(ctx, W, 128);
    const fell = p > 0.5 ? ease((p - 0.5) / 0.4) : 0;
    plant(ctx, 112, 128, 50, { weed: true, fall: fell });
    // Raise slowly, then a fast swing down.
    let y;
    if (p < 0.38) y = lerp(96, 46, ease(p / 0.38));
    else if (p < 0.5) y = lerp(46, 112, ease((p - 0.38) / 0.12));
    else y = lerp(112, 96, ease((p - 0.5) / 0.5));
    if (p > 0.38 && p < 0.58) {
      ctx.save();
      ctx.strokeStyle = "rgba(38,48,31,0.35)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(70 + i * 16, y - 34 - i * 4);
        ctx.lineTo(70 + i * 16, y - 12);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawHand(ctx, { x: 62, y, size: 24, angle: Math.PI / 2, side: "right", pose: POSES.flat });
  },

  look(ctx, t) {
    const p = loop(t, 3.4);
    // The field: a strip of little plants that moves with the fist, then glides on.
    let shift;
    if (p < 0.42) shift = -ease(p / 0.42) * 60;
    else shift = -60 - (1 - Math.exp(-(p - 0.42) * 5)) * 45;
    ground(ctx, W, 124);
    ctx.save();
    ctx.globalAlpha = p > 0.9 ? 1 - (p - 0.9) / 0.1 : p < 0.06 ? p / 0.06 : 1;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 46 + shift) % 368 + 368) % 368 - 40;
      plant(ctx, x, 124, 26 + (i % 3) * 6, { fruit: i % 2 === 0 });
    }
    ctx.restore();
    const handX = p < 0.42 ? lerp(140, 80, ease(p / 0.42)) : 80;
    const open = ease((p - 0.42) / 0.1);
    drawHand(ctx, { x: handX, y: 96, size: 26, side: "right", pose: blend(POSES.fist, POSES.open, open) });
    if (p > 0.45 && p < 0.8) {
      ctx.save();
      ctx.globalAlpha = 1 - (p - 0.45) / 0.35;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(150, 30);
      ctx.lineTo(118, 30);
      ctx.moveTo(126, 23);
      ctx.lineTo(118, 30);
      ctx.lineTo(126, 37);
      ctx.stroke();
      ctx.restore();
    }
  },

  close(ctx, t) {
    const p = loop(t, 2.6);
    const fade = p < 0.3 ? 1 : p < 0.6 ? 1 - ease((p - 0.3) / 0.3) : p > 0.85 ? ease((p - 0.85) / 0.15) : 0;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(112, 18, 70, 46, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(38,48,31,0.5)";
    ctx.fillRect(122, 30, 40, 5);
    ctx.fillRect(122, 42, 50, 4);
    ctx.fillRect(122, 51, 30, 4);
    ctx.restore();
    const show = ease((p - 0.05) / 0.2);
    // Pointing, then closing into a fist as the card fades.
    const shut = ease((p - 0.28) / 0.12);
    drawHand(ctx, { x: 74, y: lerp(150, 120, show), size: 30, angle: 0.3, side: "right", pose: blend(POSES.point, POSES.fist, shut) });
  },

  // Two thumbs up, bobbing: how a visit finishes (and starts).
  thumbs(ctx, t) {
    const p = loop(t, 1.6);
    const lift = Math.sin(p * Math.PI * 2) * 4;
    drawThumbsUp(ctx, W / 2, 122 + lift, 40);
  },
  // Rock on 🤘, held: finish your visit.
  rock(ctx, t) {
    const p = loop(t, 2.6);
    const shake = p < 0.35 ? Math.sin(p * Math.PI * 12) * 5 : 0;
    drawHand(ctx, { x: W / 2, y: 120 + shake, size: 34, side: "right", pose: POSES.rock });
    // A "hold" ring filling once it's up.
    if (p > 0.35) {
      const k = Math.min(1, (p - 0.35) / 0.5);
      ctx.save();
      ctx.strokeStyle = "#f2c84b";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(W / 2 + 62, 40, 18, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  },
  // Holding up one, two, three, four fingers in turn: how the card's pages turn.
  fingers(ctx, t) {
    const n = Math.floor(loop(t, 4.8) * 4);
    const curl = [1, ...[0, 1, 2, 3].map((i) => (i <= n ? 0 : 1))];
    drawHand(ctx, { x: W / 2 - 18, y: 128, size: 30, side: "right", pose: { curl, spread: 0.5 } });
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = "700 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(n + 1), W / 2 + 52, 92);
    ctx.restore();
  },
  fist(ctx, t) {
    const p = loop(t, 1.8);
    const k = p < 0.5 ? ease(p / 0.3) : 1 - ease((p - 0.75) / 0.25);
    drawHand(ctx, { x: W / 2, y: 128, size: 34, side: "right", pose: blend(POSES.open, POSES.fist, k) });
  },

  t(ctx, t) {
    const p = loop(t, 2.8);
    const k = ease(p / 0.35);
    // The stem: one flat hand, fingers up. The bar: the other flat hand comes in and lies
    // across the stem's fingertips, centred, so together they make a T.
    drawHand(ctx, { x: W / 2, y: 140, size: 28, side: "right", pose: POSES.flat });
    drawHand(ctx, { x: lerp(W / 2 + 80, W / 2 + 24, k), y: lerp(36, 74, k), size: 26, angle: -Math.PI / 2, side: "left", pose: POSES.flat });
  },
};

// Two thumbs up, wrists at (x, y) either side of the middle.
const THUMB_UP = { curl: [0, 1, 1, 1, 1], spread: 0 };
export function drawThumbsUp(ctx, x, y, size) {
  drawHand(ctx, { x: x - size * 1.15, y, size, angle: 1.1, side: "right", pose: THUMB_UP });
  drawHand(ctx, { x: x + size * 1.15, y, size, angle: -1.1, side: "left", pose: THUMB_UP });
}

// Praying hands seen from the front, like 🙏: palms pressed together, so each hand shows its
// thumb edge, fingers meeting in a point at the top, thumbs side by side in front.
// Wrists at (x, y). k from 0 (apart, palms facing each other) to 1 (pressed together).
export function drawPray(ctx, x, y, size, k = 1, fill) {
  const gap = lerp(0.75, 0, k) * size;
  const tilt = lerp(0.3, 0, k);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(x + s * gap, y);
    ctx.rotate(s * tilt);
    ctx.scale(s * size, size);
    prayHand(ctx, size, fill);
    ctx.restore();
  }
}

// One praying hand edge-on (the right one; the left is mirrored), in palm units: wrist at
// (0, 0), the palm on the x = 0 line, fingertips up at (0, -2.05).
function prayHand(ctx, size, fill) {
  ctx.lineWidth = 2.4 / size;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.fillStyle = fill || SKIN;
  // The hand: fingertips, down the backs of the fingers, the knuckles, the back of the hand,
  // the wrist, then back up the palm.
  ctx.beginPath();
  ctx.moveTo(0, -2.0);
  ctx.bezierCurveTo(0.2, -1.95, 0.38, -1.7, 0.44, -1.35);
  ctx.bezierCurveTo(0.5, -1.05, 0.56, -0.75, 0.54, -0.42);
  ctx.bezierCurveTo(0.52, -0.12, 0.44, 0.1, 0.4, 0.3);
  ctx.lineTo(0.42, 0.62);
  ctx.lineTo(0.04, 0.62);
  ctx.bezierCurveTo(0.04, 0.3, 0.03, 0.05, 0, -0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The fingers: the index finger's edge and the tips of the ones behind it, so it reads as
  // fingers, not a mitten.
  ctx.lineWidth = 1.8 / size;
  ctx.beginPath();
  ctx.moveTo(0.05, -1.9);
  ctx.bezierCurveTo(0.17, -1.62, 0.23, -1.32, 0.25, -1.0);
  ctx.moveTo(0.27, -1.6);
  ctx.quadraticCurveTo(0.34, -1.56, 0.4, -1.5);
  ctx.moveTo(0.36, -1.28);
  ctx.quadraticCurveTo(0.42, -1.24, 0.48, -1.18);
  ctx.stroke();
  // The thumb, lying along the front with its tip against the other thumb.
  ctx.lineWidth = 2.4 / size;
  ctx.save();
  ctx.translate(0.3, -0.12);
  ctx.rotate(-0.26);
  capsule(ctx, 0.92, 0.25);
  ctx.restore();
}

// The time-out: one hand holds up a peace sign, and a pause sign (two bars, like the two
// fingers) appears over it.
function drawPeaceTimeout(ctx, t) {
  const p = loop(t, 2.6);
  const up = ease(p / 0.3);
  const y = lerp(170, 112, up);
  drawHand(ctx, { x: W / 2 + 6, y, size: 30, angle: -0.08, side: "right", pose: POSES.peace });
  const on = ease((p - 0.4) / 0.12) * (p > 0.9 ? 1 - (p - 0.9) / 0.1 : 1);
  if (on > 0) {
    ctx.save();
    ctx.globalAlpha = on;
    const cx = W / 2 + 62, cy = 30, r = 17 * (0.8 + 0.2 * on);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#fbf8ee";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(cx - r * 0.38, cy - r * 0.45, r * 0.24, r * 0.9);
    ctx.fillRect(cx + r * 0.14, cy - r * 0.45, r * 0.24, r * 0.9);
    ctx.restore();
  }
}
CARD_ANIMS.peace = drawPeaceTimeout;

// ---------- Gemini pictures (app/gestures/<name>.png), when they've been made ----------
// node tools/gemini-art.mjs hands writes them. Where one exists it replaces the drawn
// animation on the card (moved by CSS instead) and stands in for the tracked hands in play.
export const PICTURES = {};
for (const name of ["sun", "rain", "sow", "seeds", "pick", "cut", "look", "close", "t"]) {
  const img = new Image();
  img.onload = () => { PICTURES[name] = img; };
  img.src = `gestures/${name}.png`;
}

function usePictures(root) {
  for (const c of root.querySelectorAll("canvas[data-anim]")) {
    const img = PICTURES[c.dataset.anim];
    if (!img) continue;
    const el = document.createElement("img");
    el.src = img.src;
    el.alt = "";
    el.className = `gesture-pic pic-${c.dataset.anim}${c.classList.contains("controls-t") ? " controls-t" : ""}`;
    c.replaceWith(el);
  }
}

// Runs the card animations while the card is open: one canvas per [data-anim] element.
let cardRaf = 0;
export function startCard(root) {
  stopCard();
  usePictures(root);
  const canvases = [...root.querySelectorAll("canvas[data-anim]")];
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const c of canvases) {
    c.width = W * dpr;
    c.height = H * dpr;
  }
  const t0 = performance.now();
  const tick = (now) => {
    const t = (now - t0) / 1000;
    for (const c of canvases) {
      const ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      CARD_ANIMS[c.dataset.anim]?.(ctx, t);
    }
    cardRaf = requestAnimationFrame(tick);
  };
  cardRaf = requestAnimationFrame(tick);
}
export function stopCard() {
  cancelAnimationFrame(cardRaf);
  cardRaf = 0;
}

// ---------- in the game: pictures in place of the tracked hands ----------

// A gesture's picture, big in the middle of the screen, on its own off-white circle.
// Returns false when there's no picture yet (then the tracked hands show instead).
export function drawPicture(ctx, w, h, name, alpha, on, time) {
  const img = PICTURES[name];
  if (!img) return false;
  const r = Math.min(w, h) * 0.2 * (1 + (on ? 0.03 * Math.sin(time * 3) : 0));
  const x = w / 2;
  const y = h * 0.42;
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.45);
  g.addColorStop(0, name === "rain" ? "rgba(150,195,250,0.5)" : "rgba(255,215,94,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  if (on) {
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fbf8ee";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#26301f";
  ctx.stroke();
  ctx.clip();
  ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  ctx.restore();
  return true;
}

// Praying hands, big in the middle of the screen, with rain around them once it's raining.
export function drawPrayArt(ctx, w, h, alpha, on, time) {
  const unit = Math.min(w, h);
  const size = unit * 0.11;
  const x = w / 2;
  const y = h * 0.5 + size * 0.9;
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y - size, 0, x, y - size, size * 2.6);
  g.addColorStop(0, on ? "rgba(150,195,250,0.55)" : "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(150,195,250,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - size, size * 2.6, 0, Math.PI * 2);
  ctx.fill();
  drawPray(ctx, x, y, size, 1, on ? "#e8f1ff" : SKIN);
  ctx.restore();
}

// Two open hands, one each side of the middle, with gold rays, brighter once the sun is out.
export function drawRaysArt(ctx, w, h, alpha, on, time) {
  const unit = Math.min(w, h);
  const size = unit * 0.085;
  const dx = unit * 0.3;
  const y = h * 0.46;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const side of ["left", "right"]) {
    const s = side === "left" ? -1 : 1;
    const x = w / 2 + s * dx;
    const cy = y - size * 0.9;
    const g = ctx.createRadialGradient(x, cy, 0, x, cy, size * 2.2);
    g.addColorStop(0, on ? "rgba(255,215,94,0.6)" : "rgba(255,240,190,0.4)");
    g.addColorStop(1, "rgba(255,215,94,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, cy, size * 2.2, 0, Math.PI * 2);
    ctx.fill();
    rays(ctx, x, cy, size * 1.05, time * (on ? 1 : 0.5), on ? "rgba(255,200,60,0.95)" : "rgba(255,225,140,0.7)", 14);
    drawHand(ctx, { x, y, size, angle: s * 0.35, side, pose: POSES.open, fill: on ? "#fff3cf" : SKIN, line: 3 });
  }
  ctx.restore();
}

// Small inline pictures for the gauges and the nudges.
export const ICONS = {
  sun: `<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="${INK}" stroke-width="2.4" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<line x1="${20 + Math.cos(a) * 12}" y1="${20 + Math.sin(a) * 12}" x2="${20 + Math.cos(a) * 17}" y2="${20 + Math.sin(a) * 17}"/>`; }).join("")}</g><circle cx="20" cy="20" r="8.5" fill="${SUN}" stroke="${INK}" stroke-width="2.4"/></svg>`,
  drop: `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4 C27 15 31 20 31 26 A11 11 0 0 1 9 26 C9 20 13 15 20 4 Z" fill="${RAIN}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
  hot: `<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="#d2452c" stroke-width="2.6" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<line x1="${20 + Math.cos(a) * 12}" y1="${20 + Math.sin(a) * 12}" x2="${20 + Math.cos(a) * 18}" y2="${20 + Math.sin(a) * 18}"/>`; }).join("")}</g><circle cx="20" cy="20" r="9" fill="#ff8a3d" stroke="${INK}" stroke-width="2.4"/></svg>`,
  drown: `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 C26 12 29 16 29 21 A9 9 0 0 1 11 21 C11 16 14 12 20 3 Z" fill="${RAIN}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M4 31 q4 -4 8 0 t8 0 t8 0 t8 0" fill="none" stroke="#2f6fc0" stroke-width="2.6" stroke-linecap="round"/><path d="M4 37 q4 -4 8 0 t8 0 t8 0 t8 0" fill="none" stroke="#2f6fc0" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  wilt: `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 36 V18 Q20 8 29 10" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M29 10 q5 4 2 11 q-6 -2 -2 -11 Z" fill="#b5a253" stroke="${INK}" stroke-width="2"/><path d="M20 26 q-8 -2 -10 6 q8 1 10 -6 Z" fill="#9aa257" stroke="${INK}" stroke-width="2"/></svg>`,
};
