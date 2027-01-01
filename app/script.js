import { SPECIES, CROPS, WEEDS, WILD, GIFTS, FAMILIES, RULES, createPlant, syncNextId, stepPlant, drawPlant, describe, isBad, isRipe, harvest, mix, rgba } from "./plants.js";
import { createGestures, HAND_BONES, PALM } from "./gestures.js";
import { PRICES, FRUIT_NAMES, LOCATIONS, locationById, newProfile, packPlants, unpackPlants, loadLocal, saveLocal, cloud, loadCloud, saveCloud } from "./farm.js";
import { sceneFor } from "./scenery.js";
import { normalize } from "./farm.js";
import { PLANT_INFO } from "./plant-info.js";
import * as book from "./book.js";
import * as show from "./show.js";
import { createCharacter } from "./character.js";
import { drawThumbsUp, drawPicture, startCard, stopCard, ICONS } from "./hand-art.js";
import { createCreatures } from "./creatures.js";
import { createHelpers, FACES, ROSTER } from "./helpers.js";
import { createSound } from "./sound.js";
import { createPractice } from "./practice.js";
import { createBooth } from "./booth.js";
import { drawMeadowEdges } from "./meadow-edges.js";

// Sound: garden ambience, birds, music and gesture sounds. Browsers allow sound only after a
// click or key press, so it starts on the first one. V mutes.
const sound = createSound();
// Each show visit starts with a practice round of the gestures (see practice.js). In the everyday
// game it runs the first time someone starts the camera, and again from "Practice again".
// The show leaves sowing to the helpers (showConfig.helpersSow), so it has no sow step.
const HELPERS_SOW = show.SHOW && window.showConfig?.helpersSow !== false;
if (HELPERS_SOW) document.body.dataset.helpersSow = "true";
const PRACTICED_KEY = "human-nature-practiced";
const practice = createPractice({
  $: (id) => document.getElementById(id),
  sound,
  skip: HELPERS_SOW ? ["sow"] : [],
  onDone: () => {
    if (!show.SHOW) {
      try { localStorage.setItem(PRACTICED_KEY, "1"); } catch { /* blocked: it runs again next time */ }
      toast("You're ready! Hold up a peace sign any time to see the gestures again.", "good");
      return;
    }
    if (show.playing()) toast(`You're ready! Hold up a peace sign any time to see the gestures again. When you're done, rock on 🤘 to leave.`, "good");
  },
});
// The hidden photobooth (booth.js): hold the pointer on 370 Jay St to open it.
const booth = createBooth({
  $: (id) => document.getElementById(id),
  video: document.getElementById("video"),
  sound,
  save: (url) => show.saveBooth(url),
  onOpen: () => { hideInfo(); closeControls(); },
});
// There should always be sound. Browsers only allow it after a click or key press (unless
// Chrome runs with --autoplay-policy=no-user-gesture-required, as the show computer should),
// so it's tried now, on every input, and every second in the frame loop. While the browser
// still blocks it, a "Click for sound" badge shows.
for (const ev of ["pointerdown", "mousedown", "click", "keydown", "touchstart"]) window.addEventListener(ev, () => sound.start(), { passive: true });
sound.start();
let soundCheckAt = 0;
function keepSoundOn(nowMs) {
  if (nowMs - soundCheckAt < 1000) return;
  soundCheckAt = nowMs;
  if (sound.state() !== "running") sound.start();
  const blocked = sound.state() !== "running" || sound.muted();
  const badge = document.getElementById("sound-badge");
  if (badge && badge.hidden === blocked) badge.hidden = !blocked;
  if (badge) badge.textContent = sound.muted() ? "Sound off · click to turn on" : "Click for sound";
}
document.getElementById("sound-badge")?.addEventListener("click", () => {
  sound.start();
  if (sound.muted()) sound.setMuted(false);
  soundCheckAt = 0;
});
const SHOW = show.SHOW;
// The everyday game opens inside the cottage, looking out at the garden (#intro). Until you step
// outside, the garden waits (it sways, but nothing grows or dries) and only two thumbs up counts.
let inside = !SHOW;

const canvas = document.getElementById("field");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);

const WORLD = 3;          // the field is three screens wide
const MAX_PLANTS = 70;
// Weeds: the ITP garden has helpers to pull them; in your own garden you do it all, so there are
// fewer and they come (and spread) more slowly. Seconds: at least, plus up to.
const MAX_WEEDS = show.SHOW ? 14 : 5;
const WEED_EVERY = show.SHOW ? [16, 10] : [50, 30];
const WEED_SPREAD = show.SHOW ? [25, 15] : [80, 40];
const weedWait = ([least, more]) => least + Math.random() * more;
// ?speed=4 makes time in the field pass faster (for testing and demos).
const SPEED = Math.min(20, Math.max(0.1, Number(new URLSearchParams(location.search).get("speed")) || 1));

let W = 0;
let H = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
}
window.addEventListener("resize", resize);
resize();

// ---------- the field ----------

const field = {
  plants: [],
  seeds: [],
  camX: WORLD / 2,
  camV: 0,
  camTarget: null,  // where a fist drag wants the view; the view glides toward it
  dragVel: 0,
  dragAt: 0,
  weedTimer: WEED_EVERY[0],
  milestone: false,
};

function spot(minGap = 0.09) {
  for (let tries = 0; tries < 40; tries++) {
    const x = 0.1 + Math.random() * (WORLD - 0.2);
    const z = 0.12 + Math.random() * 0.86;
    if (field.plants.every((p) => Math.hypot((p.x - x) * 1.2, p.z - z) > minGap)) return { x, z };
  }
  return { x: 0.1 + Math.random() * (WORLD - 0.2), z: 0.12 + Math.random() * 0.86 };
}

function newField() {
  field.plants = [];
  field.seeds = [];
  field.camX = WORLD / 2;
  field.milestone = false;
  for (let i = 0; i < 16; i++) {
    const { x, z } = spot(0.14);
    const sp = CROPS[i % CROPS.length];
    const growth = i < 3 ? 0.9 + Math.random() * 0.08 : 0.08 + Math.random() * 0.5;
    const p = createPlant(sp, x, z, growth);
    p.water = 0.45 + Math.random() * 0.3;
    field.plants.push(p);
  }
  for (let i = 0; i < 3; i++) {
    const { x, z } = spot(0.1);
    field.plants.push(createPlant(WEEDS[i % WEEDS.length], x, z, 0.3 + Math.random() * 0.4));
  }
}

// New farm locations start as bare ground with a few young weeds.
function newLandField() {
  field.plants = [];
  field.seeds = [];
  field.camX = WORLD / 2;
  field.milestone = false;
  for (let i = 0; i < 3; i++) {
    const { x, z } = spot(0.1);
    field.plants.push(createPlant(WEEDS[i % WEEDS.length], x, z, 0.1 + Math.random() * 0.3));
  }
}

// ---------- the farm you own ----------
// Coins, seeds, fruit and farm locations live in `profile`; the field on screen is the
// current location's. Guests save in the browser; signed in, it's also saved to your account.

const savedBefore = loadLocal();   // null for a first-time player
let profile = savedBefore || newProfile();
let loc = locationById(profile.current);
let user = null;
let cloudDirty = false;
let cloudTimer = 0;

function openFarm(id) {
  loc = locationById(id);
  profile.current = loc.id;
  const saved = profile.farms[loc.id];
  if (saved && Array.isArray(saved.plants)) {
    field.plants = unpackPlants(saved.plants);
    field.seeds = [];
    field.camX = saved.camX ?? WORLD / 2;
    field.milestone = !!saved.milestone;
    syncNextId(field.plants);
  } else if (loc.id === "meadow" && !profile.farms.meadow) {
    newField();
  } else {
    newLandField();
  }
  field.camTarget = null;
  field.camV = 0;
}

function storeFarm() {
  profile.farms[loc.id] = { plants: packPlants(field.plants), camX: Math.round(field.camX * 1000) / 1000, milestone: field.milestone };
}

function save() {
  storeFarm();
  profile.savedAt = Date.now();
  saveLocal(profile);
  saveToDisk();
  if (SHOW) show.saveGarden(profile);
  cloudDirty = true;
}

// Running from this computer (npm run dev): the garden is also kept in a file (saves/), so it
// survives a restart, a cleared browser, another browser or another port. Online (GitHub
// Pages) there's no such server and this quietly does nothing.
const LOCAL_SERVER = ["localhost", "127.0.0.1"].includes(location.hostname);
const DISK_URL = `/api/garden?mode=${SHOW ? "show" : "classic"}`;
let diskSavedAt = 0;
let diskOff = !LOCAL_SERVER;
let diskChecked = false;   // don't write until the copy on disk has been read (or it'd be overwritten)
function saveToDisk(force) {
  if (diskOff || !diskChecked || (!force && performance.now() - diskSavedAt < 10000)) return;
  diskSavedAt = performance.now();
  fetch(DISK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile), keepalive: true })
    .then((r) => { if (r.status === 404 || r.status === 405) diskOff = true; })   // an old server without saving
    .catch(() => {});
}
// Closing the tab or quitting: one last save.
window.addEventListener("pagehide", () => { storeFarm(); profile.savedAt = Date.now(); saveLocal(profile); saveToDisk(true); });

async function flushCloud() {
  if (!user || !cloudDirty) return;
  cloudDirty = false;
  setSync("Saving…");
  try {
    await saveCloud(user, profile);
    setSync("Saved");
  } catch (err) {
    console.error(err);
    cloudDirty = true;
    setSync("Not saved");
  }
}

openFarm(profile.current);
// The copy on disk: if it's newer than this browser's (a restart, a cleared browser), use it.
if (LOCAL_SERVER) {
  fetch(DISK_URL, { cache: "no-store" })
    .then((r) => { if (r.status === 405) diskOff = true; return r.ok ? r.json() : null; })
    .then((p) => {
      diskChecked = true;
      if (!p || (p.savedAt || 0) <= (profile.savedAt || 0)) return;
      profile = normalize(p);
      openFarm(profile.current);
      renderInventory();
      console.log("garden restored from saves/ on this computer");
    })
    .catch(() => { diskChecked = true; });
}
// The show's collective garden: if the cloud copy is newer (a crash, another computer), use it.
if (SHOW) {
  show.restoreGarden(profile.savedAt).then((p) => {
    if (!p) return;
    profile = normalize(p);
    openFarm(profile.current);
    renderInventory();
  });
}

// ---------- projection ----------

const horizon = () => H * 0.44;
const parallax = (z) => 0.45 + 0.55 * z;

function project(x, z) {
  const hy = horizon();
  const y = hy + (H * 1.02 - hy) * (0.03 + 0.97 * Math.pow(z, 1.25));
  const scale = 0.22 + 0.85 * z;
  const sx = W / 2 + (x - field.camX) * W * 0.8 * parallax(z);
  return { x: sx, y, scale, unit: H * 0.4 * scale };
}

function unproject(sx, z) {
  return field.camX + (sx - W / 2) / (W * 0.8 * parallax(z));
}

// Grass blades and far hills, made once.
const grass = [];
for (let i = 0; i < 1100; i++) {
  grass.push({ x: Math.random() * WORLD * 1.4 - WORLD * 0.2, z: Math.random(), h: 0.04 + Math.random() * 0.07, lean: (Math.random() - 0.5) * 0.6, tint: Math.random() });
}
grass.sort((a, b) => a.z - b.z);

const clouds = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * 1.4 - 0.2, y: 0.06 + Math.random() * 0.22, r: 0.06 + Math.random() * 0.08, speed: 0.004 + Math.random() * 0.006, i }));
const drops = Array.from({ length: 420 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8 }));

// ---------- input ----------

const input = { sunKey: false, rainKey: false, mouse: { x: 0.5, y: 0.5, inside: false } };
let gestures = null;
let env = { sun: 0, rain: 0, wind: 0, time: 0 };
let effects = [];
let infoPlant = null;

function cursor() {
  if (inside) return { visible: false };
  if (gestures && gestures.state.cursor.visible) return { ...gestures.state.cursor, hand: true };
  if (input.mouse.inside) return { x: input.mouse.x, y: input.mouse.y, visible: true, hand: false };
  return { visible: false };
}

function plantScreen(p) {
  const s = project(p.x, p.z);
  const sp = SPECIES[p.species];
  const top = s.y - s.unit * sp.height * Math.max(0.12, Math.pow(p.growth, 0.75)) * (1 + p.lean * 0.14);
  return { ...s, top, half: Math.max(14, s.unit * 0.22) };
}

// A red arrow at the edge of the screen for each pest eating a plant that's out of view,
// pointing the way to it, at the plant's height. It pulses, and grows as you get closer.
function drawPestArrows() {
  if (!show.playing()) return;
  const t = performance.now() / 1000;
  for (const pest of creatures.pests) {
    if (!pest.plant || pest.plant.cut || pest.plant.dead) continue;
    const s = plantScreen(pest.plant);
    const side = s.x < -10 ? -1 : s.x > W + 10 ? 1 : 0;
    if (!side) continue;
    const off = side < 0 ? -s.x : s.x - W;
    const near = Math.max(0, 1 - off / W);
    const r = 26 + 14 * near;
    const pulse = 1 + 0.12 * Math.sin(t * 6);
    const x = side < 0 ? 18 + r * 0.6 : W - 18 - r * 0.6;
    const y = Math.min(H - 90, Math.max(110, (s.y + s.top) / 2));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side * pulse, pulse);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(-r * 0.4, -r * 0.85);
    ctx.lineTo(-r * 0.4, -r * 0.35);
    ctx.lineTo(-r * 1.1, -r * 0.35);
    ctx.lineTo(-r * 1.1, r * 0.35);
    ctx.lineTo(-r * 0.4, r * 0.35);
    ctx.lineTo(-r * 0.4, r * 0.85);
    ctx.closePath();
    ctx.fillStyle = "#e0352b";
    ctx.shadowColor = "rgba(224,53,43,0.6)";
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#26301f";
    ctx.stroke();
    ctx.restore();
    // What it is, under the arrow.
    ctx.save();
    ctx.font = "700 15px Inter, system-ui, sans-serif";
    ctx.textAlign = side < 0 ? "left" : "right";
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "rgba(38,48,31,0.85)";
    ctx.lineWidth = 4;
    const label = pest.kind === "beetle" ? "Beetle!" : "Caterpillar!";
    const lx = side < 0 ? 14 : W - 14;
    ctx.strokeText(label, lx, y + r + 22);
    ctx.fillText(label, lx, y + r + 22);
    ctx.restore();
  }
}

function pickAt(px, py, maxDist = 110) {
  let best = null;
  let bestD = maxDist;
  for (const p of field.plants) {
    if (p.cut) continue;
    const s = plantScreen(p);
    if (s.x < -50 || s.x > W + 50) continue;
    const dx = Math.max(0, Math.abs(px - s.x) - s.half);
    const dy = py < s.top ? s.top - py : py > s.y + 8 ? py - s.y - 8 : 0;
    const d = Math.hypot(dx, dy) - p.z * 6;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// "a tomato", "an eggplant"
const cap = (text) => text[0].toUpperCase() + text.slice(1);
const a = (word) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

function toast(text, tone = "") {
  const el = $("toast");
  el.textContent = text;
  el.dataset.tone = tone;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
}

// One seed from the bag, of the kind you chose. Null (with a hint) when you're out.
let outWarned = 0;
function takeSeed() {
  const kind = profile.selectedSeed;
  // The collective garden never runs out of seed.
  if (SHOW) { show.sowed(kind); return kind; }
  if (profile.seeds[kind] > 0) {
    profile.seeds[kind] -= 1;
    renderInventory();
    return kind;
  }
  if (performance.now() - outWarned > 4000) {
    outWarned = performance.now();
    const name = SPECIES[kind].name.toLowerCase();
    toast(`Out of ${name} seeds. Pinch ripe ${FRUIT_NAMES[kind][1]} to pick them and get seeds back, or choose another seed.`, "bad");
  }
  return null;
}

function throwSeeds(screenX, fromX = screenX) {
  const living = field.plants.filter((p) => !p.cut).length;
  const room = Math.max(0, MAX_PLANTS - living - field.seeds.length);
  if (!room) { toast("The field is full. Cut something down first."); return; }
  const want = Math.min(room, 3 + Math.floor(Math.random() * 3));
  let n = 0;
  for (let i = 0; i < want; i++) {
    const kind = takeSeed();
    if (!kind) break;
    const z = 0.2 + Math.random() * 0.75;
    const x = Math.max(0.05, Math.min(WORLD - 0.05, unproject(screenX, z) + (Math.random() - 0.5) * 0.25));
    field.seeds.push({ x, z, t: 0, dur: 0.7 + Math.random() * 0.4, fromX: fromX + (Math.random() - 0.5) * 40, fromY: H, arc: 0.35, species: kind });
    n++;
  }
  if (n) toast(`You threw ${n} ${SPECIES[profile.selectedSeed].name.toLowerCase()} seeds.`);
}

// Depth in the field for a point on screen (the inverse of project's y).
function depthAt(sy) {
  const hy = horizon();
  const k = (sy - hy) / (H * 1.02 - hy);
  return Math.max(0.12, Math.min(0.98, Math.pow(Math.max(0, (k - 0.03) / 0.97), 1 / 1.25)));
}

// Shaking an OK sign: one seed at a time falls from between your fingers to the ground
// a little below your hand.
let fullWarned = 0;
function sowAt(sx, sy) {
  const living = field.plants.filter((p) => !p.cut).length;
  if (living + field.seeds.length >= MAX_PLANTS) {
    if (performance.now() - fullWarned > 4000) { fullWarned = performance.now(); toast("The field is full. Cut something down first."); }
    return;
  }
  const landY = Math.max(horizon() + 6, sy + H * 0.12);
  const z = Math.max(0.12, Math.min(0.98, depthAt(landY) + (Math.random() - 0.5) * 0.08));
  const x = Math.max(0.05, Math.min(WORLD - 0.05, unproject(sx, z) + (Math.random() - 0.5) * 0.1));
  // Don't drop a seed right on top of another plant.
  if (field.plants.some((p) => !p.cut && Math.abs(p.x - x) < 0.035 && Math.abs(p.z - z) < 0.05)) return;
  const kind = takeSeed();
  if (!kind) return;
  field.seeds.push({ x, z, t: 0, dur: 0.45 + Math.random() * 0.2, fromX: sx + (Math.random() - 0.5) * 10, fromY: sy, arc: 0, species: kind, by: visitor ? { look: visitor.look, shirt: visitor.shirt, pants: visitor.pants, at: visitor.at } : undefined });
  sound.play("sow");
  tally.sown++;
}

// A chop only cuts the plant you selected by pinching it.
// The open hand closes a card at once, and raising a flat hand to chop shows an open hand,
// so a chop still cuts the plant you selected if its card closed in the last few seconds.
const CHOP_AFTER_CLOSE = 4;
let lastSelected = null;
let lastSelectedAt = -99;
function chop(sx) {
  const recent = lastSelected && !lastSelected.cut && performance.now() / 1000 - lastSelectedAt < CHOP_AFTER_CLOSE;
  const p = infoPlant || (recent ? lastSelected : null);
  // A bug near the chop (or on the selected plant) gets a slipper instead: no plant is cut.
  sound.play("chop");
  if (creatures.shoo(sx, p)) return;
  if (!p || p.cut) { toast("Point at a plant first to choose what to cut."); return; }
  const sp = SPECIES[p.species];
  effects.push({ type: "slash", x: plantScreen(p).x, t: 0 });
  p.cut = { t: 0, dir: Math.random() < 0.5 ? -1 : 1 };
  sound.play("cut");
  tally.cut++;
  show.cut(p.species);
  if (SPECIES[p.species].kind === "weed") show.act("weeds");
  hideInfo();
  if (p.dead) {
    // One chop clears every dead plant around it.
    const more = field.plants.filter((q) => q !== p && q.dead && !q.cut && Math.abs(q.x - p.x) < 0.4 && Math.abs(q.z - p.z) < 0.3);
    for (const q of more) q.cut = { t: -Math.random() * 0.3, dir: Math.random() < 0.5 ? -1 : 1 };
    toast(more.length ? `You cleared ${more.length + 1} dead plants.` : `You cleared a dead ${sp.name.toLowerCase()}.`, "good");
  }
  else if (sp.kind === "weed") toast(`You cut down ${a(sp.name.toLowerCase())}. Good.${bookDone(p.species, 1)}`, "good");
  else if (p.barren) toast(`You cut down ${a(sp.name.toLowerCase())} that never fruited. Good.`, "good");
  else if (p.spent) toast(`You cleared ${a(sp.name.toLowerCase())} that had given all its fruit. Good.`, "good");
  else toast(`You cut down a healthy ${sp.name.toLowerCase()}.`, "bad");
}

// The plant book: opening a plant's card finds its page; picking it (or cutting a weed) fills
// it in. bookDone returns the line to add to that moment's message, the first time.
function bookMeet(species) {
  if (SHOW || !book.meet(profile, species)) return;
  book.choose(species);
  toast(`${SPECIES[species].name}: a new page in your plant book.`, "good");
  renderInventory();
  save();
}
function bookDone(species, count) {
  if (SHOW) return "";
  const first = book.complete(profile, species, count);
  if (first) book.choose(species);
  renderInventory();
  save();
  return first ? " Its page in your plant book is complete." : "";
}

function showInfo(p) {
  bookMeet(p.species);
  if (p !== infoPlant) sound.play("select");
  infoPlant = p;
  lastSelected = p;
  lastSelectedAt = performance.now() / 1000;
  renderInfo();
  $("info").hidden = false;
}

function hideInfo() {
  if (infoPlant) { lastSelected = infoPlant; lastSelectedAt = performance.now() / 1000; sound.play("close"); }
  infoPlant = null;
  $("info").hidden = true;
}

function setText(id, text) {
  const el = $(id);
  if (el.textContent !== text) el.textContent = text;
  return el;
}

// The plant card: name, a real photo, what it's doing and needs (sun and rain clocks),
// what it is, and the one thing to do.
function renderInfo() {
  if (!infoPlant) return;
  const p = infoPlant;
  const sp = SPECIES[p.species];
  const d = describe(p);
  const card = $("info");
  setText("info-name", d.name);
  // Under the name, as on the photo card: "Solanum lycopersicum · Crop". The tag on the
  // photo only shows when it needs cutting down.
  const kind = d.kind === "weed" ? "Weed" : sp.gift ? "Gift" : sp.wild ? "Wild" : "Crop";
  setText("info-latin", d.latin ? `${d.latin} · ${kind}` : kind);
  setText("info-kind", d.bad ? "Cut it down" : "");
  card.dataset.bad = d.bad ? "true" : "false";

  const real = PLANT_INFO[p.species];
  const photo = real?.photos[p.id % real.photos.length];
  card.dataset.photo = photo ? "true" : "false";
  $("info-img").hidden = !photo;
  if (photo && $("info-img").getAttribute("src") !== photo.src) {
    $("info-img").src = photo.src;
    $("info-img").alt = `A real ${d.name.toLowerCase()} plant`;
  }
  setText("info-credit", photo ? `Photo: ${photo.credit.replace(/, uploaded by .*/, "").replace(/^\(c\) /, "")} · iNaturalist` : "");

  const bug = creatures.pests.find((x) => x.plant === p);
  const waiting = !SHOW && !p.dead && p.water < RULES.wiltAfter;
  const status = bug ? `A ${bug.kind} is eating it! Karate chop to shoo it.` : `${d.status} ${waiting ? "It's thirsty, and waiting for rain." : d.water}`.trim();
  setText("info-status", status).dataset.tone = bug ? "bad" : "";
  renderClocks(p);
  setText("info-about", d.about);

  const keys = document.body.dataset.mode !== "camera";
  let hint;
  if (isRipe(p)) hint = keys ? "Click it again to pick the fruit." : "Point away, then back at it, to pick.";
  else if (d.bad) hint = keys ? "Press C to cut it down." : "Karate chop to cut it down.";
  else if (bug) hint = keys ? "Press C to shoo the bug." : "Karate chop to shoo the bug.";
  else hint = keys ? "Click it again to close." : "Point, then make a fist, to close.";
  setText("info-hint", hint);
}

// How much sun and rain a plant needs to reach its next stage, as two little clocks.
// Times assume full sun or full rain (the gauges show what you're actually giving it).
const fmtSecs = (s) => (s < 60 ? `${Math.max(1, Math.round(s))}s` : `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`);
function clockSvg(k, color) {
  const r = 15;
  const a = Math.min(0.9999, Math.max(0, k)) * Math.PI * 2;
  const x = 18 + r * Math.sin(a);
  const y = 18 - r * Math.cos(a);
  const wedge = k <= 0 ? "" : `<path d="M18 18 L18 ${18 - r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z" fill="${color}"/>`;
  return `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${r}" fill="#fff" stroke="#26301f" stroke-width="2"/>${wedge}<circle cx="18" cy="18" r="${r}" fill="none" stroke="#26301f" stroke-width="2"/></svg>`;
}
function renderClocks(p) {
  const el = $("info-clocks");
  const sp = SPECIES[p.species];
  if (p.dead || sp.kind === "weed" || p.barren || p.spent) { el.hidden = true; return; }
  const grow = (env.growMul ?? 1) * (1 - 0.9 * (env.drown || 0));
  let sun, stage, done;
  if (p.growth < 1) { done = p.growth; sun = (1 - p.growth) / (sp.rate * grow); stage = "to grow up"; }
  else if (p.fruit < 1) { done = p.fruit; sun = (1 - p.fruit) / (RULES.ripenRate * grow); stage = "to ripen"; }
  else { el.hidden = true; return; }
  // 0.4 is where describe() starts saying "Well watered", so the two never disagree.
  const needRain = p.water < 0.4;
  const rain = needRain ? (0.4 - p.water) / RULES.rainRate : 0;
  const waterK = Math.min(1, p.water / 0.4);
  el.hidden = false;
  // Each tile: the clock (how far along it is), the seconds big beside it, and what for.
  el.innerHTML =
    `<div class="clock clock-sun">${clockSvg(done, "#ffc23a")}<strong>${fmtSecs(sun)}</strong><span>of sun ${stage}</span></div>` +
    `<div class="clock clock-rain">${clockSvg(waterK, "#5f9fe4")}${needRain ? `<strong>${fmtSecs(rain)}</strong><span>of rain to drink its fill</span>` : "<strong>Watered</strong><span>no rain needed now</span>"}</div>`;
}

// Pinch (or click) a plant to select it and open its card; a ripe plant is picked as well.
// Pinching another plant moves the card to it; pinching empty ground (or the same plant,
// when there's nothing to pick) closes it.
function pinch(sx, sy) {
  const p = pickAt(sx, sy);
  if (!p || (p === infoPlant && !isRipe(p))) { hideInfo(); return; }
  if (isRipe(p)) pick(p);
  showInfo(p);
}

// With the camera, the card stays open while someone is there to read it (they close it by
// pointing, then making a fist). It closes by itself only when nobody has been in view for a
// few seconds, or the hand has been away from the plant for a long while.
const INFO_NOBODY = 3;
const INFO_AWAY = 30;
let infoAway = 0;
let infoNobody = 0;
function updateInfoAway(dt, c, hover) {
  if (!infoPlant || document.body.dataset.mode !== "camera") { infoAway = 0; infoNobody = 0; return; }
  const st = gestures && gestures.state;
  const someone = st && (st.bodySeen || st.handsSeen > 0);
  infoNobody = someone ? 0 : infoNobody + dt;
  infoAway = c.visible && c.hand && hover === infoPlant ? 0 : infoAway + dt;
  if (infoNobody > INFO_NOBODY || infoAway > INFO_AWAY) hideInfo();
}

// Hover to select (camera only): hold the hand cursor over a plant and a ring fills; when
// it's full the plant is selected, as with a pinch. Off unless the address has ?hover=on:
// only a pinch opens a plant's card.
const DWELL_TIME = 1.1;
const dwellOn = new URLSearchParams(location.search).get("hover") === "on";
const dwell = { plant: null, t: 0, done: false };
// Hover only counts from an open, resting hand: not while dragging or for a moment after
// (the view is still gliding and plants slide under the cursor), and not mid-pinch or OK sign.
const DWELL_AFTER_DRAG = 1.0;
// Pointing works the same way, but only while you point, and a little faster: rest your
// fingertip on a plant and it's selected (and picked, if it's ripe).
const POINT_TIME = 0.7;
function updateDwell(dt, c, hover) {
  const st = gestures && gestures.state;
  const sinceDrag = st ? performance.now() / 1000 - (st.dragEndedAt ?? -10) : 99;
  const viewMoving = field.camTarget !== null || Math.abs(field.camV || 0) > 0.05 || edgePan.v !== 0;
  const handReady = c.pose !== "fist" && c.pose !== "pinch" && c.pose !== "ok";
  const pointing = st && st.active === "point" && c.pose === "point";
  const hovering = dwellOn && st && c.hand && !c.fist && handReady && !st.active;
  const usable = show.playing() && st && c.visible && c.hand && (pointing || hovering) && sinceDrag > DWELL_AFTER_DRAG && !viewMoving && !seedPicker.open && !seedPoint.el;
  let target = usable ? hover : null;
  dwell.need = pointing ? POINT_TIME : DWELL_TIME;
  // Pointing is sticky: once a plant is being filled, it stays the target while the fingertip
  // is anywhere near it, and a moment of lost tracking (or no plant under it) doesn't reset it.
  if (pointing && dwell.plant && !dwell.plant.cut && target !== dwell.plant) {
    const near = pickAt(c.x * W, c.y * H, 120) === dwell.plant;
    if (near || (!target && (dwell.lostFor = (dwell.lostFor || 0) + dt) < 0.35)) target = dwell.plant;
  }
  if (target === dwell.plant) dwell.lostFor = 0;
  if (!usable && dwell.plant && (dwell.lostFor = (dwell.lostFor || 0) + dt) < 0.35) return;
  if (target !== dwell.plant) { dwell.plant = target; dwell.t = 0; dwell.done = false; dwell.lostFor = 0; return; }
  if (!target || dwell.done) return;
  dwell.t += dt;
  if (dwell.t >= dwell.need) {
    dwell.done = true;
    if (isRipe(target)) pick(target);
    if (infoPlant === target) renderInfo();
    else showInfo(target);
  }
}
function drawDwell(c) {
  if (!dwell.plant || dwell.done || dwell.t < 0.1) return;
  const k = Math.min(1, dwell.t / (dwell.need || DWELL_TIME));
  const x = c.x * W;
  const y = c.y * H;
  ctx.save();
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const HAND_SIZE_KEY = "human-nature-hand-min-size";
const HEIGHT_KEY = "human-nature-height-ref";
// The gesture check overlay: press D (or add ?debug) to see what the camera reads.
let debugOn = new URLSearchParams(location.search).has("debug");
function drawDebug() {
  if (!debugOn || !gestures) { $("debug-text").hidden = true; return; }
  if (!gestures.state.ready) {
    $("debug-text").hidden = false;
    $("debug-text").textContent = `models still loading: ${$("gesture-label").textContent || "…"}`;
    return;
  }
  const st = gestures.state;
  const d = st.debug;
  const ago = d.lastEvent ? (performance.now() / 1000 - d.lastEvent.t).toFixed(1) : "-";
  const lines = [
    `body ${st.bodySeen ? "seen" : "NOT SEEN"} · hands ${st.handsSeen} · running: ${st.active || "nothing"}${d.quiet > 0 ? ` (quiet ${d.quiet.toFixed(1)}s)` : ""}`,
    `sun: O ${d.o.o ? "YES" : "no"} · arms stretched ${d.o.rays ? "YES" : "no"} · open hands wide ${d.handRays ? "YES" : "no"} · held ${(d.oTime || 0).toFixed(2)}s${d.o.seen.length ? ` · can't see ${d.o.seen.join(", ")}` : ""}`,
    `rain: praying ${d.pray ? "YES" : "no"} · close-up praying ${d.handPray ? "YES" : "no"} · time-out T ${d.t ? "YES" : "no"} · thumbs up ${d.thumbs ?? 0} · ${st.locked ? "visit on" : "waiting for thumbs up"}`,
    d.guide ? `guide: peace ${d.guide.peace} (raw ${d.guide.raw}) · ${Math.round((st.guideProgress || 0) * 100)}%` : "guide: -",
    d.exit ? `leave: rock on ${d.exit.rock} (raw ${d.exit.raw}) · ${Math.round((st.exitProgress || 0) * 100)}%` : "leave: (starts after the thumbs up)",
    `hands count when bigger than ${gestures.handMinSize().toFixed(3)} ([ closer only, ] further away)${st.farHands ? ` · ignoring ${st.farHands} hand${st.farHands > 1 ? "s" : ""} too far back` : ""}`,
    (() => { const ht = gestures.height(); return `height: ${ht.shoulders == null ? "no shoulders seen" : `shoulders ${Math.round(ht.shoulders * 100)}% down`} · set for ${Math.round(ht.ref * 100)}% (H sets it) · pointer moved ${Math.round(ht.shift * 100)}%`; })(),
    `hand model: ${st.handRate ? `${st.handRate.toFixed(1)} readings/s` : "no readings yet"}${st.handRate && st.handRate < 6 ? " (slow)" : ""}`,
    `last gesture: ${d.lastEvent ? `${d.lastEvent.type}, ${ago}s ago` : "none yet"}`,
    `hover to select: ${dwellOn ? "on" : "off"}`,
    // Each hand: settled pose (raw this frame), finger bends index/middle/ring/pinky in degrees
    // (straight < 70, curled > 140), thumb-to-index gap and index-tip-to-palm, in palm sizes.
    ...(d.hands || []).map((h, i) => `hand ${i + 1}: ${h.pose.toUpperCase()} (raw ${h.raw}) · size ${(h.size ?? 0).toFixed(3)} · bend ${h.bend.map((b) => Math.round(b)).join("/")} · touch ${h.touch.toFixed(2)} · tip-palm ${h.tipPalm.toFixed(2)} · fold ${h.fold3.toFixed(2)} 3D / ${h.fold2.toFixed(2)} flat · index ${h.idxFold3.toFixed(2)} / ${h.idxFold2.toFixed(2)} (fist < 1) · out ${h.out.map((o) => (o ? "▲" : "·")).join("")} · thumb ${h.thumbUp ? "UP" : "no"} (${h.folded} folded, len ${(h.thumbLen ?? 0).toFixed(2)}, clear of fingers ${(h.thumbGap ?? 0).toFixed(2)} (up > 0.3))${h.has3D ? "" : " · 2D only"}`),
  ];
  // Off the playing screen the canvas is covered, so the lines go in a box on top instead.
  const box = $("debug-text");
  box.hidden = document.body.dataset.stage === "playing" || !SHOW;
  if (!box.hidden) { box.textContent = lines.join("\n"); return; }
  ctx.save();
  ctx.font = "600 15px ui-monospace, Menlo, monospace";
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(12, H - 22 * lines.length - 28, w, 22 * lines.length + 16);
  ctx.fillStyle = "#fff";
  lines.forEach((l, i) => ctx.fillText(l, 24, H - 22 * (lines.length - i) - 8));
  ctx.restore();
}

function pick(p, by, name) {
  const got = harvest(p);
  if (!got) return;
  const sp = SPECIES[p.species];
  profile.fruit[p.species] = (profile.fruit[p.species] || 0) + got.count;
  profile.seeds[p.species] = (profile.seeds[p.species] || 0) + got.seeds;
  profile.harvests = (profile.harvests || 0) + 1;
  show.harvest(p.species, got.count, got.seeds);
  const s = plantScreen(p);
  const names = FRUIT_NAMES[p.species];
  const page = bookDone(p.species, got.count);
  effects.push({ type: "float", x: s.x, y: s.top, t: 0, life: 1.4, text: `+${got.count} ${got.count === 1 ? names[0] : names[1]}`, color: sp.fruit.ripe });
  sound.play(by === "helper" ? "helperPick" : "pick");
  if (by === "helper") tally.helperPicked += got.count; else tally.picked += got.count;
  const who = by === "helper" ? `${name || "A garden helper"} picked` : "You picked";
  toast(`${who} ${got.count} ${got.count === 1 ? names[0] : names[1]} and got ${got.seeds} ${sp.name.toLowerCase()} seeds back.${got.spent ? " That was its last harvest." : ""}${page}`, "good");
  renderInventory();
  save();
}

function onGesture(type, data) {
  // The time-out T works while paused too: it's how the gestures card (and its pause) closes.
  // Two thumbs up: this visitor is done, whatever is open.
  if (inside) { if (type === "shiftStart" || type === "thumbsUp") stepOutside("camera"); return; }
  if (type === "shiftStart") { if (SHOW) show.shiftStart(); return; }
  // In the photobooth, two thumbs up takes a strip and rock on (🤘) goes back to the garden;
  // nothing else happens there.
  if (booth.active()) {
    if (type === "thumbsUp") { if (data?.by === "hand") booth.close(); else booth.shoot(); }
    return;
  }
  // The plant book is open: pointing turns its pages (updateSeedPoint) and a fist closes it.
  if (modal === "book") { if (type === "fistOn" && performance.now() - bookOpenedAt > 800) closePanel(); return; }
  // Thumbs up ends the visit, but not during the practice round (it's for learning).
  if (type === "thumbsUp") { if (SHOW && show.playing() && !practice.active()) { closeControls(); hideInfo(); show.end(); } return; }
  // In practice, the T step ticks off and opens the guide card, so they see what the T does.
  if (type === "guide" && practice.current() === "t" && $("controls").hidden) { practice.did("t"); openControls(); return; }
  if (type === "guide") { if (show.playing() || !$("controls").hidden) toggleControls(); return; }
  // A closed fist closes the gestures card and carries on (once it's been up a moment).
  // Finger counts used to turn the card's pages; it's one page now, so they do nothing.
  if (type === "count") return;
  if (type === "fistOn") { if (!$("controls").hidden && performance.now() - controlsOpenedAt > 800) closeControls(); return; }
  if (paused || !show.playing()) return;
  if (type === "sun") return;
  if (type === "palm") return;
  // Waving a hand (the gust of wind) twice within a few seconds blows the practice round
  // away: it skips it. One wave alone (easy to do by accident) only says to wave again.
  if (type === "fan") {
    fanGust(data.x * W, data.y * H);
    if (practice.active()) {
      const now = performance.now() / 1000;
      if (now - practiceWaveAt < PRACTICE_WAVE_GAP) { practiceWaveAt = -99; $("practice-skip").click(); }
      else { practiceWaveAt = now; toast("Wave again to skip practice"); }
    }
    return;
  }
  if (type === "pointToFist") { if (seedPicker.open) closeSeedPicker(); else if (infoPlant) hideInfo(); return; }
  if (type === "sow") practice.did("sow");
  if (type === "drag") practice.did("look");
  if (type === "sow") sowAt(data.x * W, data.y * H);
  else if (type === "chop") chop(data.x * W);
  else if (type === "pinch") pinch(data.x * W, data.y * H);
  else if (type === "dragEnd") releaseDrag();
  else if (type === "drag") {
    // The field follows the fist like dragging with the mouse, but glides there.
    const now = performance.now() / 1000;
    if (field.camTarget === null) { field.camTarget = field.camX; field.dragVel = 0; field.dragAt = now; hideInfo(); sound.play("dragStart"); }
    const before = field.camTarget;
    field.camTarget = clampCam(field.camTarget - (data.dx * 1.2) / (0.8 * parallax(0.6)));
    const gap = Math.max(1 / 60, now - field.dragAt);
    field.dragVel += ((field.camTarget - before) / gap - field.dragVel) * 0.35;
    field.dragAt = now;
    field.camV = 0;
  }
}

// Both ends go a little further, so what's past the fences comes into view (370 Jay and the
// street in the ITP garden, the cottage and pond in the Meadow).
const clampCam = (x) => Math.max(0.4, Math.min(WORLD - 0.2, x));

// Letting go of a fist drag: the hand no longer steers. The view carries on at the speed the
// fist was moving just before it opened, and slows to a stop. A fist that had stopped moving
// before it opened leaves no fling.
// The photobooth's hidden door: an open hand held on 370 Jay St for BOOTH_HOLD seconds.
const BOOTH_HOLD = 2;
const boothDwell = { t: 0 };
function updateBoothDwell(dt, c) {
  const st = gestures && gestures.state;
  const box = jayBox;
  const over = SHOW && box && show.playing() && !practice.active() && !booth.active() && st && c.visible && c.hand
    && !c.fist && !st.active && $("controls").hidden
    && c.x * W >= box.x && c.x * W <= box.x + box.w && c.y * H >= box.y && c.y * H <= box.y + box.h;
  boothDwell.t = over ? boothDwell.t + dt : 0;
  if (boothDwell.t >= BOOTH_HOLD) { boothDwell.t = 0; booth.open(); }
}
// A ring at the pointer fills while it rests on the building (only after a moment, so a hand
// passing over gives nothing away).
function drawBoothDwell(c) {
  if (boothDwell.t < 0.4 || !c.visible) return;
  const k = Math.min(1, boothDwell.t / BOOTH_HOLD);
  const x = c.x * W, y = c.y * H;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#f2c84b";
  ctx.beginPath(); ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
  ctx.restore();
}

let practiceWaveAt = -99;
const PRACTICE_WAVE_GAP = 6;   // seconds: two waves this close together skip the practice round
const GLIDE_DECAY = 0.08;   // share of the glide speed left after a second

// Edge pan: a hand held near the left or right edge of the screen moves the view that way,
// like pushing the field along (visitors did this on their own). It waits a moment first, so
// a hand passing through the edge doesn't move anything, then speeds up gently; the deeper
// into the edge, the faster. Not with a fist (that's the drag) or during another gesture.
const EDGE_ZONE = 0.13;    // share of the screen width at each side that pans
const EDGE_WAIT = 0.35;    // seconds in the edge before it starts
const EDGE_SPEED = 0.75;   // screens a second, deep in the edge
const edgePan = { side: 0, t: 0, v: 0 };
function updateEdgePan(dt) {
  const c = cursor();
  const st = gestures && gestures.state;
  const usable = window.showConfig?.edgePan !== false && show.playing() && st && c.visible && c.hand
    && !c.fist && !st.active && field.camTarget === null && !seedPicker.open;
  const side = !usable ? 0 : c.x < EDGE_ZONE ? -1 : c.x > 1 - EDGE_ZONE ? 1 : 0;
  if (side !== edgePan.side) { edgePan.side = side; edgePan.t = 0; }
  edgePan.t += dt;
  let want = 0;
  if (side && edgePan.t > EDGE_WAIT) {
    const depth = Math.min(1, (side < 0 ? EDGE_ZONE - c.x : c.x - (1 - EDGE_ZONE)) / EDGE_ZONE);
    want = side * EDGE_SPEED * (0.35 + 0.65 * depth);
  }
  edgePan.v += (want - edgePan.v) * Math.min(1, dt * (want ? 3 : 6));
  if (Math.abs(edgePan.v) < 0.005) edgePan.v = 0;
  if (edgePan.v) field.camX = clampCam(field.camX + edgePan.v * dt);
}
// While panning, a soft glow and arrow at that edge show what's happening (and that it's on
// purpose). It brightens as the hand waits, then holds while the view moves.
function drawEdgePan() {
  if (!edgePan.side) return;
  const k = Math.min(1, edgePan.t / EDGE_WAIT);
  const side = edgePan.side;
  const x0 = side < 0 ? 0 : W;
  const w = W * EDGE_ZONE;
  ctx.save();
  const g = ctx.createLinearGradient(x0, 0, x0 - side * w, 0);
  g.addColorStop(0, `rgba(255,248,220,${0.32 * k})`);
  g.addColorStop(1, "rgba(255,248,220,0)");
  ctx.fillStyle = g;
  ctx.fillRect(side < 0 ? 0 : W - w, 0, w, H);
  const ax = x0 - side * (34 + 8 * Math.sin(performance.now() / 160) * (edgePan.v ? 1 : 0));
  const ay = H * 0.5;
  ctx.globalAlpha = 0.35 + 0.65 * k;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#26301f";
  ctx.beginPath();
  ctx.moveTo(ax - side * 18, ay - 30);
  ctx.lineTo(ax, ay);
  ctx.lineTo(ax - side * 18, ay + 30);
  ctx.stroke();
  ctx.restore();
}
const FLING_WINDOW = 0.3;   // seconds after the last fist reading that its speed still counts
const COAST_AFTER = 0.12;   // seconds without a fist reading before the drag coasts on its own
const COAST_DECAY = 0.35;   // share of the coasting speed left after a second
function releaseDrag() {
  if (field.camTarget === null) return;
  const since = performance.now() / 1000 - field.dragAt;
  // Coasting (the fist was lost): carry on at the coasting speed, which has already slowed.
  const fling = field.coasting ? field.dragVel : since < FLING_WINDOW ? field.dragVel * (1 - since / FLING_WINDOW) : 0;
  field.coasting = false;
  // Plus enough to finish catching up with the fist's last spot (the view lags it a little).
  const toGo = field.camTarget - field.camX;
  field.camV = Math.max(-2.5, Math.min(2.5, fling)) + toGo * -Math.log(GLIDE_DECAY);
  field.camTarget = null;
}

// Keyboard and mouse stand in for the body when there's no camera.
// ---------- mirror ----------
// Optional: you, mirrored, in the corner, for recording the game being played.

const MIRROR_KEY = "human-nature-mirror";
let mirrorOn = localStorage.getItem(MIRROR_KEY) === "true";

function setMirror(on) {
  mirrorOn = on;
  try { localStorage.setItem(MIRROR_KEY, String(on)); } catch { /* blocked */ }
  $("camera").dataset.mirror = String(on);
  $("mirror-toggle").setAttribute("aria-pressed", String(on));
  $("mirror-toggle").textContent = on ? "Hide me" : "Show me";
}
setMirror(mirrorOn);
$("mirror-toggle").addEventListener("click", () => setMirror(!mirrorOn));

// ?mirror=character: the corner shows the visitor's 2D plant character, not the camera picture.
const CHARACTER = new URLSearchParams(location.search).get("mirror") === "character";
let cornerCharacter = null;
let cornerLast = 0;
// The same character, big in the sky: it is the sun when you make the sun, and cries the rain.
let skyCharacter = null;
let skyLast = 0;
let gardenSad = 0;   // 0..1, how badly the garden is doing (weeds, dead and fruitless plants)

function drawSkyCharacter(hy) {
  if (!CHARACTER || !gestures) return;
  skyCharacter ||= createCharacter({
    video: $("video"), canvas, bodyPts: () => gestures.state.bodyPts, backdrop: false,
    frame: (w, h) => ({ x: w / 2, y: hy + h * 0.03, unit: Math.min(w, h) * 0.36, follow: 0.3 }),
  });
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, skyLast ? now - skyLast : 0);
  skyLast = now;
  const live = field.plants.filter((p) => !p.cut);
  const bad = live.length ? live.filter(isBad).length / live.length : 0;
  gardenSad += (Math.max(0, Math.min(1, (bad - 0.3) / 0.25)) - gardenSad) * Math.min(1, dt * 0.5);
  skyCharacter.setMood({ sun: env.sun, rain: env.rain, sad: gardenSad });
  skyCharacter.draw(dt, W, H, env.time);
}

function drawMirror() {
  if (!mirrorOn || !gestures) return;
  const video = $("video");
  if (video.readyState < 2) return;
  const c = $("mirror");
  if (CHARACTER) {
    // Drawn at twice the size for a sharp picture on high-density screens.
    if (c.width !== 600) { c.width = 600; c.height = 450; }
    cornerCharacter ||= createCharacter({ video, canvas: c, bodyPts: () => gestures.state.bodyPts });
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, cornerLast ? now - cornerLast : 0);
    cornerLast = now;
    const m = c.getContext("2d");
    m.setTransform(2, 0, 0, 2, 0, 0);
    cornerCharacter.draw(dt, 300, 225, now);
    return;
  }
  const m = c.getContext("2d");
  m.save();
  m.translate(c.width, 0);
  m.scale(-1, 1);
  m.drawImage(video, 0, 0, c.width, c.height);
  m.restore();
}

// ---------- pause ----------

let paused = false;
let pausedBy = null;   // "admin" (Space / Esc) or "guide" (the gestures card)

function setPaused(on, by = "admin") {
  if (on === paused || inside) return;
  paused = on;
  pausedBy = on ? by : null;
  if (by === "admin") sound.play(on ? "pause" : "resume");
  $("pause").hidden = !(on && by === "admin");
  if (!on && !$("controls").hidden) closeControls();
  document.body.dataset.paused = String(on);
  input.sunKey = false;
  input.rainKey = false;
  if (on) save();
}

$("resume").addEventListener("click", () => setPaused(false));

window.addEventListener("keydown", (e) => {
  // Leave browser shortcuts alone (Cmd+Shift+R, Cmd+C, Ctrl+R…).
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // Typing in a box (a visitor's name and email): no shortcuts, so Space, D, G… just type.
  if (e.target.closest?.("input, textarea")) return;
  if (inside) return;
  // B: open or close the photobooth (for testing; visitors find it by hovering on 370 Jay St).
  if (e.key.toLowerCase() === "b" && !e.repeat && SHOW && show.playing()) { if (booth.active()) booth.close(); else booth.open(); e.preventDefault(); return; }
  if (booth.active() && (e.key === "Enter" || e.key === " ")) { booth.shoot(); e.preventDefault(); return; }
  // Admin pause: Esc, or Space during play (Space on the opening screen skips the wait).
  if (e.key === "Escape" || (SHOW && e.key === " " && !e.repeat && (paused || show.playing()))) {
    e.preventDefault();
    if ($("menu").open) $("menu").open = false;
    else if (seedPicker.open) closeSeedPicker();
    else if (modal) closePanel();
    else setPaused(!paused);
    return;
  }
  // B: open or close the plant book; the arrow keys turn its pages.
  if (!SHOW && e.key.toLowerCase() === "b" && !e.repeat && !paused && (!modal || modal === "book")) { if (modal) closePanel(); else openPanel("book"); e.preventDefault(); return; }
  if (modal === "book" && /^Arrow(Left|Right)$/.test(e.key)) { book.step(profile, e.key === "ArrowLeft" ? -1 : 1); showBookPage(); e.preventDefault(); return; }
  if (modal) return;
  if (/^[0-9]$/.test(e.key) && !paused && CROPS[(Number(e.key) + 9) % 10]) { chooseSeed(CROPS[(Number(e.key) + 9) % 10]); if (seedPicker.open) closeSeedPicker(); e.preventDefault(); return; }
  if (e.key.toLowerCase() === "m" && !e.repeat && gestures) { setMirror(!mirrorOn); e.preventDefault(); return; }
  if (e.key.toLowerCase() === "d" && !e.repeat && gestures) { debugOn = !debugOn; e.preventDefault(); return; }
  // [ and ]: how far from the camera hands still count (show mode). ] lets hands count from
  // further away, [ only counts hands closer. Saved on this computer.
  if ((e.key === "[" || e.key === "]") && gestures?.nearer) {
    const v = gestures.nearer(e.key === "]" ? -0.005 : 0.005);
    try { localStorage.setItem(HAND_SIZE_KEY, String(v)); } catch {}
    toast(`Hands count when bigger than ${v.toFixed(3)} (${e.key === "]" ? "further away" : "closer only"}). Press D to see each hand's size.`);
    e.preventDefault();
    return;
  }
  // H: the person in front of the camera now sets the height the pointer mapping is centred
  // on (stand at an average height, hands at your chest, and press H). Saved on this computer.
  if (e.key.toLowerCase() === "h" && !e.repeat && gestures?.setHeightRef) {
    const { shoulders } = gestures.height();
    if (shoulders == null) toast("Can't see anyone's shoulders. Stand in view and press H again.");
    else {
      const v = gestures.setHeightRef(shoulders);
      try { localStorage.setItem(HEIGHT_KEY, String(v)); } catch {}
      toast(`Height set: shoulders at ${Math.round(v * 100)}% down the camera. Others adjust from here.`);
    }
    e.preventDefault();
    return;
  }
  if (e.key.toLowerCase() === "g" && !e.repeat) { toggleControls(); e.preventDefault(); return; }
  if (e.key.toLowerCase() === "v" && !e.repeat) { sound.start(); sound.toggle(); toast(sound.muted() ? "Sound off (V to turn it back on)" : "Sound on"); e.preventDefault(); return; }
  if (paused) return;
  if (e.target.closest && e.target.closest("button, input")) return;
  const k = e.key.toLowerCase();
  if (k === "o") input.sunKey = true;
  else if (k === "r") input.rainKey = true;
  else if (k === "s" && !e.repeat) throwSeeds(input.mouse.x * W);
  else if (k === "c" && !e.repeat) chop(input.mouse.x * W);
  else if (k === "arrowleft") field.camV = -0.9;
  else if (k === "arrowright") field.camV = 0.9;
  else return;
  e.preventDefault();
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (k === "o") input.sunKey = false;
  else if (k === "r") input.rainKey = false;
});

let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  drag = { x: e.clientX, cam: field.camX, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  input.mouse = { x: e.clientX / W, y: e.clientY / H, inside: e.pointerType === "mouse" };
  if (!drag) return;
  if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
  field.camX = clampCam(drag.cam - (e.clientX - drag.x) / (W * 0.8 * parallax(0.6)));
});
canvas.addEventListener("pointerup", (e) => {
  if (drag && !drag.moved) pinch(e.clientX, e.clientY);
  drag = null;
});
canvas.addEventListener("pointerleave", () => { input.mouse.inside = false; });

// ---------- drawing ----------

function drawSky() {
  const hy = horizon();
  const sun = env.sun;
  const rain = env.rain;
  const scene = sceneFor(loc.id);
  const sky = scene.sky;
  const g = ctx.createLinearGradient(0, 0, 0, hy);
  const skyBottom = mix(mix(sky.restBottom, sky.sunBottom, sun), "#a9afb0", rain * 0.8);
  g.addColorStop(0, mix(mix(sky.restTop, sky.sunTop, sun), "#7d8790", rain * 0.8));
  g.addColorStop(1, skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, hy + 2);

  // The sun comes out when you make an O. With the sky character there, it is the sun instead.
  const characterSun = CHARACTER && skyCharacter && skyCharacter.present();
  if (sun > 0.01 && !characterSun) {
    const sx = W * 0.5;
    const sy = hy * (0.75 - 0.45 * sun);
    const r = Math.min(W, H) * 0.07;
    const halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 6);
    halo.addColorStop(0, `rgba(255,236,170,${0.55 * sun})`);
    halo.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, hy);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(env.time * 0.05);
    ctx.strokeStyle = `rgba(255,214,90,${0.7 * sun})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
      ctx.lineTo(Math.cos(a) * r * (1.8 + 0.3 * Math.sin(env.time * 2 + i)), Math.sin(a) * r * (1.8 + 0.3 * Math.sin(env.time * 2 + i)));
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,${206 + 20 * sun},${80 + 40 * sun},${Math.min(1, sun * 1.4)})`;
    ctx.fill();
  }

  // Clouds drift; rain makes them heavy and dark.
  for (const c of clouds) {
    const x = (((c.x + env.time * c.speed * (1 + rain * 2) - field.camX * 0.05) % 1.4) + 1.4) % 1.4 - 0.2;
    const cx = x * W;
    const cy = c.y * hy;
    const r = c.r * W * (1 + rain * 0.5);
    ctx.fillStyle = rgba(mix("#ffffff", "#5e6870", rain), 0.55 - sun * 0.35 + rain * 0.4);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.38, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.5, cy - r * 0.15, r * 0.6, r * 0.35, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - r * 0.55, cy + r * 0.05, r * 0.5, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSkyCharacter(hy);

  // The far landscape for this farm.
  scene.drawBack(ctx, { W, H, hy, camX: field.camX, rain, sun, time: env.time, skyBottom });
}

function drawGround() {
  const hy = horizon();
  const avgWater = field.plants.length ? field.plants.reduce((s, p) => s + p.water, 0) / field.plants.length : 0.5;
  const dryness = 1 - Math.min(1, avgWater / 0.5);
  const gr = sceneFor(loc.id).ground;
  const g = ctx.createLinearGradient(0, hy, 0, H);
  g.addColorStop(0, mix(mix(gr.far, gr.dryFar, dryness), "#7f9468", env.rain * 0.4));
  g.addColorStop(1, mix(mix(gr.near, gr.dryNear, dryness), "#56703e", env.rain * 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(0, hy, W, H - hy);
  // Furrows, receding to the horizon.
  ctx.strokeStyle = "rgba(60,70,40,0.12)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const z = Math.pow(i / 14, 1.1);
    const y = project(0, z).y;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  if (SHOW) { drawJayStreet(); drawStreet(); }
  else if (loc.id === "meadow") drawMeadowEdges({ ctx, project, env, W, H });
  drawBeds();
  for (const h of helpers.outside()) helpers.draw(h);
  drawFence();
  helpers.drawBlanket();
  return dryness;
}

// ---------- family beds ----------
// Crops of the same family growing close together become a bed: a patch of dark, worked soil
// tinted for the family, with a wooden sign. The garden sorts itself by what people plant.

const BED_STYLE = {
  "Nightshade family": { short: "Nightshades", tint: "#c8553d" },
  "Rose family": { short: "Roses", tint: "#d0456a" },
  "Daisy family": { short: "Daisies", tint: "#e0a81e" },
  "Mint family": { short: "Mints", tint: "#8a6cc9" },
  "Onion family": { short: "Onions", tint: "#c9a46a" },
  "Aloe family (succulents)": { short: "Succulents", tint: "#5f9e86" },
  "Gourd family": { short: "Gourds", tint: "#e57f25" },
  "Heath family": { short: "Heaths", tint: "#4f63b0" },
};
const FAMILY_FACTS = {
  "Nightshade family": "Tomatoes, peppers and eggplants are cousins: their flowers all have five petals joined in a star.",
  "Rose family": "Strawberries and raspberries are roses' relatives. Apples, cherries and almonds are too.",
  "Daisy family": "A sunflower 'flower' is really hundreds of tiny flowers packed into one head. Every daisy works that way.",
  "Mint family": "Basil and lavender are both mints: square stems, leaves in pairs, and scented oils.",
  "Onion family": "Onions, garlic, leeks and chives all store food in layered bulbs underground.",
  "Aloe family (succulents)": "Succulents store water in thick leaves, so they get by on very little rain.",
  "Gourd family": "Pumpkins, cucumbers and melons are all gourds: sprawling vines with big leaves and tendrils.",
  "Heath family": "Blueberries are heaths, like cranberries: they like acidic soil.",
};
const BED_NEAR_X = 0.32;
const BED_NEAR_Z = 0.26;
let beds = [];
let bedsAt = -1;
const bedsSeen = new Set();

function computeBeds() {
  const crops = field.plants.filter((p) => !p.cut && !p.dead && SPECIES[p.species].kind === "crop" && BED_STYLE[FAMILIES[p.species]]);
  const groups = new Map();
  for (const p of crops) {
    const fam = FAMILIES[p.species];
    if (!groups.has(fam)) groups.set(fam, []);
    groups.get(fam).push(p);
  }
  const out = [];
  for (const [fam, list] of groups) {
    // Single-link clusters: two plants are in one bed if a chain of close neighbours joins them.
    const seen = new Set();
    for (const start of list) {
      if (seen.has(start)) continue;
      const bed = [start];
      seen.add(start);
      for (let i = 0; i < bed.length; i++) {
        for (const q of list) {
          if (seen.has(q)) continue;
          if (Math.abs(q.x - bed[i].x) <= BED_NEAR_X && Math.abs(q.z - bed[i].z) <= BED_NEAR_Z) { seen.add(q); bed.push(q); }
        }
      }
      if (bed.length < 2) continue;
      const xs = bed.map((p) => p.x), zs = bed.map((p) => p.z);
      out.push({
        family: fam, ...BED_STYLE[fam], count: bed.length,
        x0: Math.min(...xs) - 0.09, x1: Math.max(...xs) + 0.09,
        z0: Math.max(0.02, Math.min(...zs) - 0.05), z1: Math.min(1, Math.max(...zs) + 0.05),
        species: [...new Set(bed.map((p) => p.species))],
      });
    }
  }
  beds = out;
  // A posted sign stays while its bed is there; a bed that's gone takes its sign with it.
  posted = posted.filter((sg) => beds.some((b) => inBed(b, sg)));
  // Without helpers (the classic game), signs go up by themselves.
  if (!SHOW) for (const b of beds) if (!posted.some((sg) => inBed(b, sg))) postSign(null, signSpot(b));
}

// Bed signs are put up by the helpers: a bed without one is a job (see helpers.js), and the
// sign stands where the helper put it.
let posted = [];
const inBed = (b, sg) => sg.family === b.family && sg.x >= b.x0 - 0.06 && sg.x <= b.x1 + 0.06 && sg.z >= b.z0 - 0.06 && sg.z <= b.z1 + 0.06;
const signSpot = (b) => ({ family: b.family, x: b.x0 + 0.03, z: b.z1 });
function signJob() {
  const b = beds.find((bd) => !posted.some((sg) => inBed(bd, sg)));
  return b ? signSpot(b) : null;
}
function postSign(h, job) {
  const b = beds.find((bd) => bd.family === job.family && !posted.some((sg) => inBed(bd, sg)) && job.x >= bd.x0 - 0.1 && job.x <= bd.x1 + 0.1);
  if (!b) return;
  posted.push({ ...job });
  if (bedsSeen.has(b.family)) return;
  bedsSeen.add(b.family);
  const n = b.family.replace(" (succulents)", "");
  toast(`${h?.look?.name ? `${h.look.name} put up a sign: ` : ""}${/^[AEIOU]/.test(n) ? "an" : "a"} ${n} bed! ${FAMILY_FACTS[b.family] || ""}`, "good");
}

function drawBeds() {
  const now = env.time;
  // Work out the beds once a second.
  if (bedsAt < 0 || now - bedsAt > 1) { computeBeds(); bedsAt = now; }
  // Beds are no longer drawn as patches (it made the garden busy); only their signs show.
}

// A bed's sign: a stake at the front left corner, drawn with the plants so depth is right.
function bedSigns() {
  return posted.map((sg) => ({ z: sg.z, bed: { ...BED_STYLE[sg.family], x0: sg.x - 0.03, z1: sg.z } }));
}

function drawBedSign(b) {
  const s = project(b.x0 + 0.03, b.z1);
  if (s.x < -80 || s.x > W + 80) return;
  const px = Math.max(11, Math.min(22, s.unit * 0.06));
  ctx.save();
  ctx.font = `700 ${px}px Inter, system-ui, sans-serif`;
  const label = b.short;
  const tw = ctx.measureText(label).width;
  const w = tw + px * 1.1, h = px * 1.55;
  const post = s.unit * 0.16;
  const top = s.y - post - h;
  ctx.lineJoin = "round";
  // Stake.
  ctx.fillStyle = "#a57a4c";
  ctx.strokeStyle = "#26301f";
  ctx.lineWidth = Math.max(1, px * 0.09);
  ctx.beginPath();
  ctx.rect(s.x - px * 0.14, top + h - 1, px * 0.28, post + 1);
  ctx.fill();
  ctx.stroke();
  // Plank, with a stripe of the bed's colour.
  ctx.beginPath();
  ctx.roundRect(s.x - w / 2, top, w, h, px * 0.25);
  ctx.fillStyle = "#e9d3a6";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = b.tint;
  ctx.fillRect(s.x - w / 2 + px * 0.3, top + h - px * 0.32, w - px * 0.6, px * 0.14);
  ctx.fillStyle = "#3a2a18";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, s.x, top + h * 0.45);
  ctx.restore();
}

// Past the fence at the left end of the garden: the sidewalk and 370 Jay Street, ITP's
// building (pale limestone, a grid of windows, the 4th floor lit). It stands at the back,
// just outside the left fence, so dragging the view all the way left brings it in.
const JAY_X = -0.55;      // centre, in field units
const JAY_W = 0.62;
let jayBox = null;   // the tower on screen this frame (for the photobooth), or null
function drawJayStreet() {
  const ink = "#26301f";
  jayBox = null;
  const a = project(-0.05, 0);
  if (a.x < 0) return;                      // off screen to the left
  ctx.save();
  // Paving outside the fence.
  const b = project(-0.05, 1.05);
  ctx.beginPath();
  ctx.moveTo(-10, a.y);
  ctx.lineTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(-10, b.y);
  ctx.closePath();
  ctx.fillStyle = mix("#c9c4b6", "#9a978d", env.rain * 0.5);
  ctx.fill();
  ctx.strokeStyle = "rgba(38,48,31,0.18)";
  ctx.lineWidth = 1;
  for (let z = 0.1; z < 1; z += 0.12) {
    const p = project(-0.05, z);
    ctx.beginPath(); ctx.moveTo(-10, p.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  }
  // The tower.
  const l = project(JAY_X - JAY_W / 2, 0);
  const r = project(JAY_X + JAY_W / 2, 0);
  const w = r.x - l.x;
  const h = Math.min(horizon() * 0.88, w * 1.6);   // keep the roof on screen
  const x = l.x;
  const base = l.y + 2;
  const top = base - h;
  jayBox = { x, y: top, w, h };
  const lw = Math.max(1.5, w * 0.012);
  ctx.lineJoin = "round";
  ctx.fillStyle = mix("#ece6d6", "#b7b3a8", env.rain * 0.45);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.fillRect(x, top, w, h);
  ctx.strokeRect(x, top, w, h);
  ctx.fillStyle = mix("#ddd5c1", "#aaa69b", env.rain * 0.45);
  ctx.fillRect(x - w * 0.03, top - h * 0.02, w * 1.06, h * 0.025);
  ctx.strokeRect(x - w * 0.03, top - h * 0.02, w * 1.06, h * 0.025);
  const floors = 13, cols = 9;
  const fh = (h * 0.82) / floors;      // the bottom of the facade is the lobby
  const cw = w / cols;
  const glass = mix("#9db2bd", "#6f7f88", env.rain * 0.5);
  ctx.lineWidth = Math.max(1, lw * 0.5);
  let itpY = 0;
  for (let f = 0; f < floors; f++) {
    const fy = top + h * 0.04 + f * fh;
    const itp = f === floors - 4;            // the 4th floor up
    if (itp) itpY = fy + fh / 2;
    ctx.fillStyle = itp ? "#ffd27a" : glass;
    for (let c = 0; c < cols; c++) {
      const wx = x + c * cw + cw * 0.22;
      ctx.fillRect(wx, fy + fh * 0.22, cw * 0.56, fh * 0.58);
      ctx.strokeRect(wx, fy + fh * 0.22, cw * 0.56, fh * 0.58);
    }
  }
  // Front doors, centred on JAY_X (where helpers come and go). Two glass doors that swing
  // open, showing the warm lobby, while a helper passes through.
  const dw = w * 0.24, dh = h * 0.075;
  const dx = project(JAY_X, 0).x - dw / 2, dy = base - dh;
  const open = helpers.door ? helpers.door.open : 0;
  ctx.lineWidth = lw;
  ctx.fillStyle = mix("#3e4a38", "#ffe2a0", open);
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeRect(dx, dy, dw, dh);
  // Each leaf narrows as it swings in.
  const leaf = (dw / 2) * (1 - 0.8 * open);
  ctx.fillStyle = mix("#6f8792", "#5b6e77", env.rain * 0.4);
  ctx.fillRect(dx, dy, leaf, dh);
  ctx.strokeRect(dx, dy, leaf, dh);
  ctx.fillRect(dx + dw - leaf, dy, leaf, dh);
  ctx.strokeRect(dx + dw - leaf, dy, leaf, dh);
  // An awning over the doors.
  ctx.fillStyle = "#3f5a33";
  ctx.fillRect(dx - dw * 0.12, dy - dh * 0.22, dw * 1.24, dh * 0.18);
  ctx.strokeRect(dx - dw * 0.12, dy - dh * 0.22, dw * 1.24, dh * 0.18);
  // A small tag on the lit floor.
  const fs = Math.max(11, Math.round(w * 0.07));
  ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
  const label = "ITP · 4th floor";
  const tw = ctx.measureText(label).width + fs;
  const tx = x + w + w * 0.06;
  ctx.beginPath(); ctx.moveTo(x + w, itpY); ctx.lineTo(tx, itpY); ctx.stroke();
  ctx.fillStyle = "#fdfcf6";
  ctx.beginPath();
  ctx.roundRect(tx, itpY - fs * 0.9, tw, fs * 1.8, fs * 0.4);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textBaseline = "middle";
  ctx.fillText(label, tx + fs / 2, itpY + 1);
  ctx.font = `600 ${Math.round(fs * 0.85)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("370 JAY", x + w / 2, base - h * 0.13);
  ctx.restore();
}

// Past the right fence: a sidewalk and a two-way street running from the horizon toward you.
// Cars in the near lane come straight at you, grow, and sweep off the bottom of the screen;
// cars in the far lane drive away into the distance. Mostly yellow cabs, now and then a city
// bus (370 Jay was the transit authority's headquarters). Headlights on in the rain.
const ST = { walk0: WORLD + 0.05, road0: WORLD + 0.17, road1: WORLD + 0.85, walk1: WORLD + 0.98 };
const LANE_TOWARD = WORLD + 0.34;   // drivers keep right, so oncoming traffic is on the left
const LANE_AWAY = WORLD + 0.68;
const cars = [];
let carClock = 0, nextCar = 2, carLast = 0;
function stepCars() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, carLast ? now - carLast : 0);
  carLast = now;
  if (paused) return;
  carClock += dt;
  if (carClock > nextCar) {
    carClock = 0;
    nextCar = 3.5 + Math.random() * 6;
    const toward = Math.random() < 0.55;
    const bus = Math.random() < 0.15;
    cars.push({ toward, bus, z: toward ? -0.05 : 1.3, speed: (bus ? 0.08 : 0.11) + Math.random() * 0.04, honked: false, whooshed: false,
      color: bus ? "#2f6fb5" : Math.random() < 0.75 ? "#f5c518" : ["#e05a4f", "#f4f1ea", "#5b8fd9", "#3a3f44"][Math.floor(Math.random() * 4)] });
  }
  for (const c of cars) {
    c.z += (c.toward ? 1 : -1) * c.speed * dt;
    // A car about to sweep past you: a whoosh, and now and then a honk, if you can see it.
    if (c.toward && !c.whooshed && c.z > 0.92 && project(LANE_TOWARD, c.z).x < W) {
      c.whooshed = true;
      sound.play("car");
      if (Math.random() < 0.25) setTimeout(() => sound.play("honk"), 120);
    }
  }
  for (let i = cars.length - 1; i >= 0; i--) if (cars[i].z > 1.35 || cars[i].z < -0.08) cars.splice(i, 1);
}
function strip(x0, x1, z0, z1, fill) {
  const a = project(x0, z0), b = project(x1, z0), c = project(x1, z1), d = project(x0, z1);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function drawCar(c) {
  const ink = "#26301f";
  const lane = c.toward ? LANE_TOWARD : LANE_AWAY;
  const p = project(lane, Math.max(0, c.z));
  // Sized like everything else in the field (project's unit), so far cars are small.
  const w = (c.bus ? 0.72 : 0.56) * p.unit;
  const h = w * (c.bus ? 0.95 : 0.62);
  if (p.x + w < 0 || p.x - w > W) return;
  const x = p.x - w / 2, y = p.y - h;
  const lw = Math.max(1, w * 0.02);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  // Shadow, wheels, body.
  ctx.fillStyle = "rgba(20,25,20,0.25)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.58, h * 0.08, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1f2422";
  ctx.fillRect(x + w * 0.06, p.y - h * 0.16, w * 0.16, h * 0.18);
  ctx.fillRect(x + w * 0.78, p.y - h * 0.16, w * 0.16, h * 0.18);
  const body = mix(c.color, "#6b706c", env.rain * 0.3);
  ctx.fillStyle = body;
  ctx.beginPath();
  if (c.bus) ctx.roundRect(x, y, w, h * 0.92, w * 0.06);
  else {
    // A cab from the front or back: the cabin narrower on top of the body.
    ctx.moveTo(x, p.y - h * 0.12);
    ctx.lineTo(x, y + h * 0.45);
    ctx.lineTo(x + w * 0.16, y + h * 0.1);
    ctx.lineTo(x + w * 0.84, y + h * 0.1);
    ctx.lineTo(x + w, y + h * 0.45);
    ctx.lineTo(x + w, p.y - h * 0.12);
    ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  // Windscreen (or the back window).
  ctx.fillStyle = mix("#a9c4d4", "#7f8f98", env.rain * 0.5);
  ctx.beginPath();
  if (c.bus) ctx.roundRect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.4, w * 0.03);
  else { ctx.moveTo(x + w * 0.12, y + h * 0.44); ctx.lineTo(x + w * 0.22, y + h * 0.17); ctx.lineTo(x + w * 0.78, y + h * 0.17); ctx.lineTo(x + w * 0.88, y + h * 0.44); ctx.closePath(); }
  ctx.fill(); ctx.stroke();
  // Lights: headlights toward you, red tail lights going away.
  const ly = c.bus ? y + h * 0.7 : y + h * 0.6;
  const lr = w * 0.07;
  const on = c.toward ? (env.rain > 0.2 ? "#fff6c8" : "#f4f1ea") : "#e0503e";
  if (c.toward && env.rain > 0.2) {
    ctx.fillStyle = "rgba(255,246,200,0.35)";
    for (const lx of [x + w * 0.16, x + w * 0.84]) { ctx.beginPath(); ctx.arc(lx, ly, lr * 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = on;
  for (const lx of [x + w * 0.16, x + w * 0.84]) { ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  if (!c.bus) {
    // Grille or plate, and the cab's roof light.
    ctx.fillStyle = c.toward ? "#3a3f44" : "#f4f1ea";
    ctx.fillRect(x + w * 0.34, ly - h * 0.06, w * 0.32, h * 0.12);
    ctx.strokeRect(x + w * 0.34, ly - h * 0.06, w * 0.32, h * 0.12);
    if (c.color === "#f5c518") {
      ctx.fillStyle = "#fdfcf6";
      ctx.fillRect(x + w * 0.38, y - h * 0.02, w * 0.24, h * 0.12);
      ctx.strokeRect(x + w * 0.38, y - h * 0.02, w * 0.24, h * 0.12);
    }
  } else {
    ctx.fillStyle = "#f4f1ea";
    ctx.fillRect(x + w * 0.2, y + h * 0.53, w * 0.6, h * 0.1);
    ctx.strokeRect(x + w * 0.2, y + h * 0.53, w * 0.6, h * 0.1);
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.max(8, Math.round(h * 0.075))}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.toward ? "B57 JAY ST" : "NOT IN SERVICE", x + w / 2, y + h * 0.585);
  }
  ctx.restore();
}
function drawStreet() {
  stepCars();
  if (project(ST.walk0, 1).x > W && project(ST.walk0, 0).x > W) return;   // off screen to the right
  const wet = env.rain * 0.5;
  strip(ST.walk0, ST.road0, 0, 1.4, mix("#c9c4b6", "#9a978d", wet));
  strip(ST.road0, ST.road1, 0, 1.4, mix("#6b706c", "#4f5451", wet));
  strip(ST.road1, ST.walk1, 0, 1.4, mix("#c9c4b6", "#9a978d", wet));
  strip(ST.walk1, WORLD + 3, 0, 1.4, mix("#b9b4a6", "#8e8b82", wet));
  // Curbs, edge lines and the double yellow line down the middle, receding.
  const line = (x, color, width, dash) => {
    for (let z = 0; z < 1.4; z += dash ? 0.09 : 1.4) {
      const a = project(x, z), b = project(x, Math.min(1.4, z + (dash ? 0.05 : 1.4)));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineWidth = Math.max(1, width * b.unit);
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.lineCap = "butt";
  line(ST.road0, "#26301f", 0.012, false);
  line(ST.road1, "#26301f", 0.012, false);
  line(ST.road0 + 0.03, "#f4f1ea", 0.008, false);
  line(ST.road1 - 0.03, "#f4f1ea", 0.008, false);
  const mid = (ST.road0 + ST.road1) / 2;
  line(mid - 0.012, "#f2c84b", 0.007, false);
  line(mid + 0.012, "#f2c84b", 0.007, false);
  // Crosswalk stripes near the back.
  for (let i = 0; i < 9; i++) {
    const x0 = ST.road0 + 0.04 + i * 0.072;
    strip(x0, x0 + 0.04, 0.03, 0.09, "rgba(244,241,234,0.85)");
  }
  ctx.restore();
  // Cars, far ones first.
  for (const c of [...cars].sort((a, b) => a.z - b.z)) drawCar(c);
}

// A wooden post-and-rail fence around the back and the two sides of the field, in perspective.
const FENCE_STEP = 0.14;
function drawFence() {
  const wood = mix("#b88a5a", "#7d7466", env.rain * 0.4);
  const ink = "#26301f";
  const posts = [];
  // Along the back, then down each side toward you.
  // The back fence has a gap for the gate, with a post on each side.
  const gl = GATE_X - GATE_W / 2;
  const gr = GATE_X + GATE_W / 2;
  const backL = [];
  const backR = [];
  for (let x = -0.05; x < gl - 0.02; x += FENCE_STEP) backL.push(project(x, 0));
  backL.push(project(gl, 0));
  backR.push(project(gr, 0));
  for (let x = gr + FENCE_STEP; x < WORLD + 0.05 - FENCE_STEP * 0.3; x += FENCE_STEP) backR.push(project(x, 0));
  // The corner post, exactly where the right side fence starts (the steps from the gate
  // don't land on it, which left a gap at the corner).
  backR.push(project(WORLD + 0.05, 0));
  const side = (x) => { const ps = []; for (let z = 0; z <= 1.0001; z += 0.09) ps.push(project(x, z)); return ps; };
  const runs = [backL, backR, side(-0.05), side(WORLD + 0.05)];
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const run of runs) {
    // Rails first, behind the posts.
    for (const rail of [0.55, 0.85]) {
      ctx.beginPath();
      run.forEach((p, i) => {
        const y = p.y - p.unit * 0.32 * rail;
        if (i === 0) ctx.moveTo(p.x, y); else ctx.lineTo(p.x, y);
      });
      const w = Math.max(1.5, run[run.length - 1].unit * 0.022);
      ctx.lineWidth = w + 2.4;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.lineWidth = w;
      ctx.strokeStyle = wood;
      ctx.stroke();
    }
    for (const p of run) posts.push(p);
  }
  // Posts, far to near.
  posts.sort((a, b) => a.y - b.y);
  for (const p of posts) {
    if (p.x < -40 || p.x > W + 40) continue;
    const h = p.unit * 0.36;
    const w = Math.max(2.5, p.unit * 0.04);
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y);
    ctx.lineTo(p.x - w / 2, p.y - h + w * 0.4);
    ctx.lineTo(p.x, p.y - h);
    ctx.lineTo(p.x + w / 2, p.y - h + w * 0.4);
    ctx.lineTo(p.x + w / 2, p.y);
    ctx.closePath();
    ctx.fillStyle = wood;
    ctx.fill();
    ctx.lineWidth = Math.max(1, p.unit * 0.008);
    ctx.strokeStyle = ink;
    ctx.stroke();
  }
  drawGate(wood, ink);
  ctx.restore();
}

// The garden gate: a little picket panel hinged on the left post that swings in toward you
// when a helper comes or goes.
const GATE_X = WORLD / 2;
const GATE_W = 0.14;
function drawGate(wood, ink) {
  const open = helpers.gate.open;
  const ang = open * Math.PI * 0.45;
  const hx = GATE_X - GATE_W / 2;
  const a = project(hx, 0);
  const b = project(hx + Math.cos(ang) * GATE_W, Math.sin(ang) * GATE_W * 1.2);
  const h1 = a.unit * 0.3;
  const h2 = b.unit * 0.3;
  // Frame and pickets.
  const lw = Math.max(1.5, a.unit * 0.02);
  const line = (x1, y1, x2, y2) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = lw + 2.4; ctx.strokeStyle = ink; ctx.stroke();
    ctx.lineWidth = lw; ctx.strokeStyle = wood; ctx.stroke();
  };
  for (const r of [0.2, 0.85]) line(a.x, a.y - h1 * r, b.x, b.y - h2 * r);
  line(a.x, a.y - h1 * 0.2, b.x, b.y - h2 * 0.85); // brace
  for (let i = 0; i <= 4; i++) {
    const k = i / 4;
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    const h = h1 + (h2 - h1) * k;
    line(x, y - h * 0.05, x, y - h * 1.02);
  }
}

function drawGrassBlade(b, dryness) {
  if (b.x < -0.05 || b.x > WORLD + 0.05) return;   // no grass on the paving outside the fences
  const s = project(b.x, b.z);
  if (s.x < -20 || s.x > W + 20) return;
  const h = s.unit * b.h * 2.2;
  const sway = Math.sin(env.time * 1.6 + b.x * 9) * (0.15 + env.wind * 0.3);
  const gc = sceneFor(loc.id).grass;
  ctx.strokeStyle = mix(mix(gc[0], gc[1], b.tint), "#b5a560", dryness * 0.8);
  ctx.lineWidth = Math.max(0.6, s.scale * 1.6);
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.quadraticCurveTo(s.x + (b.lean + sway) * h * 0.3, s.y - h * 0.6, s.x + (b.lean + sway) * h * 0.7, s.y - h);
  ctx.stroke();
}

function drawRain() {
  if (env.rain < 0.02) return;
  const n = Math.floor(drops.length * env.rain);
  ctx.strokeStyle = `rgba(210,225,240,${0.35 + env.rain * 0.3})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const d = drops[i];
    const x = d.x * W;
    const y = d.y * H;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3 * d.s, y + 16 * d.s);
  }
  ctx.stroke();
}

function drawSeeds() {
  for (const s of field.seeds) {
    const k = Math.min(1, s.t / s.dur);
    const end = project(s.x, s.z);
    const x = s.fromX + (end.x - s.fromX) * k;
    const from = s.fromY ?? H;
    // Thrown seeds fly in an arc; sown seeds just fall, speeding up.
    const kk = s.arc ? k : k * k;
    const x2 = s.arc ? x : s.fromX + (end.x - s.fromX) * kk;
    const y = from + (end.y - from) * kk - Math.sin(k * Math.PI) * H * (s.arc ?? 0.35);
    ctx.beginPath();
    ctx.ellipse(x2, y, 4 + 3 * (1 - k), 3 + 2 * (1 - k), k * 6, 0, Math.PI * 2);
    ctx.fillStyle = "#6b4a2e";
    ctx.fill();
  }
}

function drawEffects(dt) {
  effects = effects.filter((e) => (e.t += dt) < (e.life || 0.4));
  for (const e of effects) {
    if (e.type === "float") {
      const k = e.t / e.life;
      ctx.save();
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `700 ${Math.round(Math.min(W, H) * 0.035)}px Caveat, cursive`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.strokeText(e.text, e.x, e.y - k * 60);
      ctx.fillStyle = e.color;
      ctx.fillText(e.text, e.x, e.y - k * 60);
      ctx.restore();
      continue;
    }
    if (e.type === "slash") {
      const k = e.t / 0.4;
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`;
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.moveTo(e.x - 60, horizon() + H * 0.05);
      ctx.lineTo(e.x + 60, H * 0.98);
      ctx.stroke();
    }
    if (e.type === "clouds") {
      // Clouds gather over the sky and drift apart again: a prayer the sky didn't answer.
      const k = e.t / e.life;
      ctx.save();
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.35;
      ctx.fillStyle = "#5b6470";
      ctx.fillRect(0, 0, W, horizon() + H * 0.05);
      ctx.restore();
    }
    if (e.type === "gust") {
      // Wind streaks blowing out from the hand both ways.
      const k = e.t / e.life;
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * (1 - k)})`;
      ctx.lineWidth = 4 * (1 - k) + 1.5;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const y = e.y + (i - 1.5) * H * 0.05;
          const x0 = e.x + side * (40 + k * W * 0.18);
          const len = W * 0.08;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.quadraticCurveTo(x0 + side * len * 0.5, y - H * 0.02, x0 + side * len, y + (i % 2 ? 6 : -6));
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
}

// ---------- ghost hands ----------
// Your hands, floating over the field as soft white shapes with dotted joints.
// They take on each gesture: warm when you make a fist, a glow at the fingertips when you
// pinch, blue with falling drops when you show the back of your hand, wheat when you sow,
// gold as you hold the O.

const ghostCanvas = document.createElement("canvas");
const gctx = ghostCanvas.getContext("2d");
const ghostDrops = [];

function ghostLayer() {
  const w = Math.round(W * dpr);
  const h = Math.round(H * dpr);
  if (ghostCanvas.width !== w || ghostCanvas.height !== h) {
    ghostCanvas.width = w;
    ghostCanvas.height = h;
  }
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.clearRect(0, 0, w, h);
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gctx.lineCap = "round";
  gctx.lineJoin = "round";
}

function stampGhost(alpha) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(ghostCanvas, 0, 0);
  ctx.restore();
}

function drawGhostHand(hand, dt, oProgress) {
  const pts = hand.pts.map((p) => ({ x: p.x * W, y: p.y * H }));
  const size = Math.max(16, Math.hypot(pts[0].x - pts[9].x, pts[0].y - pts[9].y));
  const bone = size * 0.3;
  const fill = oProgress > 0 ? mix("#ffffff", "#ffd75e", oProgress) : hand.fist ? "#ffe3a8" : hand.back ? "#cfe5ff" : hand.sow ? "#e9d8b8" : "#ffffff";

  ghostLayer();
  for (const pass of [0, 1]) {
    gctx.strokeStyle = pass ? fill : "#2c3a26";
    gctx.fillStyle = pass ? fill : "#2c3a26";
    gctx.lineWidth = pass ? bone : bone + 4;
    gctx.beginPath();
    PALM.forEach((i, k) => (k ? gctx.lineTo(pts[i].x, pts[i].y) : gctx.moveTo(pts[i].x, pts[i].y)));
    gctx.closePath();
    gctx.fill();
    gctx.stroke();
    gctx.beginPath();
    for (const [a, b] of HAND_BONES) {
      gctx.moveTo(pts[a].x, pts[a].y);
      gctx.lineTo(pts[b].x, pts[b].y);
    }
    gctx.stroke();
  }
  stampGhost(0.55 * hand.alpha);

  // Dotted joints.
  ctx.save();
  ctx.globalAlpha = 0.75 * hand.alpha;
  ctx.fillStyle = "#2c3a26";
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.5, size * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  // A dashed outline traced around the fingertips, like a sketch.
  ctx.setLineDash([3, 6]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(44,58,38,0.7)";
  for (const tip of [4, 8, 12, 16, 20]) {
    ctx.beginPath();
    ctx.arc(pts[tip].x, pts[tip].y, bone * 0.75, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Pinch: a glow where thumb meets index.
  if (hand.pinch) {
    const x = (pts[4].x + pts[8].x) / 2;
    const y = (pts[4].y + pts[8].y) / 2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, size * 0.6);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rain: drops fall from the fingertips.
  if (hand.back && hand.alpha > 0.5) {
    for (const tip of [8, 12, 16, 20]) {
      if (Math.random() < dt * 9) ghostDrops.push({ x: pts[tip].x, y: pts[tip].y, vy: 80 + Math.random() * 60, life: 0.9 });
    }
  }

  // The gesture's name under the wrist.
  const name = hand.fist ? "fist" : hand.sow ? "sowing" : hand.pinch ? "pinch" : hand.back ? "rain" : hand.point ? "pointing" : "";
  if (name) {
    ctx.globalAlpha = hand.alpha;
    ctx.font = `700 ${Math.round(Math.max(18, size * 0.32))}px Caveat, cursive`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#2c3a26";
    ctx.fillText(name, pts[0].x, pts[0].y + size * 0.55);
  }
  ctx.restore();
}

function drawGhosts(dt) {
  if (!gestures || !gestures.state.ready) return;
  const st = gestures.state;
  // Praying hands and sun rays show as a picture in the middle, not the (often jumpy) tracked
  // hands, once the Gemini pictures exist (tools/gemini-art.mjs hands).
  ghostArt.a += ((st.art ? 1 : 0) - ghostArt.a) * Math.min(1, dt * 10);
  if (st.art) ghostArt.last = st.art;
  const shown = ghostArt.a > 0.02 && ghostArt.last && drawGestureArt(ghostArt.last, ghostArt.a);
  if (!(st.art && shown)) for (const hand of st.hands) if (hand.alpha > 0.02) drawGhostHand(hand, dt, st.oProgress);

  for (let i = ghostDrops.length - 1; i >= 0; i--) {
    const d = ghostDrops[i];
    d.life -= dt;
    d.vy += 500 * dt;
    d.y += d.vy * dt;
    if (d.life <= 0) { ghostDrops.splice(i, 1); continue; }
    ctx.fillStyle = `rgba(120,170,230,${Math.min(1, d.life * 1.5)})`;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, 2.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const ghostArt = { a: 0, last: null };
function drawGestureArt(art, alpha) {
  return drawPicture(ctx, W, H, art.kind === "pray" ? "rain" : "sun", alpha, art.on, env.time);
}

function drawCursor(c, hover) {
  // The selected plant: a ring at its base, and a dashed line up its height.
  if (infoPlant && !infoPlant.cut) {
    const s = plantScreen(infoPlant);
    const pulse = 0.5 + 0.5 * Math.sin(env.time * 4);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.half * 1.25, s.half * 0.36, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isBad(infoPlant) ? `rgba(194,73,43,${0.6 + 0.4 * pulse})` : `rgba(255,255,255,${0.6 + 0.4 * pulse})`;
    ctx.stroke();
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x - s.half * 1.25, s.y);
    ctx.lineTo(s.x - s.half * 1.25, s.top);
    ctx.moveTo(s.x + s.half * 1.25, s.y);
    ctx.lineTo(s.x + s.half * 1.25, s.top);
    ctx.stroke();
    ctx.restore();
  }
  if (hover && hover !== infoPlant) {
    const s = plantScreen(hover);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.half * 1.1, s.half * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = isBad(hover) ? "rgba(214,80,50,0.28)" : "rgba(255,255,255,0.35)";
    ctx.fill();
  }
  if (!c.visible || !c.hand || c.fist) return;
  // Pointing: a bold dot right on the fingertip, where the pick lands.
  if (c.pose === "point") {
    ctx.beginPath();
    ctx.arc(c.x * W, c.y * H, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(38,48,31,0.95)";
    ctx.stroke();
    return;
  }
  // A small target between thumb and index: this is where a pinch picks.
  ctx.beginPath();
  ctx.arc(c.x * W, c.y * H, 6, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(44,58,38,0.8)";
  ctx.stroke();
}

// ---------- garden creatures ----------
const creatures = createCreatures({
  ctx,
  size: () => ({ W, H }),
  horizon,
  project,
  plantScreen,
  plants: () => field.plants,
  isCrop: (p) => SPECIES[p.species].kind !== "weed",
  camX: () => field.camX,
  worldW: WORLD,
  env,
  playing: () => !inside && show.playing() && (!gestures || gestures.state.bodySeen || gestures.state.handsSeen > 0 || document.body.dataset.mode !== "camera"),
  onPest: (pest) => {
    sound.play("pest");
    const name = SPECIES[pest.plant.species].name.toLowerCase();
    toast(`A ${pest.kind} is eating the ${name}! Karate chop near it to shoo it away.`, "bad");
  },
  onShoo: (pest) => (tally.shooed++, show.act("shooed"), sound.play("slipper"), setTimeout(() => sound.play("flee"), 250), toast(pest.kind === "beetle" ? "Shoo! The beetle flew off." : "Shoo! The caterpillar ran away.", "good")),
  dropSeed: birdSeed,
});

// Garden helpers: the characters from Sammy's Visual Language card. They drop by now and
// then through the gate in the back fence to tend the garden.
const helpers = createHelpers({
  ctx,
  project,
  plantScreen,
  plants: () => field.plants,
  isCrop: (p) => SPECIES[p.species].kind !== "weed",
  isWeed: (p) => SPECIES[p.species].kind === "weed",
  isRipe,
  camX: () => field.camX,
  gateX: GATE_X,
  doorX: JAY_X,
  worldW: WORLD,
  env,
  pests: () => creatures.pests,
  shoo: (plant) => creatures.shoo(null, plant),
  pickFruit: (p, name) => pick(p, "helper", name),
  // The show: helpers do the sowing (HELPERS_SOW), keeping the field growing.
  plantSpot: (h) => (HELPERS_SOW && show.playing() ? helperPlantSpot(h) : null),
  plantSeed: (h, x, z) => helperPlant(h, x, z),
  signJob: () => (show.playing() ? signJob() : null),
  postSign: (h, job) => postSign(h, job),
  water: (p, amount) => { if (!p.wateringSound || performance.now() - p.wateringSound > 2600) { p.wateringSound = performance.now(); sound.play("water"); } p.water = Math.min(1, p.water + amount); },
  watered: (p, name) => { tally.watered++; toast(`${name || "A garden helper"} watered the ${SPECIES[p.species].name.toLowerCase()}.`, "good"); },
  arrived: (name) => toast(`${name} came by to check on the garden.`),
  picnic: (names) => toast(`${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are coming in for a picnic!`, "good"),
  pullWeed: (p, name) => {
    const who = name || "A garden helper";
    p.cut = { t: 0, dir: Math.random() < 0.5 ? -1 : 1 };
    sound.play("weed");
    if (infoPlant === p) hideInfo();
    toast(p.dead ? `${who} cleared a dead ${SPECIES[p.species].name.toLowerCase()}.` : `${who} pulled up ${a(SPECIES[p.species].name.toLowerCase())}.`, "good");
  },
});

// Fanning a hand: a gust of wind. Plants sway hard, and garden helpers near the hand wobble,
// get pushed along, or sit down on their butts.
let gust = 0;
function fanGust(sx, sy) {
  gust = 1.4;
  sound.play("gust");
  effects.push({ type: "gust", x: sx, y: sy, t: 0, life: 0.8, dir: sx < W / 2 ? 1 : -1 });
  const fell = helpers.blow(sx, sy, W);
  if (fell > 0) setTimeout(() => sound.play("fall"), 200);
  tally.knocked += Math.max(0, fell);
  if (fell > 0) toast(fell === 1 ? "Whoa! The gust knocked a helper on their butt." : "Whoa! The gust knocked them over.", "good");
  // The wind also blows the bugs away.
  const blown = creatures.blow(sx, sx < W / 2 ? 1 : -1);
  if (blown > 0) {
    tally.shooed += blown;
    show.act("shooed", blown);
    setTimeout(() => sound.play("flee"), 150);
    if (fell <= 0) toast(blown === 1 ? "Whoosh! The wind blew a bug away." : `Whoosh! The wind blew ${blown} bugs away.`, "good");
  }
}


// The current visitor's character (null between visitors).
let visitor = null;
function setVisitor(v) {
  visitor = v ? { ...v, at: Date.now() } : null;
  // The "You" badge (the visitor's cartoon) is off: the corner camera view (M) shows them instead.
  $("you-badge").hidden = true;
}

// The visitor as a character in the style of the cast, based on how they look:
//  - face: their own skin tone, made bold and vibrant like the cast's faces (same hue family,
//    more colour, a similar lightness)
//  - head: a hat if there's something on top of the head that isn't hair or the wall behind,
//    otherwise their hair colour, long if it lies on the shoulders
//  - clothes: the main colour of their top and of their bottoms (the most common colour, so
//    a pattern or logo doesn't turn it muddy)
// Only colours are read from one camera frame; nothing is saved or sent.
function makeYouLook() {
  const b = gestures && gestures.state.bodyPts;
  const video = $("video");
  if (!b || !b.left_shoulder || !b.right_shoulder || !b.nose || !video.videoWidth) return null;
  const cw = 200, ch = Math.round(200 * video.videoHeight / video.videoWidth);
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(video, 0, 0, cw, ch);
  // Points are mirrored (u = 1 - x); back to the camera picture's own pixels.
  const pixels = (u, v, ru, rv) => {
    const x = (1 - u) * cw, y = v * ch;
    const w = Math.max(3, ru * cw), h = Math.max(3, rv * ch);
    const x0 = Math.round(Math.max(0, Math.min(cw - 2, x - w / 2))), y0 = Math.round(Math.max(0, Math.min(ch - 2, y - h / 2)));
    const ww = Math.max(1, Math.min(Math.round(w), cw - x0)), hh = Math.max(1, Math.min(Math.round(h), ch - y0));
    return g.getImageData(x0, y0, ww, hh).data;
  };
  // The most common colour in a patch (colours grouped coarsely, then averaged in the group).
  const main = (u, v, ru, rv) => {
    const d = pixels(u, v, ru, rv);
    const bins = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const k = (d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5);
      const e = bins.get(k) || [0, 0, 0, 0];
      e[0] += d[i]; e[1] += d[i + 1]; e[2] += d[i + 2]; e[3]++;
      bins.set(k, e);
    }
    let best = null;
    for (const e of bins.values()) if (!best || e[3] > best[3]) best = e;
    return best ? [best[0] / best[3], best[1] / best[3], best[2] / best[3]] : null;
  };
  const diff = (a, z) => (a && z ? Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]) : 999);
  const hex = (col) => "#" + col.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const toHsl = ([r, gg, bl]) => {
    r /= 255; gg /= 255; bl /= 255;
    const mx = Math.max(r, gg, bl), mn = Math.min(r, gg, bl), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const dd = mx - mn, sat = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
    const hue = mx === r ? (gg - bl) / dd + (gg < bl ? 6 : 0) : mx === gg ? (bl - r) / dd + 2 : (r - gg) / dd + 4;
    return [hue * 60, sat, l];
  };
  const fromHsl = (hh, ss, ll) => {
    const k = (n) => (n + hh / 30) % 12;
    const a = ss * Math.min(ll, 1 - ll);
    return [0, 8, 4].map((n) => 255 * (ll - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  };
  // Bold, like the cast: much more colour, lightness kept in a lively range.
  const vivid = (col, minL = 0.38, maxL = 0.72, sat = 0.85) => {
    const [hh, ss, ll] = toHsl(col);
    return hex(fromHsl(hh, Math.max(sat, ss), Math.max(minL, Math.min(maxL, ll * 1.1))));
  };

  const ls = b.left_shoulder, rs = b.right_shoulder, nose = b.nose;
  const sw = Math.abs(ls.u - rs.u);
  const mu = (ls.u + rs.u) / 2, mv = (ls.v + rs.v) / 2;
  const toward = Math.sign(ls.u - rs.u) || 1;   // which way "left of the picture" is for the body

  // Skin: the cheeks, beside and just under the nose.
  const skin = main(nose.u, nose.v + sw * 0.06, sw * 0.22, sw * 0.12);
  let face;
  if (skin) {
    // Keep the warm hue family of skin (reds to golds), push the colour way up.
    const [hh, , ll] = toHsl(skin);
    const hue = Math.max(5, Math.min(45, hh || 25));
    face = hex(fromHsl(hue, 0.9, Math.max(0.36, Math.min(0.78, ll * 1.08))));
  } else face = FACES[Math.floor(Math.random() * FACES.length)];

  // Head: top of the head, the hair at the side of the head, and the wall beside the head.
  const top = main(nose.u, nose.v - sw * 0.62, sw * 0.3, sw * 0.14);
  const sideU = b.left_ear && b.right_ear ? (toward > 0 ? b.left_ear.u : b.right_ear.u) + toward * sw * 0.08 : nose.u + toward * sw * 0.32;
  const side = main(sideU, nose.v - sw * 0.1, sw * 0.1, sw * 0.14);
  const wall = main(nose.u + toward * sw * 0.95, nose.v - sw * 0.5, sw * 0.2, sw * 0.2);
  const hairLike = (col) => col && toHsl(col)[2] < 0.45 && diff(col, wall) > 40;
  // A hat: something on top that is neither the wall nor the same as the hair at the side, and
  // isn't their skin (a bald head).
  const hat = top && diff(top, wall) > 55 && diff(top, side) > 60 && diff(top, skin) > 60;
  const hairCol = hairLike(side) ? side : hairLike(top) ? top : null;
  // Long hair: the patch beside the neck, just above the shoulders, looks like the hair.
  const neck = main(mu + toward * sw * 0.28, mv - sw * 0.12, sw * 0.12, sw * 0.12);
  const long = !!hairCol && diff(neck, hairCol) < 50;
  const hair = hairCol ? hex(hairCol.map((v) => v * 0.9)) : "#151515";
  const look = { face, hair };
  if (hat) {
    look.cap = vivid(top, 0.3, 0.8, 0.6);
    look.style = long ? "long" : "bigcap";
  } else if (!hairCol) {
    look.style = "short";   // very short hair or none: a close crop
  } else if (long) {
    look.style = ["long", "long", "bob", "curly"][Math.floor(Math.random() * 4)];
  } else {
    look.style = ["short", "round", "short"][Math.floor(Math.random() * 3)];
    look.spiky = Math.random() < 0.5;
  }

  // Clothes: the main colour of the top (chest) and the bottoms (thighs).
  const shirt = main(mu, mv + sw * 0.5, sw * 0.6, sw * 0.45);
  const hipV = b.left_hip && b.right_hip ? (b.left_hip.v + b.right_hip.v) / 2 : null;
  const pants = hipV && hipV + sw * 0.45 < 0.98 ? main((b.left_hip.u + b.right_hip.u) / 2, hipV + sw * 0.4, sw * 0.5, sw * 0.3) : null;
  return {
    look,
    shirt: shirt ? vivid(shirt, 0.3, 0.8, 0.6) : "#5b8fd9",
    pants: pants ? vivid(pants, 0.22, 0.6, 0.45) : "#34507f",
  };
}

// Now and then a helper in the garden brings a plant from a new group (a succulent: aloe vera)
// and plants it beside them.
let giftIn = 70 + Math.random() * 50;
function updateGifts(dt) {
  if (!show.playing() || !GIFTS.length) return;
  if ((giftIn -= dt) > 0) return;
  giftIn = 150 + Math.random() * 90;
  const h = helpers.all().find((o) => o.state === "inside" && !o.picnic && o.look.name);
  const living = field.plants.filter((p) => !p.cut).length;
  if (!h || living >= MAX_PLANTS) { giftIn = 20; return; }
  const species = GIFTS[Math.floor(Math.random() * GIFTS.length)];
  const x = Math.max(0.05, Math.min(WORLD - 0.05, h.x + h.dir * 0.08));
  const z = Math.max(0.12, Math.min(0.95, h.z + 0.03));
  const p = createPlant(species, x, z, 0.08);
  p.water = 0.6;
  p.by = { look: h.look, shirt: h.shirt, pants: h.pants, at: -1, name: h.look.name };
  field.plants.push(p);
  const first = !wildSeen.has(species);
  wildSeen.add(species);
  if (first) sound.play("unlock");
  toast(first ? `${h.look.name} planted ${a(SPECIES[species].name.toLowerCase())}. A new plant group: ${FAMILIES[species] || "new"}!` : `${h.look.name} planted ${a(SPECIES[species].name.toLowerCase())}.`, "good");
}

// Helpers sow in the show. They keep the field to about HELPER_FILL plants, planting a crop at
// a free spot near where they are; it says "Planted by <name>" on its card.
const HELPER_FILL = 46;
const roomAt = (x, z) => !field.plants.some((p) => !p.cut && Math.abs(p.x - x) < 0.06 && Math.abs(p.z - z) < 0.07)
  && !field.seeds.some((q) => Math.abs(q.x - x) < 0.06 && Math.abs(q.z - z) < 0.07);
function helperPlantSpot(h) {
  const living = field.plants.filter((p) => !p.cut).length;
  if (living + field.seeds.length >= Math.min(HELPER_FILL, MAX_PLANTS)) return null;
  for (let i = 0; i < 14; i++) {
    const x = Math.max(0.08, Math.min(WORLD - 0.08, h.x + (Math.random() - 0.5) * 0.9));
    const z = 0.2 + Math.random() * 0.62;
    if (roomAt(x, z)) return { x, z };
  }
  return null;
}
let helperSownToast = 0;
function helperPlant(h, x, z) {
  const living = field.plants.filter((p) => !p.cut).length;
  if (living + field.seeds.length >= MAX_PLANTS || !roomAt(x, z)) return;
  const species = CROPS[Math.floor(Math.random() * CROPS.length)];
  const at = project(x, z);
  field.seeds.push({ x, z, t: 0, dur: 0.5, fromX: at.x, fromY: at.y - at.unit * 0.35, arc: 0, species, by: { look: h.look, shirt: h.shirt, pants: h.pants, at: -1, name: h.look.name } });
  sound.play("sow");
  // Say so now and then, not every time.
  if (performance.now() - helperSownToast > 25000) {
    helperSownToast = performance.now();
    toast(`${h.look.name || "A garden helper"} planted ${a(SPECIES[species].name.toLowerCase())}.`, "good");
  }
}

// A bird over the field drops a seed. Often it's a wild plant you can't choose yourself.
const wildSeen = new Set();
function birdSeed(sx, sy) {
  const living = field.plants.filter((p) => !p.cut).length;
  if (living + field.seeds.length >= MAX_PLANTS) return;
  const z = 0.25 + Math.random() * 0.6;
  const x = Math.max(0.05, Math.min(WORLD - 0.05, unproject(sx, z)));
  if (field.plants.some((p) => !p.cut && Math.abs(p.x - x) < 0.05 && Math.abs(p.z - z) < 0.06)) return;
  const species = Math.random() < 0.75 ? WILD[Math.floor(Math.random() * WILD.length)] : CROPS[Math.floor(Math.random() * CROPS.length)];
  field.seeds.push({ x, z, t: 0, dur: 1.1, fromX: sx, fromY: sy, arc: 0, species, by: { bird: true } });
  sound.play("birdSeed");
  tally.birdSeeds++;
  const name = SPECIES[species].name.toLowerCase();
  if (SPECIES[species].wild && !wildSeen.has(species)) {
    wildSeen.add(species);
    sound.play("unlock");
    toast(`A bird dropped a seed. A new plant is coming up: ${a(name)}!`, "good");
  } else toast(`A bird dropped ${a(name)} seed.`);
}

// ---------- loop ----------

let last = performance.now();
let lastSunWanted = false;

// ---------- the sky's own mind ----------
// Praying for rain doesn't always work: each prayer has a chance of being answered, and the
// chance grows with each unanswered one so nobody is stuck. And now and then the sun comes out
// by itself, partly cloudy, for a little while: a short break, never the whole job.
const RAIN_CHANCE = 0.65;        // first prayer
const RAIN_CHANCE_STEP = 0.2;    // added after each unanswered prayer
const NATURAL_SUN = 0.45;        // how strong the sun is on its own (yours is 1)
let prayerAnswered = false;
let wasPraying = false;
let missedPrayers = 0;
let naturalSun = 0;
let naturalSunWant = 0;
let naturalSunIn = 45 + Math.random() * 30;
let naturalSunFor = 0;
function updateSkyLuck(dt, praying, playerSun) {
  if (praying && !wasPraying) {
    // Every prayer is answered (rainAlways in show-config.js). With it off there's luck, which
    // gets better each time a prayer goes unanswered.
    const always = window.showConfig?.rainAlways !== false;
    const chance = always ? 1 : Math.min(1, RAIN_CHANCE + missedPrayers * RAIN_CHANCE_STEP);
    prayerAnswered = Math.random() < chance;
    tally.prayers++;
    show.act("prayers");
    if (prayerAnswered) { tally.answered++; show.act("rain"); }
    if (prayerAnswered) missedPrayers = 0;
    else {
      missedPrayers++;
      toast("The clouds gathered… but no rain this time. Try praying again.", "bad");
      effects.push({ type: "clouds", t: 0, life: 2.5 });
    }
  }
  if (!praying) prayerAnswered = false;
  wasPraying = praying;
  // Partly cloudy sun, on its own.
  if (naturalSunFor > 0) {
    naturalSunFor -= dt;
    if (naturalSunFor <= 0) {
      naturalSunWant = 0;
      naturalSunIn = 40 + Math.random() * 40;
      if (!playerSun && show.playing()) toast("The clouds are back. The garden needs you to be the sun again.");
    }
  } else if ((naturalSunIn -= dt) <= 0 && env.rain < 0.2) {
    naturalSunFor = 10 + Math.random() * 10;
    naturalSunWant = NATURAL_SUN;
    if (show.playing()) toast("The sun peeked out on its own: partly cloudy. It's only half as strong as you, though.", "good");
  }
  naturalSun += (naturalSunWant - naturalSun) * Math.min(1, dt * 0.8);
  updateGifts(dt);
  if (playerSun) { tally.sunYou += dt; show.act("sun", dt); }
  else if (naturalSun > 0.2) tally.sunSky += dt;
}
let lastRainWanted = false;
let statsTimer = 0;
let saveTimer = 0;

function frame(nowMs) {
  keepSoundOn(nowMs);
  drawMirror();
  if (paused || modal) {
    // Frozen: the last picture stays on screen and nothing grows or dries. While the gestures
    // card holds the pause, the camera is still read, so a T can close it.
    if (paused && pausedBy === "guide" && gestures && gestures.state.ready) gestures.update(Math.min(0.1, (nowMs - last) / 1000));
    // The plant book is read by pointing, so the camera is still read there too.
    if (modal === "book" && !paused && gestures && gestures.state.ready) {
      const dt = Math.min(0.1, (nowMs - last) / 1000);
      gestures.update(dt);
      if (modal === "book") { const c = cursor(); updateSeedPoint(dt, c); moveBookPointer(c, dt); }
    }
    last = nowMs;
    requestAnimationFrame(frame);
    return;
  }
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  env.time += dt;

  if (gestures && gestures.state.ready) gestures.update(dt);
  if (inside && gestures) $("intro-thumbs").style.setProperty("--fill", `${Math.round((gestures.state.thumbsProgress || 0) * 100)}%`);
  const playerSun = !inside && (input.sunKey || (gestures && gestures.state.sun)) ? 1 : 0;
  const praying = !!(!inside && gestures && gestures.state.active === "rain");
  updateSkyLuck(dt, praying, playerSun);
  const gestureRain = gestures && prayerAnswered ? gestures.state.rain : 0;
  const rainWanted = Math.max(input.rainKey ? 1 : 0, gestureRain);
  // The sun is mostly you. Now and then it comes out on its own, partly cloudy (half strength).
  const sunWanted = Math.max(playerSun, rainWanted > 0.3 ? 0 : naturalSun);
  if (playerSun && !lastSunWanted) sound.play("sun");
  if (rainWanted > 0.5 && !lastRainWanted) sound.play("rain");
  lastSunWanted = !!playerSun;
  lastRainWanted = rainWanted > 0.5;
  sound.update(env);
  env.sun += (sunWanted - env.sun) * Math.min(1, dt * 1.8);
  env.rain += (rainWanted - env.rain) * Math.min(1, dt * 2.2);
  gust = Math.max(0, gust - dt * 0.8);
  env.wind = 0.3 + env.rain * 0.7 + gust;
  updateWeather(dt);
  env.dryMul = loc.dry * DRY_PACE;
  env.patient = !SHOW;
  env.growMul = loc.grow;

  // Fist drag: ease toward the target while the fist is closed (releaseDrag lets it go).
  if (field.camTarget !== null) {
    // The camera loses the fist now and then (a blur, or the hand leaves the picture). Until
    // it's back, keep going the way it was being dragged, slowing gently, instead of stopping
    // dead and jumping when the hand reappears.
    // (A slow hand model has longer gaps between readings anyway; those aren't losses.)
    const rate = gestures?.state.handRate || 0;
    const coastAfter = Math.max(COAST_AFTER, rate ? 1.5 / rate : 0);
    field.coasting = performance.now() / 1000 - field.dragAt > coastAfter;
    if (field.coasting) {
      field.camTarget = clampCam(field.camTarget + field.dragVel * dt);
      field.dragVel *= Math.pow(COAST_DECAY, dt);
    }
    field.camX += (field.camTarget - field.camX) * Math.min(1, dt * 9);
    if (!(gestures && gestures.state.active === "drag")) releaseDrag();
  }

  if (!booth.active()) updateEdgePan(dt);

  // Camera glide: the fling after a drag (or the arrow keys) slows to a stop.
  if (field.camV) {
    field.camX = clampCam(field.camX + field.camV * dt);
    field.camV *= Math.pow(GLIDE_DECAY, dt);
    if (Math.abs(field.camV) < 0.01) field.camV = 0;
  }

  // Nothing grows, dries or gets eaten until you step outside.
  if (!inside) for (let i = 0; i < Math.ceil(SPEED); i++) simulate((dt * SPEED) / Math.ceil(SPEED));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  creatures.update(dt);
  if (SHOW) helpers.update(dt);   // the classmates only come by in the ITP garden
  drawSky();
  creatures.draw("sky");
  const dryness = drawGround();
  creatures.draw("ground");

  const c = cursor();
  const hover = c.visible ? pickAt(c.x * W, c.y * H, 70) : null;

  // Back to front: grass and plants together.
  const plants = field.plants.slice().sort((a, b) => a.z - b.z);
  let gi = 0;
  // Helpers walk among the plants, so they're drawn in the same back-to-front order.
  const people = helpers.inside().sort((a, b) => a.z - b.z);
  let hi = 0;
  const signs = bedSigns().sort((a, b) => a.z - b.z);
  let si = 0;
  for (const p of plants) {
    while (gi < grass.length && grass[gi].z <= p.z) drawGrassBlade(grass[gi++], dryness);
    while (hi < people.length && people[hi].z <= p.z) helpers.draw(people[hi++]);
    while (si < signs.length && signs[si].z <= p.z) drawBedSign(signs[si++].bed);
    const s = project(p.x, p.z);
    if (s.x < -s.unit || s.x > W + s.unit) continue;
    drawPlant(ctx, p, s.x, s.y, s.unit, env);
  }
  while (hi < people.length) helpers.draw(people[hi++]);
  while (si < signs.length) drawBedSign(signs[si++].bed);
  while (gi < grass.length) drawGrassBlade(grass[gi++], dryness);

  creatures.draw("front");
  drawSeeds();
  drawRain();
  drawEffects(dt);
  drawPestArrows();
  drawEdgePan();
  if (!inside) drawGhosts(dt);
  drawCursor(c, hover);
  updateSeedPoint(dt, c);
  if (!booth.active()) updateDwell(dt, c, hover);
  updateBoothDwell(dt, c);
  updateInfoAway(dt, c, hover);
  updateNudges(dt);
  practice.tick(dt, { sun: !!(input.sunKey || gestures?.state.sun), rain: !!(input.rainKey || gestures?.state.active === "rain"), plantCard: !!infoPlant, fists: (gestures?.state.debug.hands || []).filter((h) => h.pose === "fist").length, trying: practiceTrying() });
  renderMeters();
  drawDwell(c);
  drawBoothDwell(c);
  drawDebug();
  show.frame(dt, c);

  // Rain falls.
  for (const d of drops) {
    d.y += dt * (1.1 + d.s * 0.6);
    d.x -= dt * 0.08 * d.s;
    if (d.y > 1) { d.y = -0.05; d.x = Math.random() * 1.1; }
  }

  statsTimer -= dt;
  if (statsTimer <= 0) { statsTimer = 0.25; updateStats(); }
  saveTimer -= dt;
  if (saveTimer <= 0) { saveTimer = 5; save(); }
  cloudTimer -= dt;
  if (cloudTimer <= 0) { cloudTimer = 15; flushCloud(); }
  if (infoPlant) {
    if (infoPlant.cut) hideInfo();
    else positionInfo();
  }

  requestAnimationFrame(frame);
}

const DEAD_SEEDLING_FOR = 10;   // seconds before a dead seedling crumbles away (faster in rain)
const DEAD_PLANT_FOR = 30;      // ...and a dead grown plant
// The everyday game is calm: the ground dries half as fast, and thirsty plants wait for rain.
const DRY_PACE = SHOW ? 1 : 0.5;
function simulate(dt) {
  for (const p of field.plants) {
    if (p.cut) { p.cut.t += dt; continue; }
    // Dead plants break down into the soil on their own: dried-up seedlings quickly, bigger
    // plants after a while. (Cutting them is still faster, and helpers clear them too.)
    if (p.dead) {
      p.deadFor = (p.deadFor || 0) + dt * (1 + env.rain);
      if (p.deadFor > (p.growth < 0.35 ? DEAD_SEEDLING_FOR : DEAD_PLANT_FOR)) { p.cut = { t: 0, dir: 0, crumble: true }; if (infoPlant === p) hideInfo(); }
      continue;
    }
    const ev = stepPlant(p, dt, env);
    const sp = SPECIES[p.species];
    if (ev === "ripe") toast(`${cap(a(sp.name.toLowerCase()))} is bearing fruit.`, "good");
    else if (ev === "barren") toast(`${cap(a(sp.name.toLowerCase()))} grew up without fruit.`, "bad");
    else if (ev === "died") toast(`${cap(a(sp.name.toLowerCase()))} dried out and died.`, "bad");

    // Grown weeds drink from their neighbours and spread.
    if (sp.kind === "weed" && !p.dead && p.growth > 0.5) {
      for (const q of field.plants) {
        if (q === p || q.cut || Math.abs(q.x - p.x) > 0.22 || Math.abs(q.z - p.z) > 0.2) continue;
        q.water = Math.max(0, q.water - dt * RULES.weedThirst * DRY_PACE * p.growth);
      }
      if (p.growth >= 1) {
        p.spreadTimer -= dt;
        if (p.spreadTimer <= 0) {
          p.spreadTimer = weedWait(WEED_SPREAD);
          spawnWeed(p.x + (Math.random() - 0.5) * 0.3, p.z + (Math.random() - 0.5) * 0.2, p.species);
        }
      }
    }
  }
  field.plants = field.plants.filter((p) => !p.cut || p.cut.t < 1.3);

  // New weeds arrive on their own, faster in the rain.
  field.weedTimer -= dt * (1 + env.rain * 1.5);
  if (field.weedTimer <= 0) {
    field.weedTimer = weedWait(WEED_EVERY);
    const { x, z } = spot(0.06);
    spawnWeed(x, z);
  }

  for (const s of field.seeds) s.t += dt;
  const landed = field.seeds.filter((s) => s.t >= s.dur);
  field.seeds = field.seeds.filter((s) => s.t < s.dur);
  for (const s of landed) {
    const p = createPlant(s.species, s.x, Math.min(0.98, Math.max(0.1, s.z)), 0.0);
    p.water = 0.5;
    if (s.by) p.by = s.by;
    field.plants.push(p);
  }
}

function spawnWeed(x, z, species) {
  const weeds = field.plants.filter((p) => !p.cut && SPECIES[p.species].kind === "weed").length;
  if (weeds >= MAX_WEEDS || field.plants.length >= MAX_PLANTS) return;
  x = Math.max(0.05, Math.min(WORLD - 0.05, x));
  z = Math.max(0.1, Math.min(0.98, z));
  field.plants.push(createPlant(species || WEEDS[Math.floor(Math.random() * WEEDS.length)], x, z, 0.03));
}

function updateStats() {
  const live = field.plants.filter((p) => !p.cut);
  const crops = live.filter((p) => SPECIES[p.species].kind === "crop" && !p.dead);
  const ripe = crops.filter(isRipe).length;
  const growing = crops.filter((p) => !p.barren && !isRipe(p)).length;
  if (!field.milestone && ripe >= 8) {
    field.milestone = true;
    toast("Eight plants are bearing fruit. The field is thriving.", "good");
  }
  if (gestures && gestures.state.ready) {
    $("gesture-label").textContent = gestures.state.label;
  }
  if (infoPlant) renderInfo();
  if (inside) renderWelcome(ripe, growing);
}

function positionInfo() {
  const el = $("info");
  const s = plantScreen(infoPlant);
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  let x = s.x + s.half + 16;
  if (x + w > W - 12) x = s.x - s.half - 16 - w;
  let y = Math.min(H - h - 12, Math.max(12, s.top - 10));
  el.style.transform = `translate(${Math.max(12, x)}px, ${y}px)`;
}


// ---------- seed bag and picker ----------
// The picker opens with the mouse (the seed button) or by pointing one finger up. While
// pointing, moving your hand left and right moves the highlight; drop the point to choose.

const seedPicker = { open: false, by: null };

function seedCardsHTML() {
  return CROPS.map((c, i) => {
    const sp = SPECIES[c];
    return `<button type="button" class="seed-card" data-seed="${c}" data-index="${i}">
      <span class="seed-swatch" style="background:${sp.fruit.ripe}"></span>
      <span class="seed-card-name">${sp.name}</span>
      <span class="seed-card-count" data-count="${c}"></span>
      <kbd>${(i + 1) % 10}</kbd>
    </button>`;
  }).join("");
}
$("seed-cards").innerHTML = seedCardsHTML();
$("seed-cards").addEventListener("click", (e) => {
  const b = e.target.closest(".seed-card");
  if (!b) return;
  chooseSeed(b.dataset.seed);
  closeSeedPicker();
});
$("seed-chip").addEventListener("click", () => (seedPicker.open ? closeSeedPicker() : openSeedPicker("mouse")));

function chooseSeed(kind) {
  if (!CROPS.includes(kind)) return;
  profile.selectedSeed = kind;
  renderInventory();
  toast(`Sowing ${SPECIES[kind].name.toLowerCase()} seeds (${profile.seeds[kind]} left).`);
}

function openSeedPicker(by) {
  seedPicker.open = true;
  seedPicker.by = by;
  $("seed-picker").hidden = false;
  $("seed-picker").dataset.by = by;
  renderSeedPicker();
}

function closeSeedPicker() {
  if (!seedPicker.open) return;
  seedPicker.open = false;
  $("seed-picker").hidden = true;
}

// Choosing a seed by pointing: rest your fingertip on the "Sowing" button and the seeds open;
// rest it on a seed to choose it. What's pointed at fills up, as a plant's ring does. The seeds
// close with a fist, or after a while without pointing.
const SEED_POINT_TIME = 0.8;
const SEED_AWAY = 6;
const seedPoint = { el: null, t: 0, lost: 0, away: 0 };
function seedTarget(x, y) {
  const near = (el, pad) => { const r = el.getBoundingClientRect(); return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad; };
  const reading = modal === "book";
  if (!reading && !seedPicker.open) return near($("seed-chip"), 16) ? $("seed-chip") : near($("book-open"), 12) && !practice.active() ? $("book-open") : null;
  const list = reading ? $("book-tiles") : $("seed-cards");
  if (!near(list, reading ? 6 : 24)) return null;
  // The nearest seed, so the gaps between them count too.
  const off = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2); };
  return [...list.children].reduce((a, b) => (off(b) < off(a) ? b : a));
}
function updateSeedPoint(dt, c) {
  if (HELPERS_SOW || !gestures) return;
  const pointing = show.playing() && gestures.state.active === "point" && c.visible && c.pose === "point";
  let el = pointing ? seedTarget(c.x * W, c.y * H) : null;
  if (seedPicker.open && seedPicker.by === "gesture") {
    seedPoint.away = pointing ? 0 : seedPoint.away + dt;
    if (seedPoint.away > SEED_AWAY) closeSeedPicker();
  }
  // A moment of lost tracking doesn't start it over.
  if (!el && seedPoint.el && (seedPoint.lost += dt) < 0.35) el = seedPoint.el;
  else seedPoint.lost = 0;
  if (el !== seedPoint.el) {
    if (seedPoint.el) { seedPoint.el.dataset.active = "false"; seedPoint.el.style.removeProperty("--fill"); }
    seedPoint.el = el;
    seedPoint.t = 0;
    if (el) el.dataset.active = "true";
  }
  if (!el || seedPoint.lost > 0 || seedPoint.t >= SEED_POINT_TIME) return;
  seedPoint.t += dt;
  el.style.setProperty("--fill", `${Math.min(100, (seedPoint.t / SEED_POINT_TIME) * 100)}%`);
  if (seedPoint.t < SEED_POINT_TIME) return;
  if (el === $("seed-chip")) { sound.play("seedsOpen"); hideInfo(); seedPoint.away = 0; openSeedPicker("gesture"); }
  else if (el === $("book-open")) openPanel("book");
  else if (el.dataset.species) { sound.play("select"); book.choose(el.dataset.species); showBookPage(); }
  else { sound.play("seedsDone"); chooseSeed(el.dataset.seed); closeSeedPicker(); }
}

function renderSeedPicker() {
  for (const b of $("seed-cards").querySelectorAll(".seed-card")) {
    const c = b.dataset.seed;
    b.querySelector(".seed-card-count").textContent = `×${profile.seeds[c]}`;
    b.dataset.empty = profile.seeds[c] ? "false" : "true";
    b.dataset.chosen = String(c === profile.selectedSeed);
  }
}

// ---------- coins, basket, farm name ----------

function renderInventory() {
  const kind = profile.selectedSeed;
  $("seed-swatch").style.background = SPECIES[kind].fruit.ripe;
  $("seed-name").textContent = SPECIES[kind].name;
  $("seed-count").textContent = `×${profile.seeds[kind]}`;
  $("seed-chip").dataset.empty = profile.seeds[kind] ? "false" : "true";
  $("stat-coins").textContent = profile.coins;
  $("coins-word").textContent = profile.coins === 1 ? "coin" : "coins";
  const basket = CROPS.reduce((n, c) => n + profile.fruit[c], 0);
  $("stat-basket").hidden = !basket;
  $("stat-basket").textContent = `${basket} to sell`;
  $("farm-name").textContent = loc.name;
  $("book-found").textContent = `${book.found(profile)}/${book.pages(profile).length}`;
  if (seedPicker.open) renderSeedPicker();
  if (!$("market").hidden) renderMarket();
  if (!$("farms").hidden) renderFarms();
}

// ---------- panels: market and farms ----------
// Panels pause the field while they're open.

let modal = null;

function openPanel(id) {
  if (inside) return;
  closePanel();
  modal = id;
  $(id).hidden = false;
  input.sunKey = false;
  input.rainKey = false;
  if (id === "market") renderMarket();
  if (id === "farms") renderFarms();
  if (id === "book") {
    closeSeedPicker();
    hideInfo();
    bookOpenedAt = performance.now();
    book.render(profile, FAMILY_FACTS, FRUIT_NAMES);
    sound.play("seedsOpen");
  }
  save();
}

function closePanel() {
  if (!modal) return;
  $(modal).hidden = true;
  modal = null;
  last = performance.now();
}

for (const b of document.querySelectorAll("[data-close]")) b.addEventListener("click", closePanel);

// The plant book. With the camera, a dot shows where you're pointing (the garden's own pointer
// is behind the book, on the frozen picture).
let bookOpenedAt = 0;
const showBookPage = () => book.renderPage(profile, FAMILY_FACTS, FRUIT_NAMES);
function moveBookPointer(c, dt) {
  const el = $("book-pointer");
  el.hidden = !(c.visible && c.hand);
  if (!el.hidden) el.style.transform = `translate(${c.x * W}px, ${c.y * H}px)`;
  // Pointing low on a long page reads on; pointing high goes back up.
  const page = $("book-page");
  const r = page.getBoundingClientRect();
  if (el.hidden || c.pose !== "point" || c.x * W < r.left || c.x * W > r.right) return;
  const k = (c.y * H - r.top) / r.height;
  const way = k > 0.7 && k < 1.2 ? 1 : k < 0.25 && k > -0.2 ? -1 : 0;
  if (way) page.scrollTop += Math.round(way * dt * 220) || way;
}
$("book-open").addEventListener("click", () => openPanel("book"));
$("book-tiles").addEventListener("click", (e) => {
  const b = e.target.closest(".book-tile");
  if (b) { book.choose(b.dataset.species); showBookPage(); }
});

$("market-open").addEventListener("click", () => openPanel("market"));
$("farms-open").addEventListener("click", () => openPanel("farms"));
$("to-farms").addEventListener("click", () => openPanel("farms"));

function renderMarket() {
  $("market-coins").textContent = profile.coins;
  $("market-rows").innerHTML = CROPS.map((c) => {
    const sp = SPECIES[c];
    const n = profile.fruit[c];
    const names = FRUIT_NAMES[c];
    return `<div class="market-row" data-empty="${n ? "false" : "true"}">
      <span class="seed-swatch" style="background:${sp.fruit.ripe}"></span>
      <span class="market-name">${cap(names[1])}</span>
      <span class="market-count">${n}</span>
      <span class="market-price">${PRICES[c]} each</span>
      <button type="button" class="small" data-sell="${c}" data-n="1" ${n ? "" : "disabled"}>Sell 1</button>
      <button type="button" class="small" data-sell="${c}" data-n="all" ${n ? "" : "disabled"}>Sell all · ${n * PRICES[c]}</button>
    </div>`;
  }).join("");
  const total = CROPS.reduce((t, c) => t + profile.fruit[c] * PRICES[c], 0);
  $("sell-all").textContent = total ? `Sell everything · ${total} coins` : "Nothing to sell yet";
  $("sell-all").disabled = !total;
}

function sell(kind, n) {
  const have = profile.fruit[kind];
  const k = n === "all" ? have : Math.min(have, n);
  if (!k) return 0;
  profile.fruit[kind] -= k;
  const coins = k * PRICES[kind];
  profile.coins += coins;
  profile.sold = (profile.sold || 0) + k;
  return coins;
}

$("market-rows").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sell]");
  if (!b) return;
  const coins = sell(b.dataset.sell, b.dataset.n === "all" ? "all" : 1);
  if (coins) toast(`+${coins} coins.`, "good");
  renderInventory();
  save();
});
$("sell-all").addEventListener("click", () => {
  const coins = CROPS.reduce((t, c) => t + sell(c, "all"), 0);
  if (coins) toast(`You sold everything for ${coins} coins.`, "good");
  renderInventory();
  save();
});

function climate(l) {
  const bits = [];
  if (l.dry < 0.95) bits.push("soil stays damp");
  if (l.dry > 1.05) bits.push("dries out fast");
  if (l.grow > 1.05) bits.push("fast growing");
  if (l.grow < 0.95) bits.push("slow growing");
  return bits.join(" · ") || "an easy, even climate";
}

function renderFarms() {
  $("farms-coins").textContent = profile.coins;
  $("farm-list").innerHTML = LOCATIONS.map((l) => {
    const owned = profile.owned.includes(l.id);
    const here = l.id === loc.id;
    let action;
    if (here) action = `<span class="farm-here">You're here</span>`;
    else if (owned) action = `<button type="button" data-go="${l.id}">Go there</button>`;
    else action = `<button type="button" data-buy="${l.id}" ${profile.coins >= l.price ? "" : "disabled"}>Buy · ${l.price} coins</button>`;
    return `<article class="farm-card" data-scene="${l.id}" data-owned="${owned}">
      <canvas class="farm-view" data-scene="${l.id}" width="272" height="154" aria-hidden="true"></canvas>
      <div class="farm-text">
        <h3>${l.name}</h3>
        <p>${l.about}</p>
        <p class="fine">${cap(climate(l))}</p>
      </div>
      <div class="farm-action">${action}</div>
    </article>`;
  }).join("");
  for (const c of $("farm-list").querySelectorAll("canvas[data-scene]")) drawThumb(c, c.dataset.scene);
}

// A small picture of a farm's view: its sky, its far landscape and its ground, in sunshine.
function drawThumb(c, id) {
  const t = c.getContext("2d");
  const w = c.width;
  const h = c.height;
  const scene = sceneFor(id);
  const hy = h * 0.58;
  const g = t.createLinearGradient(0, 0, 0, hy);
  g.addColorStop(0, scene.sky.sunTop);
  g.addColorStop(1, scene.sky.sunBottom);
  t.fillStyle = g;
  t.fillRect(0, 0, w, hy + 1);
  scene.drawBack(t, { W: w, H: h, hy, camX: 1.5, rain: 0, sun: 1, time: 0, skyBottom: scene.sky.sunBottom });
  const gg = t.createLinearGradient(0, hy, 0, h);
  gg.addColorStop(0, scene.ground.far);
  gg.addColorStop(1, scene.ground.near);
  t.fillStyle = gg;
  t.fillRect(0, hy, w, h - hy);
}

function travel(id) {
  if (!profile.owned.includes(id) || id === loc.id) return;
  save();
  openFarm(id);
  hideInfo();
  closePanel();
  save();
  renderInventory();
  toast(`Welcome to ${loc.name}.`, "good");
}

$("farm-list").addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  const buy = e.target.closest("[data-buy]");
  if (go) travel(go.dataset.go);
  if (buy) {
    const l = locationById(buy.dataset.buy);
    if (profile.owned.includes(l.id) || profile.coins < l.price) return;
    profile.coins -= l.price;
    profile.owned.push(l.id);
    save();
    travel(l.id);
    toast(`You bought ${l.name}. Bare ground and a view: sow something.`, "good");
  }
});

// ---------- account ----------

function firstName(u) {
  return (u?.displayName || u?.email || "").split(/[\s@]/)[0];
}

function setSync(text) {
  $("sync").textContent = text;
}

function renderAccount() {
  const b = $("account");
  b.textContent = user ? `${firstName(user)} · Sign out` : "Sign in to save";
  b.dataset.signedIn = String(!!user);
  $("intro-signin").hidden = !!user;
  $("intro-signed-in").hidden = !user;
  $("intro-signed-in").textContent = user ? `Signed in as ${firstName(user)}` : "";
  if (!user) setSync("Saved on this browser");
}

async function signIn() {
  const c = cloud();
  if (!c) { toast("Sign-in isn't available right now. Your farm still saves on this browser.", "bad"); return; }
  try {
    await c.auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
  } catch (err) {
    if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
      toast(`Couldn't sign in: ${err.message}`, "bad");
    }
  }
}

$("account").addEventListener("click", () => {
  const c = cloud();
  if (user && c) { flushCloud(); c.auth.signOut(); toast("Signed out. Your farm stays on this browser too."); }
  else signIn();
});
$("intro-signin").addEventListener("click", signIn);

{
  const c = cloud();
  if (c) {
    c.auth.onAuthStateChanged(async (u) => {
      user = u;
      renderAccount();
      if (!u) return;
      setSync("Loading your farm…");
      try {
        const remote = await loadCloud(u.uid);
        if (remote) {
          // Your account's farm wins over what this browser had.
          profile = remote;
          openFarm(profile.current);
          hideInfo();
          saveLocal(profile);
          setSync("Saved");
          toast(`Welcome back, ${firstName(u)}. Your farm is loaded.`, "good");
        } else {
          save();
          await flushCloud();
          toast(`Your farm is saved to your account now, ${firstName(u)}.`, "good");
        }
      } catch (err) {
        console.error(err);
        setSync("Not saved");
        toast("Couldn't reach your saved farm. It still saves on this browser.", "bad");
      }
      renderInventory();
    });
  } else {
    renderAccount();
  }
}

// Save when you leave or hide the tab.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { save(); flushCloud(); }
});
window.addEventListener("pagehide", () => save());

renderInventory();
renderAccount();

// ---------- start ----------

// ---------- the opening: the cottage window ----------
// Steps: choose (camera or keyboard) → waking (models load) → ready (two thumbs up), or → keys
// (what each key does). Then outside.
function introStep(step) {
  $("intro").dataset.step = step;
  if (step !== "choose") $("intro-error").hidden = true;
}
function renderWelcome(ripe, growing) {
  if (!savedBefore && !user) return;
  const n = (k) => `${k} plant${k === 1 ? " is" : "s are"}`;
  setText("intro-welcome", ripe ? `Welcome back. ${n(ripe)} ripe.` : growing ? `Welcome back. ${n(growing)} growing.` : "Welcome back. The soil is ready for seeds.");
}
function stepOutside(mode) {
  if (!inside) return;
  inside = false;
  document.body.dataset.mode = mode;
  $("camera").hidden = mode !== "camera";
  $("intro").dataset.leaving = "true";
  sound.play("resume");
  setTimeout(() => {
    $("intro").hidden = true;
    if (mode === "keys") { toast("Hold O for the sun and R for rain."); return; }
    let practiced = false;
    try { practiced = !!localStorage.getItem(PRACTICED_KEY); } catch { /* blocked */ }
    if (practiced) toast("Raise both hands up high to bring out the sun."); else practice.start();
  }, 1300);
}
// The keyboard: no camera. If it was starting or on, it's switched off.
function useKeys() {
  if (gestures) { gestures.stop(); gestures = null; }
  introStep("keys");
  $("keys-go").focus();
}
$("start-keys").addEventListener("click", useKeys);
for (const b of document.querySelectorAll("[data-use-keys]")) b.addEventListener("click", useKeys);
$("keys-go").addEventListener("click", () => stepOutside("keys"));
$("intro-go").addEventListener("click", () => stepOutside("camera"));
drawThumbsUp($("intro-thumbs-pic").getContext("2d"), 100, 85, 42);

$("start-camera").addEventListener("click", async () => {
  if (SHOW) {
    $("intro").hidden = true;
    $("camera").hidden = false;
    document.body.dataset.mode = "camera";
  } else introStep("waking");
  gestures = createGestures({
    // In the show, only the hands of whoever gave two thumbs up are tracked (see gestures.js).
    lockHands: SHOW,
    // The show: no sowing by gesture (OK sign); the helpers plant instead.
    seedGestures: !HELPERS_SOW,
    video: $("video"),
    view: () => ({ w: W, h: H }),
    onEvent: onGesture,
    onStatus: (text) => { $("gesture-label").textContent = text; if (inside) $("intro-status").textContent = text; },
  });
  const mine = gestures;   // so a camera given up on (the keyboard chosen meanwhile) is ignored
  if (new URLSearchParams(location.search).has("debug")) window.humanNature = gestures;
  // How far away hands still count: saved from the [ ] keys, else show-config.js, else the default.
  {
    const saved = Number(localStorage.getItem(HAND_SIZE_KEY)) || window.showConfig?.handMinSize;
    if (saved) gestures.nearer(saved - gestures.handMinSize());
    // The reference height: saved from the H key, else show-config.js, else the default.
    const ref = Number(localStorage.getItem(HEIGHT_KEY)) || window.showConfig?.heightRef;
    if (ref) gestures.setHeightRef(ref);
  }
  try {
    // The opening screen goes up right away; the models finish loading behind it.
    if (SHOW) show.begin(gestures, {
      onRestart: restartGarden,
      onPlaying: () => {
        hideInfo();
        // Each new visitor starts with a practice round: one gesture at a time, ticked off as
        // they do it (or skipped). The time-out T shows them all again later.
        practice.start();
        // The visitor gets their own character, drawn in the cast's style from how they look.
        // It marks what they plant, so everyone can see who planted what.
        setVisitor(null);
        setTimeout(() => { if (show.playing()) setVisitor(makeYouLook()); }, 1500);
      },
      practicing: () => practice.active(),
      inBooth: () => booth.active(),
      // A visit can end with the guide still open (E, the walk-away count, the I'm done
      // button): close it, so the next visitor doesn't start paused with the practice hidden.
      onOpening: () => { booth.close(); practice.stop(); closeControls(); hideInfo(); setVisitor(null); },
      onGoodbye: () => { booth.close(); practice.stop(); closeControls(); hideInfo(); setVisitor(null); },
      drawCartoon: (canvas) => {
        if (!visitor) return false;
        helpers.portrait(canvas, visitor.look, visitor.shirt, visitor.pants);
        return true;
      },
    });
    await gestures.start();
    if (inside && gestures === mine) introStep("ready");
  } catch (err) {
    if (gestures !== mine) return;
    console.error(err);
    if (inside) {
      mine.stop();
      gestures = null;
      introStep("choose");
      $("intro-error").textContent = "The camera didn't start. Try again, or use the keyboard.";
      $("intro-error").hidden = false;
      return;
    }
    $("camera").hidden = true;
    document.body.dataset.mode = "keys";
    gestures = null;
    toast("The camera didn't start. You can play with the keyboard.", "bad");
  }
});

// ---------- where to find us ----------
// A small QR code in the corner while the garden is up, and a bigger one on the time-out card.
function showContact() {
  const url = window.showConfig?.contactUrl;
  const svg = SHOW && url ? show.qrSvg(url) : "";
  $("contact").hidden = !svg;
  $("controls-contact").hidden = !svg;
  if (svg) { $("contact-qr").innerHTML = svg; $("controls-qr").innerHTML = svg; }
}
if (document.readyState === "complete") showContact();
else window.addEventListener("load", showContact);

// ---------- gestures card (the time-out T, or G) ----------
// A picture card of every gesture. It stays up for a while, or until the next T.
// Opening it pauses the garden; closing it (another T, G, or after a while) carries on.
const CONTROLS_FOR = 25;
let controlsTimer = null;
// Close the card after `seconds`, and run its countdown bar down over the same time.
function closeControlsIn(seconds) {
  clearTimeout(controlsTimer);
  controlsTimer = setTimeout(closeControls, seconds * 1000);
  const bar = $("controls-timer-fill");
  bar.style.animation = "none";
  void bar.offsetWidth;
  bar.style.animation = `controls-timer ${seconds}s linear forwards`;
}
function toggleControls() {
  if ($("controls").hidden) openControls();
  else closeControls();
}
let controlsOpenedAt = 0;
function openControls(seconds = CONTROLS_FOR, title) {
  controlsOpenedAt = performance.now();
  if ($("controls").hidden) { sound.play("controls"); showPage(1); }
  if (title) $("controls-title").textContent = title;
  $("controls").hidden = false;
  startCard($("controls"));
  if (!paused) setPaused(true, "guide");
  // On the keyboard the card waits for you; with the camera it goes away by itself.
  if (SHOW || document.body.dataset.mode === "camera") closeControlsIn(seconds);
}
function closeControls() {
  clearTimeout(controlsTimer);
  clearTimeout(pageTimer);
  if (!$("controls").hidden) sound.play("resume");
  $("controls").hidden = true;
  stopCard();
  if (paused && pausedBy === "guide") setPaused(false, "guide");
  // The guide is the practice round's last step: closing it ends the practice.
  if (practice.current() === "t") practice.end();
}

// ---------- the gestures card's two pages ----------
// Gestures first, then the helpers. Fingers don't turn the pages (that was too much at the
// show, and set pages off by accident): the card moves on to the helpers by itself, and the
// tabs can be clicked.
const PAGE_TITLES = { 1: "How to grow the garden", 2: "Meet the helpers" };
const GESTURES_FOR = 15;   // seconds on the gestures page before the helpers
let pageTimer = null;
function showPage(n) {
  $("controls-title").textContent = PAGE_TITLES[n];
  for (const el of document.querySelectorAll(".controls-page")) el.hidden = Number(el.dataset.page) !== n;
  for (const b of document.querySelectorAll(".controls-tabs button")) b.setAttribute("aria-current", String(Number(b.dataset.page) === n));
  clearTimeout(pageTimer);
  if (n === 1 && SHOW) pageTimer = setTimeout(() => { if (!$("controls").hidden) { sound.play("select"); showPage(2); } }, GESTURES_FOR * 1000);
  if (n === 2) renderHelpersPage();
}
for (const b of document.querySelectorAll(".controls-tabs button")) b.addEventListener("click", () => { showPage(Number(b.dataset.page)); closeControlsIn(CONTROLS_FOR); });
const tally = { picked: 0, helperPicked: 0, sown: 0, cut: 0, shooed: 0, prayers: 0, answered: 0, sunYou: 0, sunSky: 0, birdSeeds: 0, watered: 0, knocked: 0 };

function renderHelpersPage() {
  const here = helpers.all().filter((h) => !h.gone && h.state !== "exit");
  const list = $("page-helpers");
  list.innerHTML = "";
  const you = here.find((h) => h.you);
  const entries = [];
  if (you) entries.push({ look: you.look, shirt: you.shirt, pants: you.pants, name: "You", label: "You", here: true });
  const SH = ["#f2c84b", "#5b8fd9", "#e05a4f", "#6bb36b", "#a46ad6", "#f08a3c", "#3ab0a8", "#e47fae", "#8fc1e3"];
  ROSTER.forEach((look, i) => {
    const h = here.find((o) => o.look === look);
    entries.push({ look, shirt: h ? h.shirt : SH[i % SH.length], pants: h ? h.pants : "#34507f", name: look.name, label: h ? "In the garden" : "", here: !!h });
  });
  for (const e of entries) {
    const li = document.createElement("li");
    if (e.here) li.className = "here";
    const cv = document.createElement("canvas");
    helpers.portrait(cv, e.look, e.shirt, e.pants);
    li.append(cv);
    if (e.name) { const b = document.createElement("strong"); b.textContent = e.name; li.append(b); }
    if (e.label) { const em = document.createElement("em"); em.textContent = e.label; li.append(em); }
    list.append(li);
  }
}

// ---------- sun and water gauges, and nudges ----------
// Heat builds while the sun is out and cools when it isn't; past the red line the garden
// overheats and dries out fast. Rain on soaked ground builds a flood; past the red line the
// plants are drowning and stop growing. The gauges show both, and a big message in the sky
// says when it's enough (or too much), once each time.
const HEAT_FILL = 22;   // seconds of full sun from cold to overheating
const HEAT_KEEP = 8;    // seconds the warmth holds after the sun goes, before it starts to cool
const HEAT_COOL = 70;   // then seconds from overheating to cold (slow: the ground keeps warm)
let sunGoneFor = 0;
const SOAK_FILL = 9;    // seconds of rain on soaked ground before it's drowning
const SOAK_DRAIN = 14;
const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
env.heat = 0;
env.soak = 0;
function avgWater() {
  const live = field.plants.filter((p) => !p.cut && !p.dead);
  return live.length ? live.reduce((a, p) => a + p.water, 0) / live.length : null;
}
function updateWeather(dt) {
  const w = avgWater();
  sunGoneFor = env.sun > 0.3 ? 0 : sunGoneFor + dt;
  const cooling = sunGoneFor > HEAT_KEEP ? (1 - env.sun) / HEAT_COOL : 0;
  // During the practice round heat and soak don't build up (they're only trying it out).
  const learning = practice.active();
  env.heat = Math.max(0, Math.min(1, env.heat + dt * (learning ? -1 / HEAT_COOL : env.sun / HEAT_FILL - cooling)));
  const soaking = !learning && env.rain > 0.3 && (w === null || w > 0.9);
  env.soak = Math.max(0, Math.min(1, env.soak + dt * (soaking ? env.rain / SOAK_FILL : -1 / SOAK_DRAIN)));
  env.scorch = smooth(0.8, 1, env.heat);
  env.drown = smooth(0.8, 1, env.soak);
}

const meterState = { sun: "", water: "" };
for (const el of document.querySelectorAll(".gauge-icon")) el.innerHTML = ICONS[el.dataset.icon];
function renderMeters() {
  const w = avgWater() ?? Math.min(1, 0.5 + env.soak);
  // Water: up to 80% is how wet the plants are; the last 20% (the red zone) is the flood.
  const water = Math.min(0.8, w * 0.8) + env.soak * 0.2;
  const sunLabel = env.heat > 0.8 ? "Overheating!" : env.heat < 0.15 ? "Needs sun" : "Warm";
  const sunState = env.heat > 0.8 ? "danger" : env.heat < 0.15 ? "low" : "good";
  const waterLabel = env.soak > 0.8 ? "Drowning!" : env.soak > 0.15 ? "Soaked" : w < 0.15 ? "Thirsty" : w > 0.9 ? "Just right" : "Good";
  const waterState = env.soak > 0.8 ? "danger" : w < 0.15 ? "low" : "good";
  $("meter-sun-fill").style.width = `${(env.heat * 100).toFixed(1)}%`;
  $("meter-water-fill").style.width = `${(water * 100).toFixed(1)}%`;
  if (meterState.sun !== sunLabel) { meterState.sun = sunLabel; $("meter-sun-label").textContent = sunLabel; $("meter-sun").dataset.state = sunState; }
  if (meterState.water !== waterLabel) { meterState.water = waterLabel; $("meter-water-label").textContent = waterLabel; $("meter-water").dataset.state = waterState; }
}

const nudges = { rainDone: false, sunDone: false, thirsty: false, hot: false, drown: false, cooldown: 0 };
function nudge(icon, title, sub, tone = "good") {
  const el = $("nudge");
  $("nudge-icon").innerHTML = ICONS[icon];
  $("nudge-title").textContent = title;
  $("nudge-sub").textContent = sub;
  el.dataset.tone = tone;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  nudges.cooldown = 6;
}
function updateNudges(dt) {
  nudges.cooldown = Math.max(0, nudges.cooldown - dt);
  // No "too much rain / sun" warnings during the practice round: they're just trying it out.
  if (!show.playing() || practice.active() || inside) return;
  const w = avgWater();
  const live = field.plants.filter((p) => !p.cut && !p.dead);
  const crops = live.filter((p) => SPECIES[p.species].kind !== "weed" && !p.barren && !p.spent);
  const sunNothingLeft = crops.length > 0 && crops.every((p) => p.growth >= 1 && p.fruit >= 1);
  if (nudges.cooldown <= 0) {
    if (env.soak > 0.85 && !nudges.drown) {
      nudges.drown = true;
      nudge("drown", "The garden is drowning", "Too much rain! Stop praying and bring out the sun.", "bad");
    } else if (env.heat > 0.85 && !nudges.hot) {
      nudges.hot = true;
      nudge("hot", "The garden is overheating", "Too much sun! Lower your hands, or pray for rain to cool it down.", "bad");
    } else if (env.rain > 0.5 && w !== null && w > 0.9 && !nudges.rainDone) {
      nudges.rainDone = true;
      nudge("drop", "That's enough rain", "The garden is soaked. Bring out the sun to help it grow.");
    } else if (env.sun > 0.5 && sunNothingLeft && !nudges.sunDone) {
      nudges.sunDone = true;
      nudge("sun", "That's enough sun", "Everything is ripe. Point at a plant to pick its fruit.");
    } else if (env.sun > 0.5 && w !== null && w < 0.2 && !nudges.thirsty) {
      nudges.thirsty = true;
      nudge("wilt", "The plants are thirsty", "The sun has dried them out. Pray for rain.", "bad");
    }
  }
  if (w === null || w < 0.7) nudges.rainDone = false;
  if (!sunNothingLeft) nudges.sunDone = false;
  if (w === null || w > 0.45) nudges.thirsty = false;
  if (env.heat < 0.5) nudges.hot = false;
  if (env.soak < 0.4) nudges.drown = false;
}

// Is the visitor trying a gesture right now (hands up, forming the sun, praying, pointing,
// dragging, a T)? The practice card fades back so they can see what they're doing.
function practiceTrying() {
  const st = gestures?.state;
  if (!st) return false;
  const d = st.debug || {};
  // Hands up in front of the camera counts as trying too: that's when they're watching the garden.
  return !!(st.handsSeen > 0 || st.active || st.sun || st.oProgress > 0.05 || d.o?.rays || d.pray || d.handPray || d.handRays || d.t || input.sunKey || input.rainKey);
}

// Show operator: Shift+R clears the shared garden back to bare ground.
function restartGarden() {
  if (!confirm("Clear the whole ITP garden and start again from bare ground?")) return;
  newLandField();
  posted = [];
  bedsSeen.clear();
  // A fresh day: today's Top Harvester record starts over too.
  try { localStorage.removeItem("human-nature-best"); } catch {}
  hideInfo();
  save();
  toast(HELPERS_SOW ? "Bare ground again. The helpers will start planting." : "Bare ground again. Sow something.");
}

// The menu closes when you click anywhere else, or choose something in it.
document.addEventListener("click", (e) => { if ($("menu").open && !e.target.closest("summary")) $("menu").open = false; });

$("new-field").addEventListener("click", () => {
  if (!confirm(`Clear ${loc.name} and start it again? Your coins, seeds and fruit stay.`)) return;
  newLandField();
  hideInfo();
  save();
  toast("Bare ground again. Sow something.");
});

$("guide-toggle").addEventListener("click", () => toggleControls());
$("controls-close").addEventListener("click", closeControls);

$("practice-again").addEventListener("click", () => {
  if (!gestures?.state.ready || practice.active()) return;
  closeControls();
  hideInfo();
  practice.start();
});

$("info-close").addEventListener("click", hideInfo);

requestAnimationFrame(frame);

// Show mode starts the camera by itself: the show computer has already been given permission.
if (SHOW) $("start-camera").click();
