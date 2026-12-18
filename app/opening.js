// The opening screen's mirror: the camera turns whoever stands in front of it into a plant
// person. MediaPipe's selfie segmenter cuts the person out of the picture; their skin takes
// on green and a leafy texture, a glow rises around them, vines grow along their arms and a
// crown of flowers opens over their head (placed from the body points gestures.js tracks).

const VISION = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

const FLOWER_COLORS = ["#ff5fa2", "#ffffff", "#ffb3d1", "#e30069", "#ffd166", "#ff8fb8"];

const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, k) => a + (b - a) * k;

// A tile of overlapping leaves, made once and repeated over the person.
function leafTile() {
  const c = document.createElement("canvas");
  c.width = c.height = 220;
  const t = c.getContext("2d");
  t.fillStyle = "#2f6b33";
  t.fillRect(0, 0, 220, 220);
  const greens = ["#3e8a3a", "#5aa84a", "#2a5f2c", "#77c15a", "#4b9a45", "#1f4d24"];
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 220;
    const y = Math.random() * 220;
    for (const [ox, oy] of [[0, 0], [220, 0], [-220, 0], [0, 220], [0, -220]]) {
      leaf(t, x + ox, y + oy, rand(10, 26), rand(0, Math.PI * 2), greens[i % greens.length], 0.85);
    }
  }
  // Moss speckle.
  for (let i = 0; i < 900; i++) {
    t.fillStyle = `rgba(${150 + Math.random() * 80},${200 + Math.random() * 55},${90 + Math.random() * 60},${Math.random() * 0.35})`;
    t.fillRect(Math.random() * 220, Math.random() * 220, 1.5, 1.5);
  }
  return c;
}

function leaf(t, x, y, len, angle, color, alpha = 1) {
  t.save();
  t.translate(x, y);
  t.rotate(angle);
  t.globalAlpha = alpha;
  t.fillStyle = color;
  t.beginPath();
  t.moveTo(0, 0);
  t.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0);
  t.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0);
  t.fill();
  t.strokeStyle = "rgba(20,50,20,0.35)";
  t.lineWidth = Math.max(0.6, len * 0.04);
  t.beginPath();
  t.moveTo(0, 0);
  t.lineTo(len * 0.9, 0);
  t.stroke();
  t.restore();
}

function flower(t, x, y, r, color, rot, open = 1) {
  if (r < 1) return;
  t.save();
  t.translate(x, y);
  t.rotate(rot);
  const petals = 5;
  for (let i = 0; i < petals; i++) {
    t.save();
    t.rotate((i / petals) * Math.PI * 2);
    t.fillStyle = color;
    t.beginPath();
    t.ellipse(0, -r * 0.55 * open, r * 0.42, r * 0.6 * open, 0, 0, Math.PI * 2);
    t.fill();
    t.restore();
  }
  const g = t.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
  g.addColorStop(0, "#fff6a8");
  g.addColorStop(1, "#f2a516");
  t.fillStyle = g;
  t.beginPath();
  t.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  t.fill();
  t.restore();
}

// light: the person stays themselves, with only a glow and drifting spores around them (the
// painted portrait from Gemini is the real transformation). Without it, the full green filter.
// backdrop(ctx, W, H), if given, is drawn behind the cut-out person instead of the dimmed room.
export async function createPlantFilter({ video, canvas, bodyPts, light = true, backdrop = null }) {
  const ctx = canvas.getContext("2d");
  const { FilesetResolver, ImageSegmenter } = await import(`${VISION}/vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${VISION}/wasm`);
  const segmenter = await ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
    runningMode: "VIDEO",
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  });

  // Work at a modest size: the mask and the person layer don't need full camera resolution.
  const work = { w: 640, h: 360 };
  const mask = document.createElement("canvas");
  const person = document.createElement("canvas");
  const glow = document.createElement("canvas");
  let maskData = null;
  let haveMask = false;
  const tile = leafTile();
  let pattern = null;
  let lastTs = -1;

  // Each flower in the crown keeps its own look so the crown doesn't flicker.
  const crown = Array.from({ length: 11 }, (_, i) => ({
    a: lerp(-2.75, -0.39, i / 10) + rand(-0.06, 0.06),
    r: rand(0.22, 0.36),
    lift: rand(0.8, 1.05),
    color: FLOWER_COLORS[i % FLOWER_COLORS.length],
    rot: rand(0, Math.PI),
    delay: rand(0, 0.9),
  }));
  const spores = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0.4, 1), p: Math.random() * 10 }));
  let grow = 0;   // 0..1, how far the vines and flowers have grown on the person in view
  const smooth = {};

  function sizeTo(vw, vh) {
    const k = Math.min(1, 640 / vw);
    work.w = Math.round(vw * k);
    work.h = Math.round(vh * k);
    for (const c of [mask, person, glow]) { c.width = work.w; c.height = work.h; }
    maskData = mask.getContext("2d").createImageData(work.w, work.h);
  }

  function segment() {
    if (video.readyState < 2) return;
    const ts = performance.now();
    // About 15 cut-outs a second is plenty for the mirror, and leaves the GPU to the hand
    // model, which has to read the thumbs-up on this screen.
    if (ts - lastTs < 66) return;
    lastTs = ts;
    segmenter.segmentForVideo(video, ts, (result) => {
      const m = result.confidenceMasks && result.confidenceMasks[0];
      if (!m) return;
      const src = m.getAsFloat32Array();
      const mw = m.width;
      const mh = m.height;
      if (!maskData) return;
      const out = maskData.data;
      // Nearest-neighbour from the mask's size to the work size, with a soft edge.
      for (let y = 0; y < work.h; y++) {
        const sy = Math.min(mh - 1, Math.floor((y / work.h) * mh)) * mw;
        for (let x = 0; x < work.w; x++) {
          const v = src[sy + Math.min(mw - 1, Math.floor((x / work.w) * mw))];
          const a = v < 0.35 ? 0 : v > 0.75 ? 255 : ((v - 0.35) / 0.4) * 255;
          const i = (y * work.w + x) * 4;
          out[i] = out[i + 1] = out[i + 2] = 255;
          out[i + 3] = a;
        }
      }
      mask.getContext("2d").putImageData(maskData, 0, 0);
      haveMask = true;
    });
  }

  // Screen placement of the (mirrored) camera picture: it fills the screen, and (like the
  // hat sizer) follows the visitor's face so it sits in the middle of the window wherever
  // they stand. The picture slides toward that spot, easing, and zooms in a little (MAX_ZOOM) so its
  // edges never come into view. With nobody there it drifts back to the plain centred view.
  const follow = { u: 0.5, v: 0.4, on: 0, zoom: 1 };
  const MAX_ZOOM = 1.15;   // little zoom, so the picture keeps the visitor's hands in view
  // Where the face goes, as a share of the screen height: high, so the hands are still on
  // screen held low (people raised them to see their thumbs-up when it was lower).
  const SPOT = 0.27;
  function fit(W, H, dt = 0) {
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const base = Math.max(W / vw, H / vh);
    const pts = bodyPts();
    const le = pts?.left_eye, re = pts?.right_eye, nose = pts?.nose;
    const head = le && re ? { u: (le.u + re.u) / 2, v: (le.v + re.v) / 2 } : nose;
    const k = Math.min(1, dt * 3);
    follow.on += ((head ? 1 : 0) - follow.on) * k;
    let zoomWant = 1;
    if (head) {
      follow.u += (head.u - follow.u) * k;
      follow.v += (head.v - follow.v) * k;
      // How far the face is from the spot in the plain view, and the zoom that slide needs
      // so no edge of the picture shows.
      const bw = vw * base, bh = vh * base;
      const sx = Math.abs(W / 2 - ((W - bw) / 2 + head.u * bw));
      const sy = Math.abs(H * SPOT - ((H - bh) / 2 + head.v * bh));
      zoomWant = Math.min(MAX_ZOOM, Math.max(1, (W + 2 * sx) / bw, (H + 2 * sy) / bh));
    }
    follow.zoom += (zoomWant - follow.zoom) * k;
    const w = vw * base * follow.zoom, h = vh * base * follow.zoom;
    // Centred, then slid (by how sure we are someone's there) to put the face on the spot.
    let x = (W - w) / 2, y = (H - h) / 2;
    x += follow.on * (W / 2 - (x + follow.u * w));
    y += follow.on * (H * SPOT - (y + follow.v * h));
    x = Math.min(0, Math.max(W - w, x));
    y = Math.min(0, Math.max(H - h, y));
    return { x, y, w, h, vw, vh };
  }

  function point(name, f) {
    const pts = bodyPts();
    const p = pts && pts[name];
    if (!p) { delete smooth[name]; return null; }
    const target = { x: f.x + p.u * f.w, y: f.y + p.v * f.h };
    const s = smooth[name];
    if (!s) { smooth[name] = target; return target; }
    s.x += (target.x - s.x) * 0.45;
    s.y += (target.y - s.y) * 0.45;
    return s;
  }

  function drawVine(a, b, c, k, unit, time, side) {
    if (!a || !b || k <= 0) return;
    const pts = c ? [a, b, c] : [a, b];
    // Sample along the limb, wiggling sideways.
    const path = [];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (pts.length - 1);
      const seg = Math.min(pts.length - 2, Math.floor(u));
      const f = u - seg;
      const p0 = pts[seg];
      const p1 = pts[seg + 1];
      const x = lerp(p0.x, p1.x, f);
      const y = lerp(p0.y, p1.y, f);
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const w = Math.sin(i * 0.9 + time * 1.5 + side) * unit * 0.06;
      path.push({ x: x + (-dy / len) * w, y: y + (dx / len) * w, ang: Math.atan2(dy, dx) });
    }
    const upto = Math.max(1, Math.floor(path.length * k));
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2c6b2a";
    ctx.lineWidth = Math.max(2, unit * 0.035);
    ctx.beginPath();
    path.slice(0, upto).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    for (let i = 2; i < upto; i += 2) {
      const p = path[i];
      const flip = i % 4 === 0 ? 1 : -1;
      leaf(ctx, p.x, p.y, unit * (0.12 + 0.05 * (((i * 37) % 10) / 10)), p.ang + flip * 1.0 + Math.sin(time + i) * 0.1, i % 6 === 0 ? "#6dbb4f" : "#3f8f3a");
      if (i % 8 === 4) flower(ctx, p.x, p.y, unit * 0.07, FLOWER_COLORS[i % FLOWER_COLORS.length], i, 1);
    }
    ctx.restore();
  }

  // Draw one frame. dt in seconds, W and H in CSS pixels (the canvas is already scaled for dpr).
  function draw(dt, W, H, time) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw) { if (backdrop) backdrop(ctx, W, H); return; }
    if (!maskData || Math.abs(work.w / work.h - vw / vh) > 0.01) sizeTo(vw, vh);
    segment();
    const f = fit(W, H, dt);

    // The world behind: a drawn view (the ITP window), or the room, dark, soft and green.
    // The view is always drawn; the visitor appears in it once the cut-out is ready.
    if (backdrop) backdrop(ctx, W, H);
    else {
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.filter = "brightness(0.38) saturate(0.5) blur(6px)";
    ctx.drawImage(video, W - f.x - f.w, f.y, f.w, f.h);
    ctx.filter = "none";
    ctx.restore();
    const bg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.1, W / 2, H * 0.55, H * 0.95);
    bg.addColorStop(0, "rgba(16,60,30,0.15)");
    bg.addColorStop(1, "rgba(4,22,12,0.85)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    }

    const someone = !!bodyPts();
    grow = Math.max(0, Math.min(1, grow + (someone ? dt / 2.2 : -dt / 0.8)));

    if (haveMask) {
      // The person: their own picture, recoloured green with leaves woven in, cut out by the mask.
      const p = person.getContext("2d");
      p.globalCompositeOperation = "source-over";
      p.globalAlpha = 1;
      p.drawImage(video, 0, 0, work.w, work.h);
      if (!light) {
      p.globalCompositeOperation = "color";
      p.globalAlpha = 0.55 + 0.25 * grow;
      p.fillStyle = "#3fae4f";
      p.fillRect(0, 0, work.w, work.h);
      p.globalCompositeOperation = "soft-light";
      p.globalAlpha = 0.35 + 0.45 * grow;
      pattern ||= p.createPattern(tile, "repeat");
      p.fillStyle = pattern;
      p.fillRect(0, 0, work.w, work.h);
      }
      p.globalCompositeOperation = "destination-in";
      p.globalAlpha = 1;
      p.drawImage(mask, 0, 0);

      // The glow around them.
      const g = glow.getContext("2d");
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, work.w, work.h);
      g.drawImage(mask, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = `rgba(150,255,140,${0.55 + 0.25 * Math.sin(time * 1.7)})`;
      g.fillRect(0, 0, work.w, work.h);

      ctx.save();
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      const x = W - f.x - f.w;
      ctx.filter = `blur(${Math.round(H * 0.025)}px)`;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(glow, x, f.y, f.w, f.h);
      ctx.filter = "none";
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(person, x, f.y, f.w, f.h);
      ctx.restore();
    }

    // Vines and a crown of flowers, placed on the body.
    const ls = point("left_shoulder", f);
    const rs = point("right_shoulder", f);
    if (!light && ls && rs && grow > 0) {
      const unit = Math.hypot(ls.x - rs.x, ls.y - rs.y);
      drawVine(ls, point("left_elbow", f), point("left_wrist", f), grow, unit, time, 0);
      drawVine(rs, point("right_elbow", f), point("right_wrist", f), grow, unit, time, 2);
      const le = point("left_eye", f);
      const re = point("right_eye", f);
      const nose = point("nose", f);
      const lear = point("left_ear", f);
      const rear = point("right_ear", f);
      const head = le && re ? { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 } : nose;
      if (head) {
        const headR = lear && rear ? Math.max(unit * 0.3, Math.hypot(lear.x - rear.x, lear.y - rear.y) * 0.75) : unit * 0.36;
        const cy = head.y - headR * 0.25;
        // Leaves behind, then the flowers.
        for (const fl of crown) {
          const k = Math.max(0, Math.min(1, (grow - fl.delay * 0.4) / 0.6));
          const x = head.x + Math.cos(fl.a) * headR * fl.lift;
          const y = cy + Math.sin(fl.a) * headR * fl.lift;
          leaf(ctx, x, y, headR * 0.5 * k, fl.a + 0.4, "#3f8f3a");
          leaf(ctx, x, y, headR * 0.45 * k, fl.a - 0.5, "#5aa84a");
        }
        for (const fl of crown) {
          const k = Math.max(0, Math.min(1, (grow - fl.delay * 0.4) / 0.6));
          const x = head.x + Math.cos(fl.a) * headR * fl.lift;
          const y = cy + Math.sin(fl.a) * headR * fl.lift;
          flower(ctx, x, y, headR * fl.r * k, fl.color, fl.rot + time * 0.1, k);
        }
      }
    }

    // Glowing spores drifting up.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const s of spores) {
      s.y -= dt * 0.03 * s.s;
      if (s.y < -0.02) { s.y = 1.02; s.x = Math.random(); }
      const x = (s.x + Math.sin(time * 0.5 + s.p) * 0.01) * W;
      const y = s.y * H;
      const r = 2 + s.s * 3;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
      gr.addColorStop(0, `rgba(210,255,170,${0.5 * s.s})`);
      gr.addColorStop(1, "rgba(210,255,170,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    }
    ctx.restore();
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

  return { draw, snapshot, rawFrame, close: () => segmenter.close() };
}
