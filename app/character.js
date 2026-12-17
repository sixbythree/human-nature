// The opening screen's mirror as a 2D character: whoever stands in front of the camera appears
// as a flat, ink-outlined plant person drawn in the garden's own style, standing in the garden
// and moving with them. The pose comes from the body points gestures.js tracks. Their skin is a
// plant's (each visitor gets one of a few greens); their shirt colour is sampled from the camera.
// Same interface as createPlantFilter in opening.js: { draw, snapshot, rawFrame, close }, plus
// setMood({ sun, rain, sad }) for the garden's weather: beaming as the sun, happy tears in the
// rain (with the sun peeking out), or sad tears and a storm cloud when the rain
// falls on a struggling garden. With `frame`, the character is drawn large at a fixed spot (the
// game's sky) instead of where the person stands in the camera picture.

const INK = "#26301f";
const LEAF = "#6f9a45";
const LEAF_DARK = "#4e7a33";
const PETALS = ["#ff7eb0", "#ffd166", "#ffffff", "#ff9a6b", "#c58cff"];
// Plant skins: moss, fern, sage, young leaf, succulent.
const SKINS = ["#8cc084", "#7fb069", "#a8c686", "#a3c95e", "#7fb8a0"];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rand = (a, b) => a + Math.random() * (b - a);
const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const shade = (c, k) => c.map((v) => clamp(v * k, 0, 255));
const mixRgb = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb([h, s, l]) {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// Camera colours are dim and muddy; push them toward clean, flat illustration colours.
const flatten = (c, sMin, sMax, lMin, lMax, lBoost) => {
  const [h, s, l] = rgbToHsl(c);
  return hslToRgb([h, clamp(s * 1.2, sMin, sMax), clamp(l * lBoost, lMin, lMax)]);
};

function leaf(t, x, y, len, angle, color, lw) {
  t.save();
  t.translate(x, y);
  t.rotate(angle);
  t.beginPath();
  t.moveTo(0, 0);
  t.quadraticCurveTo(len * 0.5, -len * 0.45, len, 0);
  t.quadraticCurveTo(len * 0.5, len * 0.45, 0, 0);
  t.fillStyle = color;
  t.fill();
  t.lineWidth = lw;
  t.strokeStyle = INK;
  t.stroke();
  t.beginPath();
  t.moveTo(len * 0.1, 0);
  t.lineTo(len * 0.8, 0);
  t.lineWidth = lw * 0.6;
  t.stroke();
  t.restore();
}

function flower(t, x, y, r, color, rot, open, lw) {
  if (r < 1) return;
  t.save();
  t.translate(x, y);
  t.rotate(rot);
  t.lineWidth = lw;
  t.strokeStyle = INK;
  for (let i = 0; i < 5; i++) {
    t.save();
    t.rotate((i / 5) * Math.PI * 2);
    t.beginPath();
    t.ellipse(0, -r * 0.55 * open, r * 0.4, r * 0.55 * open, 0, 0, Math.PI * 2);
    t.fillStyle = color;
    t.fill();
    t.stroke();
    t.restore();
  }
  t.beginPath();
  t.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  t.fillStyle = "#f2b630";
  t.fill();
  t.stroke();
  t.restore();
}

// One look per visitor, shared by every view of them (opening, corner, sky).
const look = { skin: SKINS[0], petal: PETALS[0] };
export function newLook() {
  look.skin = SKINS[Math.floor(Math.random() * SKINS.length)];
  look.petal = PETALS[Math.floor(Math.random() * PETALS.length)];
}
newLook();

export function createCharacter({ video, canvas, bodyPts, backdrop: withBackdrop = true, frame = null }) {
  const ctx = canvas.getContext("2d");
  const sampler = document.createElement("canvas");
  sampler.width = 96;
  sampler.height = 54;
  const sctx = sampler.getContext("2d", { willReadFrequently: true });

  const colors = { shirt: [92, 136, 196] };
  const mood = { sun: 0, rain: 0, sad: 0 };
  const moodTarget = { sun: 0, rain: 0, sad: 0 };
  let frameUnit = 0;
  const moss = Array.from({ length: 14 }, () => ({ a: rand(0, Math.PI * 2), d: Math.sqrt(Math.random()) * 0.8, s: rand(0.025, 0.05) }));
  let sampleIn = 0;
  const smooth = {};
  let last = null;       // the last pose seen, so the character can fade out where it stood
  let presence = 0;      // 0..1, fades the character in and out
  let grow = 0;          // 0..1, the sprout on their head grows into a flower
  let goneFor = 0;       // seconds since the body was last seen; short dropouts are ignored
  let blinkIn = 2;
  let blink = 0;

  // The garden behind them, made once.
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: i / 4 + rand(0, 0.15), y: rand(0.06, 0.24), s: rand(0.7, 1.2), v: rand(0.004, 0.01) }));
  const tufts = Array.from({ length: 70 }, () => ({ x: Math.random(), y: rand(0.5, 1), h: rand(0.012, 0.03), p: rand(0, 6) }));
  const blooms = Array.from({ length: 9 }, (_, i) => ({ x: (i + rand(0.1, 0.9)) / 9, y: rand(0.58, 0.95), c: PETALS[i % PETALS.length], p: rand(0, 6) }));

  function backdrop(W, H, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.45);
    sky.addColorStop(0, "#b8c6cf");
    sky.addColorStop(1, "#ece7dc");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#f7f6f2";
    for (const c of clouds) {
      const x = (((c.x + time * c.v) % 1.3) - 0.15) * W;
      const y = c.y * H;
      const r = H * 0.06 * c.s;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.arc(x + r * 1.1, y - r * 0.4, r * 1.2, 0, Math.PI * 2);
      ctx.arc(x + r * 2.2, y, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hill, then the field.
    ctx.fillStyle = "#8fa77a";
    ctx.beginPath();
    ctx.moveTo(0, H * 0.42);
    ctx.bezierCurveTo(W * 0.3, H * 0.33, W * 0.6, H * 0.4, W, H * 0.36);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
    const field = ctx.createLinearGradient(0, H * 0.44, 0, H);
    field.addColorStop(0, "#b4c486");
    field.addColorStop(1, "#7fa356");
    ctx.fillStyle = field;
    ctx.fillRect(0, H * 0.44, W, H);
    ctx.strokeStyle = "rgba(60,90,40,0.55)";
    ctx.lineCap = "round";
    for (const t of tufts) {
      const x = t.x * W;
      const y = t.y * H;
      const h = t.h * H * (0.6 + t.y);
      ctx.lineWidth = Math.max(1, H * 0.002);
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * h * 0.15, y);
        ctx.quadraticCurveTo(x + k * h * 0.3, y - h * 0.6, x + k * h * 0.5 + Math.sin(time + t.p) * h * 0.1, y - h);
        ctx.stroke();
      }
    }
    const lw = Math.max(1, H * 0.0025);
    for (const b of blooms) {
      const x = b.x * W;
      const y = b.y * H;
      const s = H * 0.012 * (0.5 + b.y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - s * 3);
      ctx.stroke();
      flower(ctx, x, y - s * 3, s, b.c, Math.sin(time * 0.7 + b.p) * 0.2, 1, lw);
    }
  }

  // Screen placement of the mirrored camera picture: it fills the screen, centred.
  function fit(W, H) {
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const s = Math.max(W / vw, H / vh);
    return { x: (W - vw * s) / 2, y: (H - vh * s) / 2, w: vw * s, h: vh * s };
  }

  function point(pts, name, f) {
    const p = pts && pts[name];
    if (!p) { delete smooth[name]; return null; }
    const target = { x: f.x + p.u * f.w, y: f.y + p.v * f.h };
    const s = smooth[name];
    if (!s) { smooth[name] = target; return { ...target }; }
    s.x += (target.x - s.x) * 0.5;
    s.y += (target.y - s.y) * 0.5;
    return { ...s };
  }

  // A few times a second: their shirt colour (below the collarbone), from a small copy of the
  // camera picture.
  function sample(pts) {
    if (!video.videoWidth || !pts) return;
    sctx.drawImage(video, 0, 0, 96, 54);
    const d = sctx.getImageData(0, 0, 96, 54).data;
    const avg = (u, v, r) => {
      const cx = Math.round((1 - u) * 95);
      const cy = Math.round(v * 53);
      const s = [0, 0, 0];
      let n = 0;
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x > 95 || y > 53) continue;
        const i = (y * 96 + x) * 4;
        s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++;
      }
      return n ? s.map((v) => v / n) : null;
    };
    const mix = (key, c, k) => { if (c) colors[key] = colors[key].map((v, i) => lerp(v, c[i], k)); };
    const ls = pts.left_shoulder;
    const rs = pts.right_shoulder;
    if (ls && rs) {
      const span = Math.abs(ls.u - rs.u) * (16 / 9);
      // Below the collarbone, but still on screen when they stand close.
      const v = Math.min(0.95, (ls.v + rs.v) / 2 + span * 0.3);
      if (v > (ls.v + rs.v) / 2) mix("shirt", avg((ls.u + rs.u) / 2, v, 2), 0.35);
    }
  }

  // A limb as a thick ink-outlined stroke.
  function limb(points, width, color, lw) {
    const pts = points.filter(Boolean);
    if (pts.length < 2) return;
    const path = () => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    path();
    ctx.strokeStyle = INK;
    ctx.lineWidth = width + lw * 2;
    ctx.stroke();
    path();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawCharacter(P, time, alpha) {
    const { ls, rs } = P;
    const unit = Math.hypot(ls.x - rs.x, ls.y - rs.y);
    const lw = Math.max(2, unit * 0.022);
    const shirt = flatten(colors.shirt, 0.25, 0.75, 0.3, 0.75, 1.2);
    const sun = mood.sun;
    const happyRain = mood.rain * (1 - mood.sad);
    const sadRain = mood.rain * mood.sad;
    const joy = Math.max(sun, happyRain);   // eyes squeezed shut with happiness
    const skinRgb = mixRgb(hexRgb(look.skin), [255, 232, 130], 0.35 * sun);
    const skinCss = css(skinRgb);
    const stemCss = css(shade(skinRgb, 0.78));
    const shirtCss = css(shirt);
    const [L, R] = ls.x < rs.x ? [ls, rs] : [rs, ls];   // on screen, left and right
    const mid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };

    // The head: from the eyes and ears if seen, else above the shoulders.
    const eyes = P.le && P.re ? [P.le, P.re].sort((a, b) => a.x - b.x) : null;
    const eyeMid = eyes ? { x: (eyes[0].x + eyes[1].x) / 2, y: (eyes[0].y + eyes[1].y) / 2 } : null;
    // Cartoon proportions: a big head sitting close on the shoulders, wherever the real one is.
    const headR = P.lear && P.rear ? clamp(Math.hypot(P.lear.x - P.rear.x, P.lear.y - P.rear.y) * 0.85, unit * 0.3, unit * 0.48) : unit * 0.38;
    const head = eyeMid ? { x: eyeMid.x, y: eyeMid.y + headR * 0.08 } : P.nose ? { x: P.nose.x, y: P.nose.y - headR * 0.1 } : { x: mid.x, y: mid.y - unit * 0.75 };
    head.y = clamp(head.y, mid.y - headR * 1.45, mid.y - headR * 1.0);
    const tilt = eyes ? clamp(Math.atan2(eyes[1].y - eyes[0].y, eyes[1].x - eyes[0].x), -0.5, 0.5) : 0;
    const turn = eyes && P.nose ? clamp((P.nose.x - eyeMid.x) / (Math.hypot(eyes[1].x - eyes[0].x, eyes[1].y - eyes[0].y) || 1), -0.6, 0.6) : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineJoin = "round";

    // Behind everything: the sun's glow and rays, or a sun peeking out in happy rain.
    if (sun > 0.01) {
      const R = headR * 4.5;
      const halo = ctx.createRadialGradient(head.x, head.y, headR * 0.8, head.x, head.y, R);
      halo.addColorStop(0, `rgba(255,236,150,${0.75 * sun})`);
      halo.addColorStop(1, "rgba(255,236,150,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(head.x - R, head.y - R, R * 2, R * 2);
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(time * 0.15);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const len = headR * (2.1 + 0.35 * Math.sin(time * 3 + i * 1.7)) * (0.4 + 0.6 * sun);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.09) * headR * 1.25, Math.sin(a - 0.09) * headR * 1.25);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.lineTo(Math.cos(a + 0.09) * headR * 1.25, Math.sin(a + 0.09) * headR * 1.25);
        ctx.closePath();
        ctx.fillStyle = `rgba(255,${200 + (i % 2) * 30},70,${0.85 * sun})`;
        ctx.fill();
      }
      ctx.restore();
    }
    if (happyRain > 0.02) {
      ctx.save();
      ctx.globalAlpha = alpha * Math.min(1, happyRain * 1.2);
      // The sun peeking out from behind their shoulder.
      const sx = head.x + headR * 1.7;
      const sy = head.y - headR * 1.1;
      ctx.globalAlpha = alpha * Math.min(1, happyRain * 1.2);
      ctx.beginPath();
      ctx.arc(sx, sy, headR * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd65a";
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }

    // Body: a rounded shirt from the shoulders down to the hips (or off the bottom).
    const hips = P.lhip && P.rhip ? { y: Math.max(P.lhip.y, P.rhip.y) } : null;
    const bottom = hips ? hips.y + unit * 0.15 : mid.y + unit * 1.6;
    const out = unit * 0.12;
    ctx.beginPath();
    ctx.moveTo(L.x - out * 0.3, L.y - out * 0.2);
    ctx.quadraticCurveTo(L.x - out * 1.4, L.y + out, L.x - out * 0.6, bottom);
    ctx.lineTo(R.x + out * 0.6, bottom);
    ctx.quadraticCurveTo(R.x + out * 1.4, R.y + out, R.x + out * 0.3, R.y - out * 0.2);
    ctx.quadraticCurveTo(mid.x, mid.y - out * 1.2, L.x - out * 0.3, L.y - out * 0.2);
    ctx.fillStyle = shirtCss;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // A leaf pocket, so they read as one of the garden's own.
    leaf(ctx, lerp(L.x, R.x, 0.7), mid.y + unit * 0.45, unit * 0.16, -2.2 + Math.sin(time) * 0.05, LEAF, lw * 0.8);

    // Neck: a stem.
    limb([{ x: lerp(mid.x, head.x, 0.2), y: mid.y }, { x: head.x, y: head.y + headR * 0.6 }], headR * 0.42, stemCss, lw);

    // Arms: sleeve to the elbow, then a green stem, with a hand of leaves.
    const arms = [[ls, P.lel, P.lwr], [rs, P.rel, P.rwr]];
    for (const [s, e, w] of arms) {
      const aw = unit * 0.17;
      const elbow = e || (w ? { x: lerp(s.x, w.x, 0.5), y: lerp(s.y, w.y, 0.5) } : { x: s.x + (s === L ? -1 : 1) * unit * 0.1, y: s.y + unit * 0.6 });
      const wrist = w || (e ? null : { x: elbow.x, y: elbow.y + unit * 0.5 });
      limb([s, elbow, wrist], aw * 0.8, stemCss, lw);
      limb([s, { x: lerp(s.x, elbow.x, 0.75), y: lerp(s.y, elbow.y, 0.75) }], aw * 1.12, shirtCss, lw);
      if (wrist) {
        const dx = wrist.x - elbow.x;
        const dy = wrist.y - elbow.y;
        const len = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        for (const k of [-0.55, 0, 0.55]) leaf(ctx, wrist.x, wrist.y, unit * (k ? 0.2 : 0.26), ang + k, k ? skinCss : LEAF, lw * 0.8);
      }
    }

    // Head, in its own tilted frame.
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(tilt);
    const r = headR;
    // Sprout behind: a stem that grows a flower.
    const sway = Math.sin(time * 1.6) * 0.12 + mood.sad * mood.rain * 0.9;   // droops when sad
    const stemTop = { x: Math.sin(sway) * r * 0.9 * grow, y: -r * (1 + 0.9 * grow) };
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.quadraticCurveTo(r * 0.15, -r * 1.2, stemTop.x, stemTop.y);
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 3.2;
    ctx.stroke();
    ctx.strokeStyle = LEAF_DARK;
    ctx.lineWidth = lw * 1.4;
    ctx.stroke();
    leaf(ctx, r * 0.05, -r * 0.95, r * (0.45 + 0.25 * grow), -0.5 + sway, LEAF, lw);
    leaf(ctx, -r * 0.05, -r * 0.95, r * (0.4 + 0.25 * grow), Math.PI + 0.5 + sway, LEAF_DARK, lw);
    flower(ctx, stemTop.x, stemTop.y, r * (0.38 + 0.1 * sun) * grow, look.petal, time * (0.3 + sun), clamp(grow * 1.4 - 0.4, 0.15, 1) * (1 - 0.6 * sadRain), lw);

    // Face.
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 1.08, 0, 0, Math.PI * 2);
    ctx.fillStyle = skinCss;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Moss speckles and a leaf vein down the forehead, so the face reads as a plant.
    ctx.fillStyle = "rgba(40,80,30,0.22)";
    for (const m of moss) {
      ctx.beginPath();
      ctx.arc(Math.cos(m.a) * m.d * r, Math.sin(m.a) * m.d * r * 1.05 + r * 0.1, m.s * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.quadraticCurveTo(r * 0.06, -r * 0.6, 0, -r * 0.3);
    ctx.strokeStyle = "rgba(38,48,31,0.45)";
    ctx.lineWidth = lw * 0.7;
    ctx.stroke();
    // Leafy hair along the top of the head.
    for (let i = 0; i < 7; i++) {
      const a = lerp(-2.7, -0.45, i / 6);
      leaf(ctx, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.88, r * 0.42, a + (i % 2 ? 0.5 : -0.5), i % 2 ? LEAF : LEAF_DARK, lw * 0.8);
    }
    const fx = turn * r * 0.45;   // features shift as they turn their head
    // Cheeks, rosier in the sun.
    ctx.fillStyle = `rgba(255,120,130,${0.4 + 0.25 * sun - 0.2 * sadRain})`;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(fx + s * r * 0.55, r * 0.3, r * 0.17, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyes: squeezed shut with joy (sun, happy rain), or open; sad brows tilt up in the middle.
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      const ex = fx + s * r * 0.36;
      const ey = r * 0.02;
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      if (joy > 0.5) {
        ctx.beginPath();
        ctx.arc(ex, ey + r * 0.05, r * 0.11, 1.15 * Math.PI, 1.85 * Math.PI);
        ctx.lineWidth = lw * 1.3;
        ctx.stroke();
      } else {
        ctx.beginPath();
        if (blink > 0) ctx.ellipse(ex, ey, r * 0.1, r * 0.02, 0, 0, Math.PI * 2);
        else ctx.ellipse(ex, ey, r * 0.085, r * (0.11 + 0.02 * sadRain), 0, 0, Math.PI * 2);
        ctx.fill();
        if (blink <= 0) {
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(ex + r * 0.03, ey - r * 0.04, r * (0.03 + 0.02 * sadRain), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (sadRain > 0.05) {
        ctx.beginPath();
        ctx.moveTo(ex - s * r * 0.02, ey - r * 0.2 - r * 0.08 * sadRain);
        ctx.lineTo(ex + s * r * 0.14, ey - r * 0.17);
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }
    // Mouth: a smile that opens wide in the sun, and turns down in sad rain.
    const mood01 = clamp(1 - sadRain * 1.6, -1, 1);   // 1 smiling, below 0 frowning
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    if (sun > 0.4) {
      ctx.beginPath();
      ctx.moveTo(fx - r * 0.24, r * 0.3);
      ctx.quadraticCurveTo(fx, r * (0.3 + 0.45 * sun), fx + r * 0.24, r * 0.3);
      ctx.closePath();
      ctx.fillStyle = "#7a2f2f";
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(fx - r * 0.2, r * 0.36);
      ctx.quadraticCurveTo(fx, r * (0.36 + 0.24 * mood01), fx + r * 0.2, r * 0.36);
      ctx.stroke();
    }
    // Tears: streams from the eyes whenever it rains, heavier when sad.
    if (mood.rain > 0.05) {
      const n = 5;
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
        const k = (time * (0.9 + mood.sad * 0.6) + i / n) % 1;
        const tx = fx + s * r * (0.4 + k * 0.25);
        const ty = r * 0.12 + k * r * 1.5;
        const tr = r * (0.05 + 0.03 * mood.sad) * (1 - k * 0.3);
        ctx.globalAlpha = alpha * mood.rain * (1 - k * 0.6);
        ctx.beginPath();
        ctx.moveTo(tx, ty - tr * 1.8);
        ctx.quadraticCurveTo(tx + tr, ty, tx, ty + tr);
        ctx.quadraticCurveTo(tx - tr, ty, tx, ty - tr * 1.8);
        ctx.fillStyle = "#7cc4ff";
        ctx.fill();
      }
      ctx.globalAlpha = alpha;
    }
    // Sparkles around them in the sun.
    if (sun > 0.05) {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + time * 0.4;
        const d = r * (1.5 + 0.3 * Math.sin(time * 2 + i));
        const tw = (Math.sin(time * 4 + i * 2) + 1) / 2;
        const sz = r * 0.12 * tw * sun;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        ctx.beginPath();
        ctx.moveTo(x, y - sz);
        ctx.quadraticCurveTo(x, y, x + sz, y);
        ctx.quadraticCurveTo(x, y, x, y + sz);
        ctx.quadraticCurveTo(x, y, x - sz, y);
        ctx.quadraticCurveTo(x, y, x, y - sz);
        ctx.fillStyle = "#fff6c2";
        ctx.fill();
      }
    }
    ctx.restore();

    // A small storm cloud over a sad head, dripping.
    if (sadRain > 0.05) {
      const cx = head.x;
      const cy = head.y - headR * 2.5;
      const cr = headR * 0.55;
      ctx.globalAlpha = alpha * Math.min(1, sadRain * 1.5);
      ctx.fillStyle = "#6c7780";
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx - cr, cy + cr * 0.2, cr * 0.8, 0, Math.PI * 2);
      ctx.arc(cx, cy - cr * 0.2, cr, 0, Math.PI * 2);
      ctx.arc(cx + cr, cy + cr * 0.25, cr * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#9fd3ff";
      for (let i = 0; i < 6; i++) {
        const k = (time * 1.6 + i / 6) % 1;
        const x = cx + (i - 2.5) * cr * 0.5;
        const y = cy + cr * 0.9 + k * headR * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - cr * 0.06, y + cr * 0.3);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
    }

    ctx.restore();
  }

  // Draw one frame. dt in seconds, W and H in CSS pixels (the canvas is already scaled for dpr).
  function draw(dt, W, H, time) {
    if (withBackdrop) backdrop(W, H, time);
    for (const k of ["sun", "rain", "sad"]) mood[k] += (moodTarget[k] - mood[k]) * Math.min(1, dt * 3);
    if (!video.videoWidth) return;
    const f = fit(W, H);
    const pts = bodyPts();

    sampleIn -= dt;
    if (pts && sampleIn <= 0) { sample(pts); sampleIn = 0.25; }

    const P = {
      ls: point(pts, "left_shoulder", f), rs: point(pts, "right_shoulder", f),
      lel: point(pts, "left_elbow", f), rel: point(pts, "right_elbow", f),
      lwr: point(pts, "left_wrist", f), rwr: point(pts, "right_wrist", f),
      lhip: point(pts, "left_hip", f), rhip: point(pts, "right_hip", f),
      le: point(pts, "left_eye", f), re: point(pts, "right_eye", f),
      lear: point(pts, "left_ear", f), rear: point(pts, "right_ear", f),
      nose: point(pts, "nose", f),
    };
    // In a frame (the sky): move and scale the pose so the shoulders sit at the frame's anchor.
    if (frame && P.ls && P.rs) {
      const a = frame(W, H);
      const u = Math.hypot(P.ls.x - P.rs.x, P.ls.y - P.rs.y) || 1;
      frameUnit = frameUnit ? lerp(frameUnit, u, 0.15) : u;
      const mx = (P.ls.x + P.rs.x) / 2;
      const my = (P.ls.y + P.rs.y) / 2;
      const k = a.unit / frameUnit;
      const ax = a.x + (mx - W / 2) * (a.follow ?? 0);
      for (const n in P) if (P[n]) P[n] = { x: ax + (P[n].x - mx) * k, y: a.y + (P[n].y - my) * k };
    }
    const seen = !!(P.ls && P.rs);
    goneFor = seen ? 0 : goneFor + dt;
    const here = goneFor < 0.7;   // the tracker drops a frame now and then: hold the last pose
    if (seen) last = P;
    presence = clamp(presence + (here && last ? dt / 0.4 : -dt / 0.6), 0, 1);
    grow = clamp(grow + (here && last ? dt / 2.5 : -dt / 0.6), 0, 1);
    if (!presence) last = null;

    blinkIn -= dt;
    blink -= dt;
    if (blinkIn <= 0) { blink = 0.12; blinkIn = rand(2.5, 5); }

    if (last && presence > 0) drawCharacter(last, time, presence);
  }

  // The picture on screen right now, as a JPEG data URL about `width` pixels wide.
  function snapshot(width = 1080) {
    const c = document.createElement("canvas");
    const k = width / canvas.width;
    c.width = width;
    c.height = Math.round(canvas.height * k);
    c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  }

  // A plain, mirrored camera frame (no effects), for Gemini to paint from.
  function rawFrame(width = 1024) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw) return null;
    const c = document.createElement("canvas");
    c.width = width;
    c.height = Math.round((vh / vw) * width);
    const t = c.getContext("2d");
    t.translate(c.width, 0);
    t.scale(-1, 1);
    t.drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.9);
  }

  const setMood = (m) => Object.assign(moodTarget, m);
  const present = () => presence > 0.05;
  return { draw, snapshot, rawFrame, setMood, present, close: () => {} };
}
