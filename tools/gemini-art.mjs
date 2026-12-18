// Ask Gemini for new art in the field's own style, to review before any of it goes into the game.
// The field screenshot (field-4x3.png) is sent along as the style reference.
//
//   node tools/gemini-art.mjs character            the garden spirit: model sheet + weather moods
//   node tools/gemini-art.mjs plants               a growth strip for every species
//   node tools/gemini-art.mjs plants tomato pepper just those
//   node tools/gemini-art.mjs hands                one picture per gesture, straight into app/gestures/
//   node tools/gemini-art.mjs hands sun rain       just those (rerun to try again)
//   MODEL=gemini-2.5-flash-image node tools/gemini-art.mjs …   (faster, cheaper drafts)
//
// The key comes from GEMINI_API_KEY or tools/.gemini-key (both kept out of git).
// Results land in tools/gemini-art/out/, one file per prompt, numbered so reruns don't overwrite.

import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const OUT = path.join(HERE, "gemini-art/out");
const KEY_FILE = path.join(HERE, ".gemini-key");
const KEY = process.env.GEMINI_API_KEY || (existsSync(KEY_FILE) ? (await readFile(KEY_FILE, "utf8")).trim() : "");
if (!KEY) { console.error("No key: set GEMINI_API_KEY or put it in tools/.gemini-key (from aistudio.google.com)."); process.exit(1); }
const MODEL = process.env.MODEL || "gemini-3-pro-image-preview";
const STYLE_REF = path.join(ROOT, "field-4x3.png");

const STYLE = `Match the art style of the attached reference image exactly: flat 2D vector illustration, ` +
  `every shape outlined in a confident dark olive-black ink line (#26301f) of even weight, flat colour fills with at most one soft shade, ` +
  `muted natural greens (sage, moss, olive), simple readable silhouettes, no gradients on the plants, no texture, no 3D rendering, no photorealism. ` +
  `No text, no labels, no numbers, no watermark.`;

// ---------- the garden spirit ----------
// An original character: a gentle giant whose body is the land itself. Inspired by the old idea of
// an earth mother who sleeps as an island and wakes as a garden, not by any existing film character.
const SPIRIT = `An original character: the Garden Spirit, a gentle giant woman whose body is a living green hillside. ` +
  `Her skin is smooth moss-green with lighter grass-green highlights, her long flowing hair is a cascade of trailing vines, ferns and small leaves that spills down and becomes the ground, ` +
  `and wildflowers (sunflower yellow, tomato-blossom white, thistle purple, dandelion yellow) grow along her hair and shoulders. ` +
  `A soft round face, small calm closed-mouth smile, large warm dark eyes, a few freckles that are tiny seeds. ` +
  `Shown from the chest up rising out of a grassy hill, as if she is part of the landscape. ` +
  `Avoid any swirl, spiral or koru symbol, avoid a glowing stone or gem, avoid Polynesian motifs; she is her own character. `;

const CHARACTER = {
  "spirit-model-sheet": `${STYLE} Character model sheet on a plain off-white background: the Garden Spirit (front view, three-quarter view, and a close-up of her face), all in the same outlined flat style. ${SPIRIT}`,
  "spirit-calm": `${STYLE} ${SPIRIT} Mood: calm and content, eyes open, in the reference's soft blue-to-cream sky above the field. Wide 16:9 composition, her figure filling the middle third of the sky.`,
  "spirit-sunny": `${STYLE} ${SPIRIT} Mood: beaming with joy, eyes closed in a big smile, warm yellow sun rays fanning out from behind her head, flowers in her hair fully open. Wide 16:9 sky composition.`,
  "spirit-rain-happy": `${STYLE} ${SPIRIT} Mood: happy tears, she is smiling while soft blue raindrops fall from her eyes and her hair onto the field below; the sun peeks out behind her. Wide 16:9 sky composition.`,
  "spirit-sad": `${STYLE} ${SPIRIT} Mood: sad and worried, the garden below is struggling: her vine hair droops, a few leaves have gone brown, the flowers in her hair have closed, a small grey storm cloud above her head. Wide 16:9 sky composition.`,
  "spirit-asleep": `${STYLE} ${SPIRIT} Mood: asleep and dormant before anyone has tended the garden: eyes closed, head resting, her hair has faded to dry straw and bare twigs with a few hopeful green sprouts. Wide 16:9 sky composition.`,
};

// ---------- plants: how each one grows ----------
// Each is one strip of five stages, left to right, so the stages can be cut apart and drawn in the game.
const STRIP = (what, stages) => `${STYLE} A single horizontal strip of five equal panels on a plain flat off-white background with no panel borders, ` +
  `showing the same ${what} at five growth stages, left to right: ${stages.map((s, i) => `(${i + 1}) ${s}`).join(", ")}. ` +
  `Every panel has the same ground line and the same scale, so the plant visibly gets taller from left to right; each plant is centred and fully in frame, roots hidden below a small mound of soil. ` +
  `Make the plant easy to recognise at a glance, like a clear botanical field guide drawn in the reference's flat outlined style: correct leaf shape and arrangement, correct flower colour, and fruit hanging where it really grows.`;

const CROP = (fruit) => ["a sprout with two seed leaves", "a young plant with its first true leaves", "flowering", `small green unripe ${fruit}`, `ripe ${fruit}, ready to pick`];

const PLANTS = {
  tomato: STRIP("tomato plant (Solanum lycopersicum): a bushy vine on a thin wooden stake, deeply lobed compound leaves, small yellow star-shaped flowers in clusters", CROP("tomatoes in clusters, ripe ones round and bright red")),
  pepper: STRIP("chili pepper plant (Capsicum annuum): a compact upright bush with smooth glossy oval pointed leaves and small white flowers", CROP("chili peppers hanging down, ripe ones glossy red and slender")),
  eggplant: STRIP("eggplant plant (Solanum melongena): a sturdy upright bush with large soft grey-green oval leaves and purple star flowers with yellow centres", CROP("eggplants hanging under the leaves, ripe ones glossy deep purple with a green cap")),
  blueberry: STRIP("highbush blueberry (Vaccinium corymbosum): a woody shrub with small oval leaves and white bell-shaped flowers hanging in clusters", CROP("blueberries in clusters, ripe ones dusty blue with a crown at the end")),
  strawberry: STRIP("strawberry plant (Fragaria × ananassa): a low rosette of three-part toothed leaves with white five-petal flowers and runners", CROP("strawberries hanging over the edge, ripe ones red with yellow seeds and a green cap")),
  sunflower: STRIP("sunflower (Helianthus annuus): a single tall thick stem with big heart-shaped rough leaves", ["a sprout with two seed leaves", "a young stem with a few big leaves", "a closed green bud on top", "a huge open yellow flower facing the viewer, brown centre", "the head heavy and drooping, petals dropping, packed with striped seeds"]),
  pumpkin: STRIP("pumpkin vine (Cucurbita pepo): a sprawling vine along the ground with big lobed leaves, curly tendrils and big yellow trumpet flowers", CROP("pumpkins resting on the ground, ripe ones big round and orange with ribs and a woody stem")),
  dandelion: STRIP("dandelion weed (Taraxacum officinale): a flat rosette of deeply jagged leaves", ["a sprout with two seed leaves", "a small rosette of jagged leaves", "a bright yellow flower on a hollow stem", "a white round seed clock", "seeds blowing away on the wind, several new sprouts nearby"]),
  thistle: STRIP("creeping thistle weed (Cirsium arvense): an upright stem with spiny wavy-edged leaves", ["a sprout with two seed leaves", "a spiny young rosette", "tall and branching with spiny leaves", "purple brush-like flowers on spiny cups", "fluffy white seed heads drifting off, new shoots coming up from the roots"]),
  crabgrass: STRIP("crabgrass weed (Digitaria sanguinalis): a spreading grass with wide flat blades and stems that root where they touch the ground", ["a single grass blade sprout", "a small tuft", "a wide spreading clump", "finger-like seed spikes fanning out on top", "a large sprawling mat taking over the space, seed spikes everywhere"]),
  bindweed: STRIP("field bindweed (Convolvulus arvensis): a twining vine with arrow-shaped leaves that winds around anything nearby", ["a sprout with two seed leaves", "a short vine with arrow-shaped leaves", "twining up a small stick", "white and pale pink trumpet flowers", "smothering a small plant beside it, seed pods forming"]),
};

// ---------- gestures: the pictures on the gestures card ----------
// Hands are drawn as soft leaf-green "plant person" hands (the garden's own people), not any
// particular skin tone. Each picture sits on a plain off-white circle so it can also be shown
// big in the middle of the game while that gesture is held.
const HAND = `A pair of stylised cartoon hands of a friendly plant person, drawn as if seen by someone facing them: ` +
  `soft leaf-green skin (#9cc27a) with slightly lighter palms, rounded fingers, five fingers each, correct anatomy, clear readable pose. `;
const GESTURE = (pose) => `${STYLE} An instructional icon for a gesture-controlled garden game: ${HAND}${pose} ` +
  `Centred on a plain flat off-white (#fbf8ee) background, generous empty margin all round, nothing else in the picture, no arms past the wrists, no face, no body.`;
const HANDS = {
  sun: GESTURE("Both open hands raised high and held wide apart, fingers spread out like sun rays, palms facing the viewer, with short warm yellow ray lines fanning out around the fingers and a small round yellow sun glowing between the hands."),
  rain: GESTURE("Both hands pressed flat together in a prayer pose in the middle, fingers pointing up, with a few soft blue raindrops falling around them."),
  sow: GESTURE("One hand only, held up making an OK sign: thumb tip and index fingertip touching to form a clear round ring, the other three fingers straight up. A few small tan seeds falling from the ring toward a strip of soil below."),
  seeds: GESTURE("One hand only, held up making a peace sign: index and middle fingers up in a V, ring and pinky folded down under the thumb. Below it, three small round seeds in a row (red, orange, green) with a curved arrow showing the hand sliding left and right."),
  pick: GESTURE("One hand only, index finger pointing at a small tomato plant on the right with one bright red ripe tomato, the other fingers curled; a thin circular progress ring around the fingertip."),
  cut: GESTURE("One hand only, held flat and edge-on like a karate chop, little finger side down, swinging down onto a small purple-flowered weed, with three short motion lines above the hand."),
  look: GESTURE("One hand only, a closed fist, knuckles toward the viewer, pulling to the left, with a bold curved arrow pointing left and a few small plants behind it."),
  close: GESTURE("One hand shown twice side by side with a small arrow between them: on the left pointing with the index finger, on the right the same hand closed into a fist."),
  t: GESTURE("Two flat hands making a sports time-out T sign: one hand upright with fingers pointing up, the other hand flat and horizontal resting on its fingertips."),
};

async function generate(name, prompt, aspectRatio, outFile) {
  const ref = (await readFile(STYLE_REF)).toString("base64");
  const t0 = Date.now();
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: "image/png", data: ref } }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio } },
    }),
  });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const data = await r.json();
  if (!r.ok) return console.log(`${name}: HTTP ${r.status} ${data.error?.message || ""} (${secs}s)`);
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const img = part && (part.inlineData || part.inline_data);
  if (!img) return console.log(`${name}: no image (${data.candidates?.[0]?.finishReason || "?"}) (${secs}s)`);
  let file = outFile;
  if (!file) {
    const n = (await readdir(OUT)).filter((f) => f.startsWith(`${name}--`)).length + 1;
    file = path.join(OUT, `${name}--${MODEL}--${n}.${img.mimeType?.includes("jpeg") ? "jpg" : "png"}`);
  }
  await writeFile(file, Buffer.from(img.data, "base64"));
  // Game pictures are kept small: 640 px is plenty for the card and the screen.
  if (outFile) { try { execFileSync("sips", ["-Z", "640", "-s", "format", "png", file, "--out", file], { stdio: "ignore" }); } catch {} }
  console.log(`${name}: ${secs}s → ${path.relative(process.cwd(), file)}`);
}

await mkdir(OUT, { recursive: true });
const [what, ...only] = process.argv.slice(2);
if (what === "character") {
  const jobs = Object.entries(CHARACTER).filter(([k]) => !only.length || only.includes(k));
  await Promise.all(jobs.map(([k, p]) => generate(k, p, "16:9")));
} else if (what === "plants") {
  const jobs = Object.entries(PLANTS).filter(([k]) => !only.length || only.includes(k));
  // A few at a time, to stay inside the rate limit.
  for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(([k, p]) => generate(`grow-${k}`, p, "21:9")));
} else if (what === "hands") {
  const dir = path.join(ROOT, "app/gestures");
  await mkdir(dir, { recursive: true });
  const jobs = Object.entries(HANDS).filter(([k]) => !only.length || only.includes(k));
  for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(([k, p]) => generate(`hand-${k}`, p, "1:1", path.join(dir, `${k}.png`))));
  console.log("Done. Hard-refresh the app and press G to see them on the card.");
} else {
  console.log("Usage: node tools/gemini-art.mjs character | plants [species…] | hands [gesture…]");
}
