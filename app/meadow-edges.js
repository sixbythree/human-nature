// What's past the Meadow's side fences in the everyday game (the ITP garden has 370 Jay St and
// the street there instead): a cottage on the left, a duck pond on the right, wildflowers around both.
import { mix } from "./plants.js";

const INK = "#26301f";
const POND = { x: 3.4, z: 0.5, rx: 0.25, rz: 0.15 };
const COTTAGE_X = -0.5;
const rand = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const PETALS = ["#e47fae", "#f2c84b", "#fdfcf6", "#8a6cc9", "#e8602a"];
const flowers = Array.from({ length: 90 }, (_, i) => {
  const left = i % 2 === 0;
  return { x: left ? -0.12 - rand(i) * 0.95 : 3.12 + rand(i) * 1.1, z: 0.06 + rand(i + 200) * 0.92, color: PETALS[Math.floor(rand(i + 400) * PETALS.length)], size: 0.7 + rand(i + 600) * 0.6 };
})
  // Not in the water, nor on the cottage's path.
  .filter((f) => Math.hypot((f.x - POND.x) / (POND.rx * 1.2), (f.z - POND.z) / (POND.rz * 1.3)) > 1)
  .filter((f) => Math.abs(f.x - COTTAGE_X) > 0.09)
  .sort((a, b) => a.z - b.z);

export function drawMeadowEdges({ ctx, project, env, W, H }) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (project(-0.05, 0).x > 0) cottage(ctx, project, env, H);
  if (project(POND.x - POND.rx, POND.z).x < W) pond(ctx, project, env);
  for (const f of flowers) {
    const p = project(f.x, f.z);
    if (p.x < -20 || p.x > W + 20) continue;
    flower(ctx, p, f, env);
  }
  ctx.restore();
}

function flower(ctx, p, f, env) {
  const h = p.unit * 0.13 * f.size;
  const x = p.x + Math.sin(env.time * 1.4 + f.x * 9) * h * 0.12 * (0.5 + (env.wind || 0));
  const y = p.y - h;
  const r = h * 0.17;
  ctx.strokeStyle = "#4f7a3a";
  ctx.lineWidth = Math.max(1, h * 0.06);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x, y + h * 0.4, x, y); ctx.stroke();
  // One outline for all the petals, then the petals on top.
  for (const [color, grow] of [[INK, Math.max(1, r * 0.25)], [f.color, 0]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      ctx.moveTo(px + r * 0.72 + grow, py);
      ctx.arc(px, py, r * 0.72 + grow, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.fillStyle = f.color === "#f2c84b" ? "#8a5a2a" : "#f2c84b";
  ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, Math.PI * 2); ctx.fill();
}

function cottage(ctx, project, env, H) {
  const rain = env.rain;
  const l = project(COTTAGE_X - 0.27, 0), r = project(COTTAGE_X + 0.27, 0);
  const w = r.x - l.x, x = l.x, base = l.y + 2;
  const h = Math.min(w * 0.42, H * 0.17), roof = h * 0.95;
  const cx = x + w / 2;
  const lw = Math.max(1.5, w * 0.012);
  // A dirt path from the door toward you.
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) { const z = i / 12; const p = project(COTTAGE_X - 0.035 + Math.sin(z * 4) * 0.05, z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
  for (let i = 12; i >= 0; i--) { const z = i / 12; const p = project(COTTAGE_X + 0.035 + Math.sin(z * 4) * 0.05, z); ctx.lineTo(p.x, p.y); }
  ctx.closePath();
  ctx.fillStyle = mix("#d9c08f", "#9c8d6e", rain * 0.6);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  const box = (bx, by, bw, bh, fill) => { ctx.fillStyle = fill; ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh); };
  // Chimney, with a little smoke.
  const chx = x + w * 0.7, chw = w * 0.085, chy = base - h - roof * 0.95;
  for (let i = 0; i < 4; i++) {
    const k = (env.time * 0.12 + i / 4) % 1;
    ctx.fillStyle = `rgba(253,252,246,${0.55 * (1 - k)})`;
    ctx.beginPath();
    ctx.arc(chx + chw / 2 + Math.sin(k * 5 + i) * w * 0.02 + k * w * 0.1, chy - k * h * 0.9, w * (0.018 + 0.035 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  box(chx, chy, chw, roof * 0.9, mix("#b8694a", "#80574a", rain * 0.4));
  box(x + w * 0.06, base - h, w * 0.88, h, mix("#f6ecd2", "#bdb6a2", rain * 0.45));
  // Roof.
  ctx.beginPath();
  ctx.moveTo(x - w * 0.02, base - h * 0.94);
  ctx.lineTo(x + w * 0.17, base - h - roof * 0.78);
  ctx.lineTo(x + w * 0.83, base - h - roof * 0.78);
  ctx.lineTo(x + w * 1.02, base - h * 0.94);
  ctx.closePath();
  ctx.fillStyle = mix("#c8553d", "#8a5147", rain * 0.4);
  ctx.fill(); ctx.stroke();
  // Door with a round top, on the path.
  const dw = w * 0.15, dh = h * 0.66;
  ctx.beginPath();
  ctx.moveTo(cx - dw / 2, base);
  ctx.lineTo(cx - dw / 2, base - dh + dw / 2);
  ctx.arc(cx, base - dh + dw / 2, dw / 2, Math.PI, 0);
  ctx.lineTo(cx + dw / 2, base);
  ctx.closePath();
  ctx.fillStyle = "#3f7a6b";
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f2c84b";
  ctx.beginPath(); ctx.arc(cx + dw * 0.28, base - dh * 0.42, dw * 0.08, 0, Math.PI * 2); ctx.fill();
  // Windows (lit when it rains), each with a flower box.
  const ww = w * 0.17, wh = h * 0.38, wy = base - h * 0.76;
  for (const wx of [x + w * 0.15, x + w * 0.68]) {
    box(wx, wy, ww, wh, mix("#a9cbd8", "#ffd27a", rain));
    ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
    box(wx - ww * 0.06, wy + wh, ww * 1.12, h * 0.09, "#b88a5a");
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = PETALS[i % 3];
      ctx.beginPath(); ctx.arc(wx + ww * (0.1 + i * 0.2), wy + wh - h * 0.02, h * 0.05, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function pond(ctx, project, env) {
  const { rain, sun, time } = env;
  const at = (a, k = 1) => project(POND.x + Math.cos(a) * POND.rx * k, POND.z + Math.sin(a) * POND.rz * k);
  const ring = (k) => {
    ctx.beginPath();
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; const p = at(a, k * (1 + 0.05 * Math.sin(a * 3 + 1))); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
    ctx.closePath();
  };
  const u = project(POND.x, POND.z).unit;
  ring(1.12); ctx.fillStyle = mix("#d9c08f", "#9c8d6e", rain * 0.6); ctx.fill();
  ring(1);
  ctx.fillStyle = mix(mix("#7fb4c9", "#69b7de", sun), "#64808c", rain * 0.7);
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, u * 0.01); ctx.stroke();
  const oval = (p, rx, ry) => { ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); };
  // Ripples: a few slow ones, more in the rain.
  const n = rain > 0.3 ? 9 : 3;
  for (let i = 0; i < n; i++) {
    const t = time * (rain > 0.3 ? 0.9 : 0.25) + i * 0.37;
    const k = t % 1, seed = Math.floor(t) * 7 + i * 31;
    const p = at(rand(seed) * Math.PI * 2, 0.75 * Math.sqrt(rand(seed + 5)));
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`;
    ctx.lineWidth = Math.max(1, u * 0.007);
    oval(p, u * 0.12 * k + 1, u * 0.035 * k + 0.5); ctx.stroke();
  }
  // Lily pads.
  ctx.strokeStyle = INK;
  for (const [a, k, bloom] of [[0.5, 0.7, true], [0.95, 0.62, false], [3.6, 0.72, true], [4.1, 0.6, false]]) {
    const p = at(a, k), r = p.unit * 0.06;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0.3, Math.PI * 2 - 0.1);
    ctx.lineTo(p.x, p.y); ctx.closePath();
    ctx.fillStyle = "#5f9a4a"; ctx.fill();
    ctx.lineWidth = Math.max(1, u * 0.006); ctx.stroke();
    if (bloom) { ctx.fillStyle = "#f6a8d4"; oval({ x: p.x - r * 0.2, y: p.y - r * 0.25 }, r * 0.32, r * 0.24); ctx.fill(); ctx.stroke(); }
  }
  // Two ducks paddling slow circles.
  const ducks = [0, 1].map((i) => { const a = time * 0.09 + i * 0.7; return { p: at(a, 0.42 + i * 0.08), dir: Math.sin(a) > 0 ? -1 : 1, i }; });
  ducks.sort((a, b) => a.p.y - b.p.y);
  for (const { p, dir, i } of ducks) {
    const s = p.unit * 0.075;
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(time * 1.6 + i) * s * 0.06);
    ctx.scale(dir, 1);
    ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.strokeStyle = INK;
    ctx.fillStyle = i ? "#fdfcf6" : "#c9a06a";
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.55); ctx.quadraticCurveTo(-s * 0.8, s * 0.15, 0, s * 0.12); ctx.quadraticCurveTo(s * 0.9, s * 0.1, s * 0.7, -s * 0.5); ctx.quadraticCurveTo(0, -s * 0.35, -s, -s * 0.55);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f08a3c";
    ctx.beginPath(); ctx.moveTo(s * 0.95, -s * 0.95); ctx.lineTo(s * 1.4, -s * 0.78); ctx.lineTo(s * 0.95, -s * 0.68); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = i ? "#fdfcf6" : "#3f7a4b";
    ctx.beginPath(); ctx.arc(s * 0.68, -s * 0.85, s * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(s * 0.8, -s * 0.92, s * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Reeds along the far bank.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.12 + 0.4 * rand(i + 50)) + (i % 3 === 0 ? 0.9 : 0);
    const p = at(a, 1.03), h = p.unit * (0.24 + 0.14 * rand(i + 70));
    const tip = p.x + Math.sin(time * 1.2 + i) * h * 0.05 + (rand(i + 90) - 0.5) * h * 0.25;
    ctx.strokeStyle = "#5b7a3a"; ctx.lineWidth = Math.max(1.2, h * 0.035);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x, p.y - h * 0.5, tip, p.y - h); ctx.stroke();
    ctx.strokeStyle = "#7a4f2a"; ctx.lineWidth = Math.max(2.5, h * 0.09);
    ctx.beginPath(); ctx.moveTo(tip, p.y - h * 0.98); ctx.lineTo(tip, p.y - h * 0.8); ctx.stroke();
  }
}
