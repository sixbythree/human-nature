// Fetches real photos and a short description for every species in the game, once, and
// saves them into the app so the show never depends on the internet for them.
//
//   node tools/fetch-plants.mjs
//
// Photos come from iNaturalist (only openly licensed ones, with the photographer's credit),
// descriptions from Wikipedia's summary API. Writes app/plant-info.js and app/plant-photos/.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_JS = path.join(ROOT, "app/plant-info.js");
const PHOTO_DIR = path.join(ROOT, "app/plant-photos");
const PHOTOS_EACH = 3;
const OK_LICENSES = new Set(["cc0", "cc-by", "cc-by-sa", "cc-by-nc", "cc-by-nc-sa"]);
const UA = { "User-Agent": "human-nature-exhibit/1.0 (plant info snapshot)" };

// Hand-written, checked against common references: what it's known for, and what people use it for.
const NOTES = {
  tomato: {
    latin: "Solanum lycopersicum", wiki: "Tomato",
    knownFor: "Botanically a berry, legally a vegetable: in 1893 the US Supreme Court ruled tomatoes vegetables for tax purposes. Europeans once feared them as poisonous because they're related to nightshade.",
    uses: "Eaten raw and cooked all over the world. Its leaves and stems are mildly toxic; only the fruit is food.",
  },
  pepper: {
    latin: "Capsicum annuum", wiki: "Capsicum annuum",
    knownFor: "One species gives us bell peppers, jalapeños, cayenne and paprika. The heat comes from capsaicin, which birds can't taste, so birds spread the seeds.",
    uses: "Food and spice; capsaicin is also used in pain-relief creams.",
  },
  eggplant: {
    latin: "Solanum melongena", wiki: "Eggplant",
    knownFor: "Named in English for early white, egg-shaped varieties. Domesticated in Asia more than 2,000 years ago.",
    uses: "Cooked in dishes from baba ghanoush to ratatouille to Sichuan yu xiang qiezi.",
  },
  blueberry: {
    latin: "Vaccinium corymbosum", wiki: "Vaccinium corymbosum",
    knownFor: "Native to eastern North America, including New York. Wild bumblebees pollinate it by 'buzzing' the flowers to shake pollen loose.",
    uses: "Fruit, eaten fresh, frozen and baked. Its berries feed birds, bears and foxes in the wild.",
  },
  strawberry: {
    latin: "Fragaria × ananassa", wiki: "Garden strawberry",
    knownFor: "The garden strawberry is a hybrid, first bred in France in the 1750s. Its 'seeds' on the outside are each a tiny fruit.",
    uses: "Fruit. Plants spread by runners, so one plant can fill a bed.",
  },
  sunflower: {
    latin: "Helianthus annuus", wiki: "Helianthus annuus",
    knownFor: "Young sunflowers track the sun east to west each day. Its seeds spiral in Fibonacci patterns. Native to the Americas.",
    uses: "Seeds for snacks and oil; planted after Chernobyl and Fukushima to help pull contaminants from the soil.",
  },
  pumpkin: {
    latin: "Cucurbita pepo", wiki: "Cucurbita pepo",
    knownFor: "One of the oldest domesticated plants, grown in Mexico about 10,000 years ago. One of the 'Three Sisters' with corn and beans.",
    uses: "Food, seeds, jack-o'-lanterns. Its big leaves shade the soil and keep weeds down.",
  },
  dandelion: {
    latin: "Taraxacum officinale", wiki: "Taraxacum officinale",
    knownFor: "Each puffball holds up to 200 seeds that can float for miles. One of the first flowers for bees in spring.",
    uses: "Every part is edible: leaves in salads, roots roasted as a coffee substitute, flowers in tea and wine.",
  },
  thistle: {
    latin: "Cirsium arvense", wiki: "Cirsium arvense",
    knownFor: "'Canada' thistle actually came from Europe. Its roots can reach 6 m deep and sprout new plants from small pieces.",
    uses: "A favorite nectar flower for butterflies, and goldfinches line their nests with its down.",
  },
  crabgrass: {
    latin: "Digitaria sanguinalis", wiki: "Digitaria sanguinalis",
    knownFor: "Named for its sprawling, crab-like stems. One plant can make 150,000 seeds in a season.",
    uses: "Grown as a grain in parts of Europe in the Middle Ages, and still used as livestock forage.",
  },
  bindweed: {
    latin: "Convolvulus arvensis", wiki: "Convolvulus arvensis",
    knownFor: "A morning-glory relative whose seeds can stay alive in soil for decades. It twines counterclockwise around anything nearby.",
    uses: "Mostly a problem plant, but its flowers feed bees and moths.",
  },
  raspberry: {
    latin: "Rubus idaeus", wiki: "Rubus idaeus",
    knownFor: "A raspberry isn't one berry: it's a cluster of tiny fruits called drupelets, each with its own seed. It comes away hollow because it leaves its core on the plant.",
    uses: "Fruit, fresh and in jam. The leaves have long been brewed as a tea.",
  },
  goldcherry: {
    latin: "Solanum lycopersicum var. cerasiforme", wiki: "Cherry tomato", inat: "Solanum lycopersicum cerasiforme",
    knownFor: "Cherry tomatoes are the closest living relatives of the wild tomatoes the first farmers picked in South America.",
    uses: "Eaten raw as a snack, in salads, or roasted whole.",
  },
  aloe: {
    latin: "Aloe vera", wiki: "Aloe vera",
    knownFor: "A succulent: its thick leaves store water so it can go weeks without rain. It's grown so widely that no one is sure where it first grew wild.",
    uses: "The clear gel inside the leaves is used to soothe sunburn and in skin creams and drinks.",
  },
  basil: {
    latin: "Ocimum basilicum", wiki: "Basil",
    knownFor: "A mint-family herb: look for the square stem and leaves in opposite pairs that all mints share. Its smell comes from oils stored in tiny glands on the leaves.",
    uses: "The leaves flavour pesto, Thai and Italian food, and it's often planted beside tomatoes.",
  },
  lavender: {
    latin: "Lavandula angustifolia", wiki: "Lavandula angustifolia",
    knownFor: "Another mint-family plant, from the dry hills of the Mediterranean. Its name may come from the Latin lavare, 'to wash', since Romans scented their baths with it.",
    uses: "Perfume, soap, tea and honey. Bees and butterflies love its flowers.",
  },
  onion: {
    latin: "Allium cepa", wiki: "Onion",
    knownFor: "The bulb is made of layers of swollen leaf bases. Cutting it breaks cells that release a gas that makes your eyes water.",
    uses: "Cooked in food almost everywhere on Earth. Its relatives include garlic, leeks and chives.",
  },
};

async function json(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

async function download(url, file) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  await writeFile(file, Buffer.from(await r.arrayBuffer()));
}

// By default only plants missing from app/plant-info.js are fetched; pass --all to refetch everything.
const ALL = process.argv.includes("--all");
let have = {};
if (!ALL) {
  try { have = (await import(pathToFileURL(OUT_JS).href)).PLANT_INFO || {}; } catch { have = {}; }
}

await mkdir(PHOTO_DIR, { recursive: true });
const info = {};
for (const [id, n] of Object.entries(NOTES)) {
  if (have[id]) { info[id] = have[id]; continue; }
  process.stdout.write(`${id}… `);
  const q = n.inat || n.latin.replace("× ", "");
  const found = await json(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(q)}&per_page=5`);
  const taxon = found.results.find((t) => t.name.replace("× ", "").toLowerCase() === q.toLowerCase()) || found.results[0];
  if (!taxon) { console.warn(`no iNaturalist match for ${id}, skipped`); continue; }
  const full = (await json(`https://api.inaturalist.org/v1/taxa/${taxon.id}`)).results[0];
  const photos = [];
  for (const tp of full.taxon_photos || []) {
    const ph = tp.photo;
    if (!OK_LICENSES.has(ph.license_code)) continue;
    const file = `${id}-${photos.length + 1}.jpg`;
    await download(ph.medium_url || ph.url.replace("square", "medium"), path.join(PHOTO_DIR, file));
    photos.push({ src: `plant-photos/${file}`, credit: ph.attribution, license: ph.license_code.toUpperCase().replace("CC-", "CC ").replace(/-/g, "-") });
    if (photos.length >= PHOTOS_EACH) break;
  }
  let summary = "";
  let wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(n.wiki)}`;
  try {
    const w = await json(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(n.wiki.replace(/ /g, "_"))}`);
    summary = w.extract || "";
    wikiUrl = w.content_urls?.desktop?.page || wikiUrl;
  } catch (e) { console.warn(`no Wikipedia summary for ${id}`); }
  info[id] = {
    common: full.preferred_common_name || id,
    latin: n.latin,
    family: (full.ancestors || []).find((a) => a.rank === "family")?.name || "",
    summary,
    knownFor: n.knownFor,
    uses: n.uses,
    photos,
    links: { wikipedia: wikiUrl, inaturalist: `https://www.inaturalist.org/taxa/${taxon.id}` },
  };
  console.log(`${photos.length} photos`);
  await new Promise((r) => setTimeout(r, 400));
}

await writeFile(OUT_JS, `// Generated by tools/fetch-plants.mjs from iNaturalist and Wikipedia. Don't edit by hand; re-run the script.
// Photos are the photographers' own, under the Creative Commons license given with each.
export const PLANT_INFO = ${JSON.stringify(info, null, 2)};
`);
console.log("wrote app/plant-info.js");
