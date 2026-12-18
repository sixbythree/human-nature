// The view out of the ITP floor's window on the opening screen: Brooklyn rooftops and, below
// them, the garden. The opening mirror draws the visitor (cut out of the camera picture) over
// it, and the room (ceiling, window frames, junk shelf, worktable) sits on top in the page.
// Drawn once as an SVG picture, then scaled to cover the screen each frame.

const INK = "#26301f";

function plant(x, y, s, fruit) {
  return `<path d="M${x} ${y} C${x - 4} ${y - 40 * s} ${x + 6} ${y - 80 * s} ${x} ${y - 110 * s}" stroke="#3f7d3a" stroke-width="${5 * s}" fill="none"/>` +
    `<ellipse cx="${x - 18 * s}" cy="${y - 50 * s}" rx="${18 * s}" ry="${9 * s}" fill="#5f9a4a" stroke="${INK}" stroke-width="2.5" transform="rotate(-25 ${x - 18 * s} ${y - 50 * s})"/>` +
    `<ellipse cx="${x + 18 * s}" cy="${y - 78 * s}" rx="${18 * s}" ry="${9 * s}" fill="#5f9a4a" stroke="${INK}" stroke-width="2.5" transform="rotate(25 ${x + 18 * s} ${y - 78 * s})"/>` +
    `<circle cx="${x + 10 * s}" cy="${y - 40 * s}" r="${9 * s}" fill="${fruit}" stroke="${INK}" stroke-width="2.5"/>`;
}
// A tree in the game's own style (scenery.js): a tapered trunk and a canopy of overlapping
// leafy blobs, outlined once as a single shape, with a darker underside and a few highlights.
function tree(x, base, h, seed, leaf = "#5f8f4a") {
  const r = h * 0.34;
  const lw = Math.max(2, h * 0.03);
  const cy = base - h * 0.62;
  const blobs = [[0, -0.35, 1], [-0.55, 0.05, 0.75], [0.55, 0.05, 0.78], [0.05, 0.2, 0.85], [-0.3, -0.15, 0.7], [0.32, -0.12, 0.68]];
  const circles = blobs.map(([bx, by, br], i) => {
    const k = 0.85 + 0.25 * Math.abs(Math.sin(seed * 3.1 + bx * 5 + i));
    return { cx: x + bx * r, cy: cy + by * r, rr: r * br * k };
  });
  let s = `<path d="M${x - h * 0.05} ${base} L${x - h * 0.035} ${base - h * 0.55} L${x + h * 0.035} ${base - h * 0.55} L${x + h * 0.05} ${base} Z" fill="#7a5a3c" stroke="${INK}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  s += `<path d="M${x} ${base - h * 0.42} l${-h * 0.09} ${-h * 0.1} M${x} ${base - h * 0.48} l${h * 0.08} ${-h * 0.09}" stroke="#7a5a3c" stroke-width="${lw * 1.3}" stroke-linecap="round"/>`;
  // Outline: every blob stroked, then every blob filled on top, so only the outer edge shows.
  for (const c of circles) s += `<circle cx="${c.cx}" cy="${c.cy}" r="${c.rr}" fill="${leaf}" stroke="${INK}" stroke-width="${lw * 2}"/>`;
  for (const c of circles) s += `<circle cx="${c.cx}" cy="${c.cy}" r="${c.rr}" fill="${leaf}"/>`;
  // Shade under the canopy, and light on top.
  s += `<ellipse cx="${x}" cy="${cy + r * 0.45}" rx="${r * 0.9}" ry="${r * 0.32}" fill="rgb(38 48 31 / 18%)"/>`;
  for (const [dx, dy, rr] of [[-0.2, -0.55, 0.22], [0.25, -0.35, 0.16], [-0.5, -0.1, 0.13]])
    s += `<circle cx="${x + dx * r}" cy="${cy + dy * r}" r="${rr * r}" fill="rgb(255 255 220 / 22%)"/>`;
  return s;
}

function viewSvg() {
  const hz = 430;
  const roofs = [[0, 250, 170, "#c9c2b0"], [170, 300, 130, "#b9b4a5"], [470, 235, 120, "#cfc8b6"], [590, 290, 170, "#bdb7a6"],
    [960, 262, 140, "#c6bfae"], [1100, 312, 130, "#b5b0a2"], [1400, 240, 200, "#cbc4b2"]];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">` +
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0ea"/><stop offset="1" stop-color="#eef2ea"/></linearGradient></defs>` +
    `<rect width="1600" height="900" fill="url(#sky)"/>` +
    `<ellipse cx="360" cy="230" rx="150" ry="40" fill="#fff" stroke="${INK}" stroke-width="3"/>` +
    `<ellipse cx="1130" cy="262" rx="190" ry="48" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
  for (const [x, y, w, c] of roofs) {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hz - y}" fill="${c}" stroke="${INK}" stroke-width="3"/>`;
    for (let wy = y + 22; wy < hz - 20; wy += 34) for (let wx = x + 16; wx < x + w - 22; wx += 30)
      s += `<rect x="${wx}" y="${wy}" width="14" height="18" fill="#9db2bd" stroke="${INK}" stroke-width="1.2"/>`;
  }
  s += `<path d="M0 ${hz} Q 400 ${hz - 50} 800 ${hz - 10} T 1600 ${hz - 30} L 1600 900 L 0 900 Z" fill="#9bb882" stroke="${INK}" stroke-width="4"/>` +
    `<rect x="0" y="${hz + 10}" width="1600" height="${890 - hz}" fill="#a9c78a"/>` +
    `<rect x="0" y="${hz}" width="1600" height="8" fill="#a57a4f" stroke="${INK}" stroke-width="2"/>` +
    `<rect x="0" y="${hz + 26}" width="1600" height="8" fill="#a57a4f" stroke="${INK}" stroke-width="2"/>`;
  for (let px = 20; px < 1600; px += 90) s += `<rect x="${px}" y="${hz - 14}" width="10" height="62" fill="#b88a5a" stroke="${INK}" stroke-width="2"/>`;
  s += tree(440, hz + 30, 170, 1, "#5f8f4a") + tree(560, hz + 20, 120, 2, "#6c9a4e") + tree(980, hz + 25, 140, 3, "#4f7f45") + tree(1210, hz + 35, 190, 4, "#5f8f4a");
  s += `<ellipse cx="300" cy="${hz + 250}" rx="230" ry="66" fill="#8d6a45" stroke="#6f5233" stroke-width="3" stroke-dasharray="10 8"/>`;
  s += `<ellipse cx="1330" cy="${hz + 240}" rx="210" ry="60" fill="#8d6a45" stroke="#6f5233" stroke-width="3" stroke-dasharray="10 8"/>`;
  const fruits = ["#e0503e", "#f2a33a", "#7b4fa0"];
  [200, 290, 380, 1240, 1330, 1420].forEach((x, i) => { s += plant(x, hz + 260 + (i % 2) * 24, 1.2, fruits[i % 3]); });
  return s + `</svg>`;
}

let img = null;
function picture() {
  if (img) return img;
  img = new Image();
  img.src = URL.createObjectURL(new Blob([viewSvg()], { type: "image/svg+xml" }));
  return img;
}

// Draw the view to cover W×H, the way the room overlay (viewBox 1600×900, slice) is fitted.
export function drawWindowView(ctx, W, H) {
  const im = picture();
  if (!im.complete || !im.naturalWidth) { ctx.fillStyle = "#dfe8e4"; ctx.fillRect(0, 0, W, H); return; }
  const k = Math.max(W / 1600, H / 900);
  const w = 1600 * k, h = 900 * k;
  ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
}
picture();
