// Try Gemini's image models on a portrait: turns a plain camera photo into an animated
// plant-person in a few styles, and reports how long each took.
//
//   export GEMINI_API_KEY=your-key-from-aistudio.google.com
//   node tools/gemini-portrait.mjs [photo.jpg]          (defaults to tools/gemini-test/input.jpg)
//
// Results land in tools/gemini-test/out/. Nothing here is used by the app yet.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) { console.error("Set GEMINI_API_KEY first (from aistudio.google.com)."); process.exit(1); }
const input = process.argv[2] || path.join(HERE, "gemini-test/input.jpg");
const OUT = path.join(HERE, "gemini-test/out");

// Fast model first; the Pro model is slower but usually better at keeping a likeness.
const MODELS = ["gemini-2.5-flash-image", "gemini-3-pro-image-preview"];

const SHARED = `Transform this exact person into a living island spirit whose whole body is made of plants. ` +
  `Their skin is entirely living green: soft moss, tiny leaves and short grass form every surface of their face, neck and shoulders, with no human skin showing. ` +
  `Their features are sculpted from the greenery but stay clearly recognizable: same face shape, nose, lips, eyes, beard shape and expression. ` +
  `Keep their real hairstyle, hair length and head shape: their hair (and facial hair, if any) becomes the same shape made of moss, tiny leaves and ferns. Short hair stays short; never add long hair. A small crown of flowers sits on top. ` +
  `Pink, magenta and white tropical flowers bloom across their shoulders and chest, and tiny glowing spores drift off them. ` +
  `Their eyes stay warm, human and expressive. ` +
  `Background: a lush glowing garden at dusk with fireflies. Joyful, serene, wonder-filled. ` +
  `An original character design; no text, no logos, no existing characters.`;

const STYLES = {
  "3d-animated": `Render as a frame from a modern 3D animated feature film: stylized proportions, big expressive eyes, soft glowing light, rich saturated color. ${SHARED}`,
  "2d-handdrawn": `Render as hand-drawn 2D animation with painted watercolor-and-gouache backgrounds, clean expressive linework and soft cel shading. ${SHARED}`,
  "storybook": `Render as a vivid illustrated storybook painting with visible brush texture, flat graphic shapes and a bold limited palette. ${SHARED}`,
};

async function run(model, style, prompt, b64) {
  const t0 = Date.now();
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: "image/jpeg", data: b64 } }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const data = await r.json();
  if (!r.ok) return console.log(`${model} ${style}: HTTP ${r.status} ${data.error?.message || ""} (${secs}s)`);
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const img = part && (part.inlineData || part.inline_data);
  if (!img) return console.log(`${model} ${style}: no image (${data.candidates?.[0]?.finishReason || "?"}) (${secs}s)`);
  const file = path.join(OUT, `${style}--${model}.${img.mimeType?.includes("jpeg") ? "jpg" : "png"}`);
  await writeFile(file, Buffer.from(img.data, "base64"));
  console.log(`${model} ${style}: ${secs}s → ${path.relative(process.cwd(), file)}`);
}

await mkdir(OUT, { recursive: true });
const b64 = (await readFile(input)).toString("base64");
const only = process.env.MODEL;
for (const model of only ? [only] : MODELS) {
  await Promise.all(Object.entries(STYLES).map(([style, prompt]) => run(model, style, prompt, b64)));
}
