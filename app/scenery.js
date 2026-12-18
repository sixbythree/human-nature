// The view behind each farm: sky colors, the far landscape, and the ground and grass colors.
// Each drawBack runs after the sky and clouds and before the field, and moves a little as you
// drag the view (parallax), so the far things feel far.

import { mix, rgba } from "./plants.js";

const wave = (x, a, b, c) => Math.sin(x * a + c) * 0.6 + Math.sin(x * b) * 0.25;

function ridge(ctx, W, hy, H, shift, height, a, b, phase, color, step = 10) {
  ctx.beginPath();
  ctx.moveTo(0, hy + 2);
  for (let x = 0; x <= W + step; x += step) {
    const wx = x / W + shift;
    ctx.lineTo(x, hy - H * height * (1 + wave(wx, a, b, phase)));
  }
  ctx.lineTo(W, hy + 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// A round-topped tree in the garden's style: a trunk and a few overlapping leafy blobs,
// ink-outlined. `far` trees are paler and drawn without outlines (they're in the haze).
function tree(ctx, x, base, h, seed, { leaf, trunk, far, sway }) {
  const r = h * 0.34;
  const ink = "#26301f";
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1, h * 0.035);
  ctx.strokeStyle = ink;
  // Trunk.
  ctx.beginPath();
  ctx.moveTo(x - h * 0.05, base);
  ctx.lineTo(x - h * 0.035, base - h * 0.5);
  ctx.lineTo(x + h * 0.035, base - h * 0.5);
  ctx.lineTo(x + h * 0.05, base);
  ctx.closePath();
  ctx.fillStyle = trunk;
  ctx.fill();
  if (!far) ctx.stroke();
  // Canopy: three or four blobs, slightly different per tree.
  const cy = base - h * 0.62;
  const blobs = [[0, -0.35, 1], [-0.55, 0.05, 0.75], [0.55, 0.05, 0.78], [0.05, 0.2, 0.85]];
  ctx.fillStyle = leaf;
  ctx.beginPath();
  for (const [bx, by, br] of blobs) {
    const k = 0.85 + 0.25 * Math.abs(Math.sin(seed * 3.1 + bx * 5));
    const px = x + bx * r + sway * by * r * 0.15;
    ctx.moveTo(px + r * br * k, cy + by * r);
    ctx.arc(px, cy + by * r, r * br * k, 0, Math.PI * 2);
  }
  ctx.fill();
  if (!far) ctx.stroke();
  // Cover the inner outlines so the canopy reads as one shape.
  if (!far) {
    ctx.beginPath();
    for (const [bx, by, br] of blobs) {
      const k = 0.85 + 0.25 * Math.abs(Math.sin(seed * 3.1 + bx * 5));
      const px = x + bx * r + sway * by * r * 0.15;
      ctx.moveTo(px + r * br * k - ctx.lineWidth, cy + by * r);
      ctx.arc(px, cy + by * r, r * br * k - ctx.lineWidth, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

// A row of trees along a ridge, scrolling with it. Gaps come from a fixed pattern, so the
// same trees are always in the same places.
function treeRow(ctx, { W, H, hy, camX, rain, time }, opts) {
  const { shift, spacing, size, height, a, b, phase, far, skip } = opts;
  const off = camX * shift * W;
  const n0 = Math.floor(off / spacing) - 2;
  for (let i = n0; i < n0 + W / spacing + 4; i++) {
    const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    if (r < skip) continue;
    const x = i * spacing - off + (r - 0.5) * spacing * 0.6;
    if (x < -spacing || x > W + spacing) continue;
    // Stand on the ridge line at that point.
    const wx = x / W + camX * shift;
    const base = hy - H * height * (1 + wave(wx, a, b, phase)) + H * 0.006;
    const h = H * size * (0.75 + 0.5 * r);
    const leaf = mix(far ? "#93ab84" : ["#5f8f4a", "#4f7f45", "#6c9a4e"][i & 1 ? 1 : (i % 3 === 0 ? 2 : 0)], "#66766a", rain * 0.5);
    const trunk = mix(far ? "#9a8f78" : "#7a5a3c", "#5f6460", rain * 0.4);
    tree(ctx, x, base, h, i, { leaf, trunk, far, sway: Math.sin(time * 1.2 + i) * (0.3 + rain) });
  }
}

// Downtown Brooklyn behind the show's garden, the same city seen from the ITP window on the
// opening screen: a pale row of far towers, then nearer buildings with windows (and the odd
// water tower), with a few street trees in front. Each building comes from a fixed pattern,
// so the skyline is the same every time and slides with the view.
const hash = (i, k = 0) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
function skylineRow(ctx, { W, H, hy, camX, rain }, { shift, spacing, minH, maxH, far }) {
  const ink = "#26301f";
  const off = camX * shift * W;
  const n0 = Math.floor(off / spacing) - 2;
  const stones = ["#cfc8b6", "#c6bfae", "#b9b4a5", "#d6cfbd", "#b8a08a", "#c9b9a3"];
  for (let i = n0; i < n0 + W / spacing + 4; i++) {
    const r = hash(i, far ? 3 : 1);
    const w = spacing * (0.62 + 0.36 * hash(i, 2));
    const x = i * spacing - off + (r - 0.5) * spacing * 0.3;
    if (x + w < -10 || x > W + 10) continue;
    const h = H * (minH + (maxH - minH) * r);
    const top = hy - h;
    if (far) {
      ctx.fillStyle = mix("#b9c3c3", "#8e989a", rain * 0.5);
      ctx.fillRect(x, top, w, h + 2);
      continue;
    }
    const lw = Math.max(1, H * 0.0022);
    ctx.fillStyle = mix(stones[Math.floor(hash(i, 4) * stones.length)], "#8f948d", rain * 0.45);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.fillRect(x, top, w, h + 2);
    ctx.strokeRect(x, top, w, h + 2);
    // Windows.
    const ww = Math.max(3, w * 0.09), wh = Math.max(4, H * 0.011);
    const gx = ww * 1.9, gy = wh * 1.9;
    ctx.fillStyle = mix("#9db2bd", "#6f7f88", rain * 0.5);
    ctx.lineWidth = Math.max(0.6, lw * 0.5);
    for (let wy = top + gy * 0.7; wy < hy - wh * 1.6; wy += gy) {
      for (let wx = x + gx * 0.45; wx < x + w - ww * 1.2; wx += gx) {
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }
    // A water tower on some roofs.
    if (hash(i, 5) < 0.28) {
      const tw = Math.min(w * 0.28, H * 0.03), th = tw * 1.1;
      const tx = x + w * (0.25 + 0.4 * hash(i, 6));
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(tx + tw * 0.15, top); ctx.lineTo(tx + tw * 0.15, top - th * 0.5);
      ctx.moveTo(tx + tw * 0.85, top); ctx.lineTo(tx + tw * 0.85, top - th * 0.5);
      ctx.stroke();
      ctx.fillStyle = mix("#8a6a45", "#6f6a60", rain * 0.4);
      ctx.fillRect(tx, top - th * 1.3, tw, th * 0.8);
      ctx.strokeRect(tx, top - th * 1.3, tw, th * 0.8);
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.08, top - th * 1.3); ctx.lineTo(tx + tw / 2, top - th * 1.75); ctx.lineTo(tx + tw * 1.08, top - th * 1.3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}
function brooklyn(ctx, env) {
  skylineRow(ctx, env, { shift: 0.18, spacing: env.W * 0.07, minH: 0.07, maxH: 0.2, far: true });
  skylineRow(ctx, env, { shift: 0.4, spacing: env.W * 0.1, minH: 0.05, maxH: 0.13, far: false });
  treeRow(ctx, env, { shift: 0.55, spacing: env.W * 0.13, size: 0.075, height: 0, a: 1, b: 1, phase: 0, far: false, skip: 0.45 });
}

function meadow(ctx, env) {
  // The Winter Show's garden is in Brooklyn; the classic game keeps its hills.
  if (document.body.dataset.show === "true") return brooklyn(ctx, env);
  const { W, H, hy, camX, rain } = env;
  ridge(ctx, W, hy, H, camX * 0.2, 0.035, 5, 13, 0, mix("#a7b8a2", "#6f7d72", rain * 0.5));
  treeRow(ctx, env, { shift: 0.2, spacing: W * 0.11, size: 0.045, height: 0.035, a: 5, b: 13, phase: 0, far: true, skip: 0.45 });
  ridge(ctx, W, hy, H, camX * 0.44, 0.05, 8, 13, 1, mix("#8aa37a", "#6f7d72", rain * 0.5));
  treeRow(ctx, env, { shift: 0.44, spacing: W * 0.16, size: 0.085, height: 0.05, a: 8, b: 13, phase: 1, far: false, skip: 0.5 });
}

function seaside(ctx, { W, H, hy, camX, rain, time, sun }) {
  // The sea, all the way to the horizon line.
  const seaTop = hy - H * 0.07;
  const g = ctx.createLinearGradient(0, seaTop, 0, hy);
  g.addColorStop(0, mix(mix("#7fa9c4", "#4f97c9", sun), "#6e7f8a", rain * 0.6));
  g.addColorStop(1, mix(mix("#5d8fae", "#2f7fb8", sun), "#566873", rain * 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(0, seaTop, W, hy - seaTop + 2);
  // Glints on the water.
  ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.35 * sun})`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 40; i++) {
    const x = ((i * 97.3 + time * 6 - camX * W * 0.06) % (W + 40) + W + 40) % (W + 40) - 20;
    const y = seaTop + ((i * 37) % 100) / 100 * (hy - seaTop);
    const len = 6 + (i % 5) * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  // Cliffs on the left, with a lighthouse.
  const off = W * 0.4 - (camX - 1.5) * W * 0.3;
  ctx.beginPath();
  ctx.moveTo(off - W * 0.6, hy + 2);
  ctx.lineTo(off - W * 0.6, hy - H * 0.11);
  ctx.quadraticCurveTo(off - W * 0.25, hy - H * 0.13, off - W * 0.12, hy - H * 0.09);
  ctx.quadraticCurveTo(off - W * 0.04, hy - H * 0.05, off, hy + 2);
  ctx.closePath();
  ctx.fillStyle = mix("#9aa58a", "#6f776c", rain * 0.5);
  ctx.fill();
  const lx = off - W * 0.3;
  const ly = hy - H * 0.125;
  const lw = Math.max(8, W * 0.012);
  const lh = H * 0.1;
  ctx.fillStyle = "#f4f1ea";
  ctx.beginPath();
  ctx.moveTo(lx - lw * 0.6, ly);
  ctx.lineTo(lx + lw * 0.6, ly);
  ctx.lineTo(lx + lw * 0.42, ly - lh);
  ctx.lineTo(lx - lw * 0.42, ly - lh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c8553d";
  for (let i = 0; i < 3; i++) ctx.fillRect(lx - lw * 0.5, ly - lh * (0.2 + i * 0.28), lw, lh * 0.1);
  ctx.fillStyle = "#3d4a52";
  ctx.fillRect(lx - lw * 0.55, ly - lh - lw * 0.9, lw * 1.1, lw * 0.9);
  ctx.beginPath();
  ctx.arc(lx, ly - lh - lw * 0.45, lw * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,226,140,${0.6 + 0.4 * (1 - sun)})`;
  ctx.fill();
}

function valley(ctx, { W, H, hy, camX, rain }) {
  // Two ranges of peaks with snow caps, then a row of pines.
  for (let layer = 0; layer < 2; layer++) {
    const shift = camX * (0.12 + layer * 0.14) * W;
    const base = layer ? "#7f8fa3" : "#a3afc0";
    const peakH = H * (layer ? 0.2 : 0.27);
    const spacing = W * (layer ? 0.22 : 0.3);
    for (let i = -2; i < W / spacing + 3; i++) {
      const cx = i * spacing - (shift % spacing) + (layer ? spacing * 0.5 : 0);
      const h = peakH * (0.7 + 0.3 * Math.abs(Math.sin(i * 1.7 + layer)));
      const half = spacing * 0.75;
      ctx.beginPath();
      ctx.moveTo(cx - half, hy + 2);
      ctx.lineTo(cx, hy - h);
      ctx.lineTo(cx + half, hy + 2);
      ctx.closePath();
      ctx.fillStyle = mix(base, "#6c7480", rain * 0.5);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - half * 0.28, hy - h * 0.72);
      ctx.lineTo(cx, hy - h);
      ctx.lineTo(cx + half * 0.28, hy - h * 0.72);
      ctx.lineTo(cx + half * 0.12, hy - h * 0.76);
      ctx.lineTo(cx, hy - h * 0.7);
      ctx.lineTo(cx - half * 0.12, hy - h * 0.76);
      ctx.closePath();
      ctx.fillStyle = "#f7f8fa";
      ctx.fill();
    }
  }
  const shift = camX * W * 0.4;
  ctx.fillStyle = mix("#3f5f46", "#3a4a40", rain * 0.4);
  for (let i = -2; i < W / 18 + 2; i++) {
    const x = i * 18 - (shift % 18);
    const h = H * (0.03 + 0.02 * Math.abs(Math.sin(i * 2.3)));
    ctx.beginPath();
    ctx.moveTo(x - h * 0.3, hy + 2);
    ctx.lineTo(x, hy - h);
    ctx.lineTo(x + h * 0.3, hy + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function lake(ctx, { W, H, hy, camX, rain, sun, time, skyBottom }) {
  const lakeTop = hy - H * 0.045;
  // Hills beyond the lake, then their reflection in it.
  const hillY = lakeTop;
  const hill = (x) => H * 0.06 * (1 + wave(x / W + camX * 0.2, 4, 11, 2));
  ctx.beginPath();
  ctx.moveTo(0, hillY);
  for (let x = 0; x <= W + 10; x += 10) ctx.lineTo(x, hillY - hill(x));
  ctx.lineTo(W, hillY);
  ctx.closePath();
  ctx.fillStyle = mix("#7c9a7a", "#66736a", rain * 0.5);
  ctx.fill();
  const g = ctx.createLinearGradient(0, lakeTop, 0, hy);
  g.addColorStop(0, mix(skyBottom, "#7fa6b8", 0.5));
  g.addColorStop(1, mix("#6d9ab0", "#5f7d8a", rain * 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(0, lakeTop, W, hy - lakeTop + 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, lakeTop, W, hy - lakeTop + 2);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(0, lakeTop);
  for (let x = 0; x <= W + 10; x += 10) ctx.lineTo(x, lakeTop + hill(x) * 0.6 + Math.sin(x * 0.05 + time) * 1.2);
  ctx.lineTo(W, lakeTop);
  ctx.closePath();
  ctx.fillStyle = "#5c7a5c";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = `rgba(255,255,255,${0.2 + 0.3 * sun})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    const x = ((i * 131.7 - camX * W * 0.08) % W + W) % W;
    const y = lakeTop + 4 + ((i * 29) % 100) / 100 * (hy - lakeTop - 6);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14, y);
    ctx.stroke();
  }
}

function palm(ctx, x, base, h, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, h * 0.05);
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.quadraticCurveTo(x + h * 0.12, base - h * 0.5, x + h * 0.05, base - h);
  ctx.stroke();
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    ctx.beginPath();
    ctx.ellipse(x + h * 0.05 + Math.cos(a) * h * 0.22, base - h + Math.sin(a) * h * 0.1 + h * 0.06, h * 0.25, h * 0.05, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function oasis(ctx, { W, H, hy, camX, rain }) {
  ridge(ctx, W, hy, H, camX * 0.15, 0.04, 3, 9, 0.5, mix("#e6c48d", "#a99a80", rain * 0.5), 8);
  ridge(ctx, W, hy, H, camX * 0.35, 0.028, 5, 12, 2.2, mix("#d8ab6e", "#a08c70", rain * 0.5), 8);
  // The pool and its palms.
  const cx = W * 0.6 - (camX - 1.5) * W * 0.35;
  const poolY = hy - 3;
  ctx.beginPath();
  ctx.ellipse(cx, poolY, W * 0.09, H * 0.012, 0, 0, Math.PI * 2);
  ctx.fillStyle = mix("#4fa3b8", "#5d7f88", rain * 0.5);
  ctx.fill();
  const c = mix("#4e6b3a", "#47553f", rain * 0.4);
  palm(ctx, cx - W * 0.07, poolY, H * 0.11, c);
  palm(ctx, cx + W * 0.05, poolY, H * 0.085, c);
  palm(ctx, cx + W * 0.1, poolY, H * 0.13, c);
}

export const SCENES = {
  meadow: {
    sky: { restTop: "#b8c2c9", restBottom: "#e4e3da", sunTop: "#7fb6e6", sunBottom: "#fbe7b8" },
    ground: { far: "#a9bd7d", near: "#6b8f45", dryFar: "#c9c07d", dryNear: "#a08f55" },
    grass: ["#4f7a35", "#86a64a"],
    drawBack: meadow,
  },
  seaside: {
    sky: { restTop: "#b3c4d0", restBottom: "#e6ebea", sunTop: "#6fb3ea", sunBottom: "#f6eac4" },
    ground: { far: "#9fbf86", near: "#5f8f4c", dryFar: "#c2bf86", dryNear: "#9a8d5a" },
    grass: ["#4c7a40", "#88ad58"],
    drawBack: seaside,
  },
  valley: {
    sky: { restTop: "#aebbc9", restBottom: "#e2e5ea", sunTop: "#73aee8", sunBottom: "#eaf1f8" },
    ground: { far: "#92b07a", near: "#557f43", dryFar: "#b8b884", dryNear: "#8e8656" },
    grass: ["#3f6c34", "#6f9a48"],
    drawBack: valley,
  },
  lake: {
    sky: { restTop: "#b6c3cb", restBottom: "#e3e7e2", sunTop: "#82bbe8", sunBottom: "#f8e9c2" },
    ground: { far: "#a3c184", near: "#5c8d46", dryFar: "#c4c286", dryNear: "#9c905a" },
    grass: ["#447a3a", "#7faa4e"],
    drawBack: lake,
  },
  oasis: {
    sky: { restTop: "#c9c4b9", restBottom: "#efe3cc", sunTop: "#7ab0dc", sunBottom: "#ffe2a8" },
    ground: { far: "#e3c993", near: "#c9a56a", dryFar: "#ead6a6", dryNear: "#d1b07a" },
    grass: ["#8a9a4a", "#b7b25e"],
    drawBack: oasis,
  },
};

export const sceneFor = (id) => SCENES[id] || SCENES.meadow;
export { rgba };
