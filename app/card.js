// The visitor's final picture: their portrait with their garden title, like the goodbye
// screen, as one image to keep. Made on the show computer (saved for people who left before
// the goodbye screen) and on the take-home page (the "Save your picture" button).

const W = 1600;
const H = 900;
const INK = "#24331f";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Words wrapped to `width`, drawn from (x, y) down; returns the y under the last line.
function wrap(ctx, text, x, y, width, lineH) {
  let line = "";
  for (const word of String(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      ctx.fillText(line, x, y);
      y += lineH;
      line = word;
    } else line = next;
  }
  if (line) { ctx.fillText(line, x, y); y += lineH; }
  return y;
}

// { portrait (image URL), title, why, name } → a JPEG data URL, 1600×900.
export async function makeCard({ portrait, title, why, name }) {
  try { await Promise.all([document.fonts.load('700 80px "Caveat"'), document.fonts.load("500 30px Inter")]); } catch {}
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f7f5ec";
  ctx.fillRect(0, 0, W, H);

  // The portrait, on the left, rounded, filling its box.
  const box = { x: 56, y: 80, w: 940, h: 740 };
  if (portrait) {
    try {
      const img = await loadImage(portrait);
      const k = Math.max(box.w / img.width, box.h / img.height);
      const w = img.width * k, h = img.height * k;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 28);
      ctx.clip();
      ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
      ctx.restore();
    } catch (e) { console.warn("portrait didn't load for the card", e); }
  }

  // The words, on the right.
  const x = 1050, width = W - x - 56;
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  ctx.font = '700 58px "Caveat", cursive';
  let y = wrap(ctx, "Thank you for growing the garden", x, 150, width, 62);
  // The title, on a warm panel.
  const panelY = y + 10;
  ctx.font = '700 92px "Caveat", cursive';
  const titleLines = Math.ceil(ctx.measureText(title || "Garden Visitor").width / width);
  ctx.font = "500 30px Inter, system-ui, sans-serif";
  const whyLines = Math.max(1, Math.ceil(ctx.measureText(why || "").width / (width - 48)));
  const panelH = 70 + titleLines * 90 + whyLines * 40 + 50;
  ctx.fillStyle = "#fbe9c6";
  ctx.beginPath();
  ctx.roundRect(x - 24, panelY, width + 24, panelH, 26);
  ctx.fill();
  ctx.fillStyle = "#5f6b58";
  ctx.font = "500 26px Inter, system-ui, sans-serif";
  ctx.fillText("Your garden title", x, panelY + 50);
  ctx.fillStyle = INK;
  ctx.font = '700 92px "Caveat", cursive';
  y = wrap(ctx, title || "Garden Visitor", x, panelY + 135, width - 24, 90);
  ctx.font = "500 30px Inter, system-ui, sans-serif";
  if (why) wrap(ctx, why, x, y - 10, width - 48, 40);
  y = panelY + panelH + 70;
  if (name) {
    ctx.font = '700 54px "Caveat", cursive';
    ctx.fillStyle = INK;
    y = wrap(ctx, name, x, y, width, 56);
  }
  ctx.fillStyle = "#5f6b58";
  ctx.font = "500 24px Inter, system-ui, sans-serif";
  ctx.fillText("ITP digi-garden · 370 Jay St, 4th floor", x, H - 110);
  ctx.fillText(`Winter Show ${new Date().getFullYear()}`, x, H - 76);
  return c.toDataURL("image/jpeg", 0.9);
}

// Starts a download of a data URL as `filename` (it lands in the Downloads folder).
export function download(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
}
