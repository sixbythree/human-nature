// Winter Show mode: the default (add ?classic to the address for the old single-player game,
// with its intro, market and farms). One collective garden that every visitor
// tends in turn. Each visit:
//   opening  the camera turns you into a plant person; hold still and your portrait is taken
//   playing  you tend the shared garden; what you pick and the seeds you get back are yours
//   goodbye  your portrait and harvest, a QR code to take them home, or an email link
// The visit ends with the "I'm done" button (hover on it or click it), or by itself when
// nobody has been in view for a while. Operator keys: E ends the visit, N goes to the next person,
// Shift+R clears the garden back to bare ground.

import { createPlantFilter } from "./opening.js";
import { drawWindowView } from "./window-view.js";
import { createCharacter, newLook } from "./character.js";
import { paint, geminiKey } from "./paint.js";
import { SPECIES } from "./plants.js";
import { FRUIT_NAMES } from "./farm.js";

export const SHOW = !new URLSearchParams(location.search).has("classic");
if (SHOW) document.body.dataset.show = "true";

const $ = (id) => document.getElementById(id);
const cfg = () => window.showConfig || {};
const DWELL = 1.2;

let gestures = null;
let filter = null;
let stage = "off";        // off | opening | playing | goodbye
let visit = null;
let seenFor = 0;
let goneFor = 0;
let countdown = -1;
let goodbyeLeft = 0;
let goodbyeAt = 0;
let time = 0;
let opening = null;       // { canvas, ctx }
let hooks = {};

// ---------- Firebase (the show's own project) ----------

let fb = null;
async function db() {
  if (fb) return fb;
  const conf = cfg().firebase;
  if (!conf || !window.firebase) return null;
  const app = firebase.apps.find((a) => a.name === "show") || firebase.initializeApp(conf, "show");
  const auth = app.auth();
  if (!auth.currentUser) await auth.signInAnonymously();
  fb = app.firestore();
  return fb;
}

function newId() {
  const abc = "abcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

// The collective garden is also kept in Firestore, so it survives a crash or a new computer.
let lastGardenSave = 0;
export async function saveGarden(profile) {
  if (!SHOW || performance.now() - lastGardenSave < 30000) return;
  lastGardenSave = performance.now();
  try {
    const d = await db();
    if (!d) return;
    await d.collection("gardens").doc("itp").set({ data: JSON.stringify(profile), savedAt: profile.savedAt || Date.now() });
  } catch (e) { console.warn("garden not saved to the cloud", e); }
}

export async function restoreGarden(localSavedAt) {
  if (!SHOW) return null;
  try {
    const d = await db();
    if (!d) return null;
    const snap = await d.collection("gardens").doc("itp").get();
    if (!snap.exists) return null;
    const { data, savedAt } = snap.data();
    if ((savedAt || 0) <= (localSavedAt || 0)) return null;
    return JSON.parse(data);
  } catch (e) { console.warn("couldn't read the cloud garden", e); return null; }
}

// ---------- the visit ----------

function freshVisit() {
  return { id: newId(), startedAt: Date.now(), portrait: null, painted: null, paintFailed: false, saved: false, fruit: {}, seeds: {}, sowed: {}, cut: {}, acts: { shooed: 0, prayers: 0, rain: 0, sun: 0, weeds: 0 } };
}
const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

export function harvest(species, count, seeds) {
  if (stage !== "playing" || !visit) return;
  add(visit.fruit, species, count);
  add(visit.seeds, species, seeds);
  renderTally();
}
export function sowed(species) { if (stage === "playing" && visit) add(visit.sowed, species); }
export function cut(species) { if (stage === "playing" && visit) add(visit.cut, species); }
export const playing = () => !SHOW || stage === "playing";
// Other things a visitor does, for their garden title: shooed, prayers, rain (answered), sun
// (seconds), weeds.
export function act(kind, n = 1) { if (stage === "playing" && visit) visit.acts[kind] = (visit.acts[kind] || 0) + n; }
// Two thumbs up (or the "I'm done" button) ends the visit.
export function end() { toGoodbye(); }
// Two thumbs up from someone new: their shift starts (the portrait countdown first). On the
// goodbye screen it skips ahead to the next person once the last one has had a moment.
export function shiftStart() {
  if (stage === "goodbye" && time - goodbyeAt > 5) toOpening(true);
  if (stage === "opening") {
    seenFor = Math.max(seenFor, 0.5);
    $("opening-title").textContent = "You're part of the garden now";
    $("opening-sub").textContent = "Hold still while the garden takes your picture…";
  }
}

// ---------- the visitor's garden title ----------
// Everyone leaves with a title for how they tended the garden. "Top harvester" is measured
// against everyone else today, kept on this computer.
const BEST_KEY = "human-nature-best";
function todaysBest() {
  try {
    const b = JSON.parse(localStorage.getItem(BEST_KEY) || "null");
    return b && b.day === new Date().toISOString().slice(0, 10) ? b.n : 0;
  } catch { return 0; }
}
function gardenTitle(v) {
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const picked = sum(v.fruit);
  const sown = sum(v.sowed);
  const a = v.acts;
  const best = todaysBest();
  const kinds = Object.keys(v.fruit).filter((k) => v.fruit[k] > 0).length;
  if (picked > 0 && picked > best) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ day: new Date().toISOString().slice(0, 10), n: picked })); } catch {}
    return { name: "Top Harvester", why: best ? `${picked} fruit: the most anyone has picked today.` : `${picked} fruit: the first harvest of the day.` };
  }
  // Otherwise the thing they did most, each weighed so one of anything counts about the same.
  const scores = [
    { name: "Harvest Keeper", n: picked / 3, why: `You picked ${picked} fruit${kinds > 1 ? ` from ${kinds} kinds of plant` : ""}.` },
    { name: "Seed Sower", n: sown / 3, why: `You planted ${sown} seeds for the next visitors.` },
    { name: "Rain Maker", n: a.rain / 1.5 + a.prayers / 4, why: a.rain ? `${a.rain} of your rain prayers were answered.` : `You prayed for rain ${a.prayers} times.` },
    { name: "Sun Bringer", n: a.sun / 15, why: `You held the sun up for ${Math.round(a.sun)} seconds.` },
    { name: "Bug Shooer", n: a.shooed / 1.5, why: `You chased off ${a.shooed} hungry bug${a.shooed === 1 ? "" : "s"}.` },
    { name: "Weed Warrior", n: a.weeds / 1.5, why: `You cut down ${a.weeds} weed${a.weeds === 1 ? "" : "s"}.` },
  ].sort((x, y) => y.n - x.n);
  if (scores[0].n >= 0.5) return scores[0];
  return { name: "Garden Visitor", why: "You stopped by and kept the garden company." };
}


function fruitWords(species, n) {
  const names = FRUIT_NAMES[species] || [SPECIES[species]?.name.toLowerCase(), SPECIES[species]?.name.toLowerCase()];
  return `${n} ${n === 1 ? names[0] : names[1]}`;
}

function renderTally() {
  const el = $("visit-tally");
  if (!el || !visit) return;
  const fruit = Object.entries(visit.fruit).filter(([, n]) => n > 0);
  const seeds = Object.values(visit.seeds).reduce((a, b) => a + b, 0);
  el.textContent = fruit.length ? `${fruit.map(([s, n]) => fruitWords(s, n)).join(", ")} · ${seeds} seeds` : "Nothing yet. Pick something ripe.";
}

function setStage(next) {
  stage = next;
  document.body.dataset.stage = next;
  $("show-opening").hidden = next !== "opening";
  $("show-goodbye").hidden = next !== "goodbye";
  $("visit-panel").hidden = next !== "playing";
}

// keepLock: a new gardener's two thumbs up brought us here, so their hands stay locked.
let lockGone = 0;
function resetOpeningText() {
  $("opening-title").textContent = "Welcome to the ITP digi-garden";
  $("opening-sub").textContent = "Walk up to the window and give two thumbs up to start gardening.";
}

function toOpening(keepLock = false) {
  if (!keepLock) gestures?.unlock?.();
  visit = freshVisit();
  newLook();   // each visitor gets their own plant colour and flower
  seenFor = 0;
  countdown = -1;
  resetOpeningText();
  $("opening-count").textContent = "";
  setStage("opening");
  hooks.onOpening?.();
}

function toPlaying() {
  goneFor = 0;
  setStage("playing");
  renderTally();
  hooks.onPlaying?.();
}

// Gemini paints the portrait while the visitor gardens; it usually lands before they're done.
function startPainting(v, photo) {
  if (!photo || !geminiKey()) { v.paintFailed = true; return; }
  const t0 = performance.now();
  paint(photo, { model: cfg().geminiModel })
    .then((img) => {
      v.painted = img;
      console.log(`portrait painted in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
      onPainted(v);
    })
    .catch((e) => {
      console.error(e);
      v.paintFailed = true;
      if (visit === v && stage === "goodbye") showPortrait(v);
    });
}

function showPortrait(v) {
  const src = v.painted || v.portrait || "";
  $("goodbye-portrait").src = src;
  $("goodbye-portrait").hidden = !src;
  $("goodbye-painting").hidden = !!v.painted || v.paintFailed || !v.portrait;
}

async function onPainted(v) {
  if (visit === v && stage === "goodbye") showPortrait(v);
  // Already saved: add the painting to their take-home page (it updates by itself).
  if (v.saved) {
    try { await (await db()).collection("visits").doc(v.id).update({ portraitPainted: v.painted }); }
    catch (e) { console.error("painted portrait not saved", e); }
  }
}

async function toGoodbye() {
  if (stage !== "playing") return;
  gestures?.unlock?.();      // the next person's two thumbs up locks on
  goodbyeAt = time;
  setStage("goodbye");
  // Their cartoon (the character drawn from how they look), before the garden lets it go.
  $("goodbye-cartoon").hidden = !hooks.drawCartoon?.($("goodbye-cartoon"));
  hooks.onGoodbye?.();
  goodbyeLeft = cfg().goodbyeFor || 90;
  const v = visit;
  showPortrait(v);
  const title = gardenTitle(v);
  $("goodbye-rank-name").textContent = title.name;
  $("goodbye-rank-why").textContent = title.why;
  v.title = title.name;
  const fruit = Object.entries(v.fruit).filter(([, n]) => n > 0);
  const seeds = Object.entries(v.seeds).filter(([, n]) => n > 0);
  $("goodbye-haul").innerHTML = fruit.length
    ? `<p>You picked ${fruit.map(([s, n]) => fruitWords(s, n)).join(", ")}.</p><p>You're taking home ${seeds.map(([s, n]) => `${n} ${SPECIES[s].name.toLowerCase()}`).join(", ")} seeds.</p>`
    : `<p>You tended the garden for the next person. Thank you.</p><p>Your portrait and a guide to every plant in it are yours to take home.</p>`;
  $("goodbye-qr").innerHTML = "";
  $("goodbye-link-state").textContent = "Saving your garden…";
  $("goodbye-email").hidden = !cfg().emailjs;
  $("email-state").textContent = "";
  $("email-input").value = "";
  const url = `${cfg().takeHomeBase}?v=${v.id}`;
  try {
    const d = await db();
    if (!d) throw new Error("Firebase isn't set up in show-config.js");
    await d.collection("visits").doc(v.id).set({
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      day: new Date().toISOString().slice(0, 10),
      portrait: v.portrait || "",
      fruit: v.fruit,
      seeds: v.seeds,
      sowed: v.sowed,
      cut: v.cut,
      title: v.title,
      acts: v.acts,
    });
    v.saved = true;
    if (v.painted) await d.collection("visits").doc(v.id).update({ portraitPainted: v.painted });
    if (visit !== v) return;
    $("goodbye-qr").innerHTML = qrSvg(url);
    $("goodbye-link-state").textContent = "Scan to take it home";
    v.url = url;
  } catch (e) {
    // Not saved (no Firebase yet): the code still goes to the project's page, so they can
    // find the garden and us.
    console.warn(e);
    if (visit !== v) return;
    $("goodbye-qr").innerHTML = qrSvg(cfg().takeHomeBase);
    $("goodbye-link-state").textContent = "Scan to find the garden and us";
    $("goodbye-email").hidden = true;
  }
}

// A QR code as an SVG string (empty if the QR library hasn't loaded).
export function qrSvg(url) {
  if (!url || !window.qrcode) return "";
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

async function sendEmail(e) {
  e.preventDefault();
  const to = $("email-input").value.trim();
  const ej = cfg().emailjs;
  if (!to || !ej || !visit?.url) return;
  $("email-state").textContent = "Sending…";
  try {
    await emailjs.send(ej.serviceId, ej.templateId, {
      to_email: to,
      link: visit.url,
      harvest: $("goodbye-haul").innerText,
    }, { publicKey: ej.publicKey });
    $("email-state").textContent = "Sent. Check your inbox (and spam).";
    $("email-input").value = "";
  } catch (err) {
    console.error(err);
    $("email-state").textContent = "That didn't send. Scan the QR code instead.";
  }
}

// ---------- each frame ----------

// Buttons with data-dwell can be pressed by holding the hand cursor over them.
let dwellEl = null;
let dwellT = 0;
function dwell(dt, c) {
  let over = null;
  if (c.visible && c.hand && !c.fist) {
    const x = c.x * window.innerWidth;
    const y = c.y * window.innerHeight;
    for (const el of document.querySelectorAll("[data-dwell]")) {
      if (el.closest("[hidden]")) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) over = el;
    }
  }
  if (over !== dwellEl) {
    dwellEl?.style.setProperty("--dwell", "0");
    dwellEl = over;
    dwellT = 0;
  }
  if (!over) return;
  dwellT += dt;
  over.style.setProperty("--dwell", String(Math.min(1, dwellT / DWELL)));
  if (dwellT >= DWELL) {
    dwellT = -1.5;
    over.click();
  }
}

export function frame(dt, c) {
  if (!SHOW || stage === "off") return;
  time += dt;
  const st = gestures?.state;
  const someone = !!(st && (st.bodySeen || st.handsSeen));

  if (stage === "opening") {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = opening.canvas;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    opening.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // While the mirror is still loading (or if it failed), the window shows the view anyway.
    if (filter) filter.draw(dt, W, H, time);
    else drawWindowView(opening.ctx, W, H);
    const body = !!st?.bodyPts?.left_shoulder && !!st?.bodyPts?.right_shoulder;
    seenFor = body ? seenFor + dt : Math.max(0, seenFor - dt * 2);
    // Someone locked on and then walked off: let go, so the next person can start.
    lockGone = gestures?.locked?.() && !someone ? lockGone + dt : 0;
    if (lockGone > 6) { lockGone = 0; countdown = -1; gestures.unlock(); $("opening-count").textContent = ""; resetOpeningText(); }
    // The countdown starts once someone has given two thumbs up (their hands are locked).
    if (countdown < 0 && seenFor > 0.3 && gestures?.locked?.()) countdown = 3.99;
    if (countdown >= 0) {
      if (!body) { countdown = -1; $("opening-count").textContent = ""; resetOpeningText(); }
      else {
        countdown -= dt;
        $("opening-title").textContent = "You're part of the garden now";
        $("opening-sub").textContent = "Hold still while the garden takes your picture…";
        $("opening-count").textContent = countdown > 0 ? String(Math.ceil(countdown - 0.99) || "") : "";
        if (countdown <= 0) {
          countdown = -1;
          visit.portrait = filter ? filter.snapshot() : null;
          startPainting(visit, filter ? filter.rawFrame() : null);
          $("show-flash").animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 600, easing: "ease-out" });
          toPlaying();
        }
      }
    }
  } else if (stage === "playing") {
    goneFor = someone ? 0 : goneFor + dt;
    if (goneFor > (cfg().leaveAfter || 15)) toGoodbye();
  } else if (stage === "goodbye") {
    const typing = document.activeElement === $("email-input");
    if (!typing) goodbyeLeft -= dt;
    if (goodbyeLeft <= 0) toOpening();
  }
  dwell(dt, c);
}

// ---------- start ----------

export async function begin(g, h = {}) {
  if (!SHOW) return;
  gestures = g;
  hooks = h;
  document.body.dataset.show = "true";
  if (!geminiKey()) console.warn("No Gemini key on this computer: portraits won't be painted. Open once with ?show&gemini=KEY");
  opening = { canvas: $("opening-canvas"), ctx: $("opening-canvas").getContext("2d") };
  $("done-button").addEventListener("click", () => toGoodbye());
  $("next-button").addEventListener("click", () => toOpening());
  $("goodbye-email").addEventListener("submit", sendEmail);
  window.addEventListener("keydown", (e) => {
    if (e.target.closest?.("input")) return;
    const k = e.key.toLowerCase();
    if (e.key === "R" && e.shiftKey) hooks.onRestart?.();
    else if (k === "e" && stage === "playing") toGoodbye();
    else if (k === "n") toOpening();
    else if (k === " " && stage === "opening") {
      // Skip the wait; with nobody in view (operator testing), go straight into the garden,
      // with every hand counting until the visit ends.
      if (gestures?.state?.bodyPts?.left_shoulder && gestures?.locked?.()) seenFor = 3;
      else { gestures?.free?.(); toPlaying(); }
    }
  });
  toOpening();
  $("opening-sub").textContent = "Waking up the garden…";
  try {
    // ?mirror=character draws the visitor as a 2D plant character instead of the camera picture.
    // The plant mirror puts the visitor outside the ITP floor's window (see window-view.js).
    const mirrorOpts = { video: $("video"), canvas: opening.canvas, bodyPts: () => gestures.state.bodyPts, backdrop: drawWindowView };
    filter = new URLSearchParams(location.search).get("mirror") === "character" ? createCharacter(mirrorOpts) : await createPlantFilter(mirrorOpts);
    $("opening-sub").textContent = "Walk up to the window and give two thumbs up to start gardening.";
  } catch (e) {
    console.error("plant filter didn't load", e);
    $("opening-sub").textContent = "Stand where the camera can see you.";
  }
}

// The take-home page listens to its visit, so a portrait painted after they scanned still shows up.
export async function watchVisit(id, cb) {
  const d = await db();
  if (!d) throw new Error("not set up");
  return d.collection("visits").doc(id).onSnapshot((snap) => cb(snap.exists ? snap.data() : null), (e) => { console.error(e); cb(null); });
}

// The take-home page reads this too.
export async function loadVisit(id) {
  const d = await db();
  if (!d) throw new Error("not set up");
  const snap = await d.collection("visits").doc(id).get();
  return snap.exists ? snap.data() : null;
}
