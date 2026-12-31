// Winter Show mode: add ?itp to the address. (Without it the page is the everyday game: your own
// garden, with its intro, market and farms.) One collective garden that every visitor
// tends in turn. Each visit:
//   opening  the camera turns you into a plant person; hold still and your portrait is taken
//   playing  you tend the shared garden; what you pick and the seeds you get back are yours
//   goodbye  your portrait and harvest, a QR code to take them home, or an email link
// The visit ends with two thumbs up, rock on 🤘, or a click on the "To leave" card, or by
// itself when nobody has been in view for a while (an "Anyone there?" countdown shows first).
// The goodbye screen stays up until "Next person" is pressed (click it, or Enter, Space or N). Operator keys: E ends the visit, N goes to the next person,
// Shift+R clears the garden back to bare ground.

import { createPlantFilter } from "./opening.js";
import { drawWindowView } from "./window-view.js";
import { createCharacter, newLook } from "./character.js";
import { paint, geminiKey } from "./paint.js";
import { SPECIES } from "./plants.js";
import { FRUIT_NAMES } from "./farm.js";
import { drawThumbsUp, drawHand, POSES } from "./hand-art.js";
import { makeCard, download } from "./card.js";
import { createRecorder } from "./recorder.js";

export const SHOW = new URLSearchParams(location.search).has("itp");
if (SHOW) document.body.dataset.show = "true";

const $ = (id) => document.getElementById(id);
const cfg = () => window.showConfig || {};
const DWELL = 1.2;

let gestures = null;
let filter = null;
let stage = "off";        // off | opening | playing | goodbye
let visit = null;
let goneFor = 0;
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
  // Wait for a saved sign-in (the gallery admin's) to come back before signing in anonymously.
  await new Promise((resolve) => { const off = auth.onAuthStateChanged(() => { off(); resolve(); }); });
  if (!auth.currentUser) await auth.signInAnonymously();
  fb = app.firestore();
  return fb;
}

// A small copy of a picture for the gardeners gallery, so the page stays quick with many visits.
function thumbOf(src, width = 480) {
  if (!src) return Promise.resolve("");
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const k = Math.min(1, width / img.naturalWidth);
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => resolve("");
    img.src = src;
  });
}

function newId() {
  const abc = "abcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

// The collective garden is also kept in Firestore, so it survives a crash or a new computer.
// Only the gallery admin may save it (firestore.rules): sign in at gardeners.html?admin in the same
// browser and on the same site before running a show. Anyone else's changes stay in their browser.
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
// Two thumbs up from someone new: their picture is taken and their visit starts. It does
// nothing on the goodbye screen, which stays until "Next person" is pressed.
export function shiftStart() {
  // The picture is taken right as the thumbs-up lands, and the garden starts.
  if (stage === "opening") startVisit();
}

function startVisit() {
  takePortrait("thumbs");
  $("show-flash").animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 600, easing: "ease-out" });
  toPlaying();
}

// ---------- the portrait ----------
// The visitor's cut-out on the garden backdrop (the same mirror as the opening), taken when
// they're doing something: as their thumbs-up starts the visit, then again the first time
// they hold the sun or the rain gesture, which replaces it (with the sun or rain drawn in).
// Gemini paints whichever is the latest.
const ACTION_HOLD = 1.0;   // seconds the sun or rain gesture is held before its picture is taken
let actionFor = 0;
function takePortrait(kind) {
  if (!filter || !visit) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = opening.canvas;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const ctx = opening.ctx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Off the opening screen the mirror isn't running: draw one fresh frame (dt 1 settles the
  // face-follow and the leaves straight away). On it, the frame on screen is current.
  if (kind !== "thumbs") filter.draw(1, W, H, time);
  if (kind === "sun") drawSunOn(ctx, W, H);
  if (kind === "rain") drawRainOn(ctx, W, H);
  visit.portrait = filter.snapshot();
  visit.shot = kind;
  startPainting(visit, filter.rawFrame());
}

// A warm sun in the top corner, its glow over everything.
function drawSunOn(ctx, W, H) {
  const x = W * 0.82, y = H * 0.16, r = H * 0.09;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, Math.max(W, H));
  g.addColorStop(0, "rgba(255,214,90,0.55)");
  g.addColorStop(0.35, "rgba(255,214,90,0.18)");
  g.addColorStop(1, "rgba(255,214,90,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#f2b630";
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
    ctx.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffcf4a";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#26301f";
  ctx.stroke();
  ctx.restore();
}

// A grey sky and slanting rain over the picture.
function drawRainOn(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = "rgba(70,90,120,0.22)";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(160,200,250,0.75)";
  ctx.lineWidth = Math.max(1.5, H * 0.0025);
  ctx.lineCap = "round";
  const len = H * 0.04;
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * W * 1.1;
    const y = Math.random() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.25, y + len);
    ctx.stroke();
  }
  ctx.restore();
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

// ---------- name and email, for the final picture ----------
// Typed on the show computer at any point in the visit (people often leave before the goodbye
// screen). When the visit ends, their final picture (portrait, garden title, name) is saved
// to this computer's Downloads folder, named with their name and email, to send them; it's
// saved again once the painted portrait arrives. L downloads the list of everyone as a CSV.
const KEEP_KEY = "human-nature-keep";
const keepList = () => { try { return JSON.parse(localStorage.getItem(KEEP_KEY) || "[]"); } catch { return []; } };
function resetKeepForm() {
  $("keep-name").value = "";
  $("keep-email").value = "";
  $("keep-state").textContent = "";
  $("keep-form").dataset.saved = "false";
}
function onKeepSubmit(e) {
  e.preventDefault();
  const name = $("keep-name").value.trim();
  const email = $("keep-email").value.trim();
  if (!visit || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $("keep-state").textContent = "That email doesn't look right. Try again?"; return; }
  visit.contact = { name, email };
  $("keep-form").dataset.saved = "true";
  $("keep-state").textContent = `Saved. Your picture goes to ${email}.`;
  document.activeElement?.blur();
  // Already at the goodbye screen: save the picture now.
  if (stage === "goodbye") keepPicture(visit);
}
async function keepPicture(v) {
  if (!v.contact || !v.title) return;
  const painted = !!v.painted;
  if (v.kept === (painted ? "painted" : "plain") || v.kept === "painted") return;
  v.kept = painted ? "painted" : "plain";
  try {
    const card = await makeCard({ portrait: v.painted || v.portrait, title: v.title, why: v.titleWhy, name: v.contact.name });
    const safe = (t) => String(t || "").replace(/[\\/:*?"<>|]+/g, "").trim();
    const file = `${safe(v.contact.name) || "visitor"} - ${safe(v.contact.email)} - ${safe(v.title)}${painted ? " (painted)" : ""}.jpg`;
    download(card, file);
    const list = keepList().filter((x) => x.visit !== v.id);
    list.push({ visit: v.id, name: v.contact.name, email: v.contact.email, title: v.title, why: v.titleWhy, at: new Date().toISOString(), file, painted });
    localStorage.setItem(KEEP_KEY, JSON.stringify(list));
  } catch (e) { console.error("final picture not saved", e); v.kept = null; }
}
function downloadKeepList() {
  const rows = [["name", "email", "garden title", "why", "when", "file"], ...keepList().map((x) => [x.name, x.email, x.title, x.why, x.at, x.file])];
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  download(`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`, `human-nature-pictures-${new Date().toISOString().slice(0, 10)}.csv`);
}

function setStage(next) {
  stage = next;
  // The name and email box: in the visit panel while playing, on the goodbye screen after.
  if (next === "goodbye") $("goodbye-email").after($("keep-form"));
  else if (next === "playing") $("visit-panel").append($("keep-form"));
  document.body.dataset.stage = next;
  $("show-opening").hidden = next !== "opening";
  $("show-goodbye").hidden = next !== "goodbye";
  $("visit-panel").hidden = next !== "playing";
}

// keepLock: a new gardener's two thumbs up brought us here, so their hands stay locked.
let lockGone = 0;
let wasReady = false;
function resetOpeningText() {
  $("opening-title").textContent = "Welcome to the ITP digi-garden";
  const ready = !!gestures?.state?.ready;
  $("opening-sub").textContent = ready ? "Give two thumbs up to begin" : "Waking up the garden…";
  $("opening-cta").dataset.ready = String(ready);
}

// Each visit as a video (K arms it once; see recorder.js).
let recorder = null;

function toOpening(keepLock = false) {
  recorder?.stop();
  if (!keepLock) gestures?.unlock?.();
  visit = freshVisit();
  resetKeepForm();
  newLook();   // each visitor gets their own plant colour and flower
  resetOpeningText();
  $("opening-count").textContent = "";
  setStage("opening");
  hooks.onOpening?.();
}

function toPlaying() {
  goneFor = 0;
  setStage("playing");
  recorder?.start(visit?.id);
  renderTally();
  hooks.onPlaying?.();
}

// Gemini paints the portrait while the visitor gardens; it usually lands before they're done.
function startPainting(v, photo) {
  if (!photo || !geminiKey()) { v.paintFailed = true; return; }
  const t0 = performance.now();
  // A later picture (the sun or rain one) replaces the thumbs-up one: only its painting counts.
  const job = (v.paintJob = (v.paintJob || 0) + 1);
  v.painted = null;
  v.paintFailed = false;
  paint(photo, { model: cfg().geminiModel })
    .then((img) => {
      if (v.paintJob !== job) return;
      v.painted = img;
      console.log(`portrait painted in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
      onPainted(v);
    })
    .catch((e) => {
      console.error(e);
      if (v.paintJob !== job) return;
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
  // The painted portrait came after their picture was saved: save it again, painted.
  if (v.contact && v.kept === "plain") keepPicture(v);
  // Already saved: add the painting to their take-home page (it updates by itself).
  if (v.saved) {
    try { await (await db()).collection("visits").doc(v.id).update({ portraitPainted: v.painted, thumbPainted: await thumbOf(v.painted) }); }
    catch (e) { console.error("painted portrait not saved", e); }
  }
}

async function toGoodbye() {
  if (stage !== "playing") return;
  recorder?.stop();
  gestures?.unlock?.();      // the next person's two thumbs up locks on
  setStage("goodbye");
  goneFor = 0;
  // Their cartoon (the character drawn from how they look), before the garden lets it go.
  $("goodbye-cartoon").hidden = !hooks.drawCartoon?.($("goodbye-cartoon"));
  hooks.onGoodbye?.();
  const v = visit;
  showPortrait(v);
  const title = gardenTitle(v);
  $("goodbye-rank-name").textContent = title.name;
  $("goodbye-rank-why").textContent = title.why;
  v.title = title.name;
  v.titleWhy = title.why;
  // They left their name and email: save their final picture to this computer now.
  keepPicture(v);
  const fruit = Object.entries(v.fruit).filter(([, n]) => n > 0);
  const seeds = Object.entries(v.seeds).filter(([, n]) => n > 0);
  $("goodbye-haul").innerHTML = fruit.length
    ? `<p>You picked ${fruit.map(([s, n]) => fruitWords(s, n)).join(", ")}.</p><p>You're taking home ${seeds.map(([s, n]) => `${n} ${SPECIES[s].name.toLowerCase()}`).join(", ")} seeds.</p>`
    : `<p>You tended the garden for the next person. Thank you.</p><p>Your portrait and garden title are yours to take home.</p>`;
  $("goodbye-qr").innerHTML = "";
  $("goodbye-link-state").textContent = "Saving your garden…";
  $("goodbye-email").hidden = !cfg().emailjs;
  $("email-state").textContent = "";
  $("email-input").value = "";
  // The code opens the gardeners gallery with their own card first (?v=<id>); from there they
  // save their picture and see what they harvested.
  const url = `${cfg().gardenersUrl || cfg().takeHomeBase}?v=${v.id}`;
  try {
    const d = await db();
    if (!d) throw new Error("Firebase isn't set up in show-config.js");
    await d.collection("visits").doc(v.id).set({
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      day: new Date().toISOString().slice(0, 10),
      portrait: v.portrait || "",
      thumb: await thumbOf(v.portrait),
      fruit: v.fruit,
      seeds: v.seeds,
      sowed: v.sowed,
      cut: v.cut,
      title: v.title,
      titleWhy: title.why,
      name: v.contact?.name || "",
      acts: v.acts,
    });
    v.saved = true;
    if (v.painted) await d.collection("visits").doc(v.id).update({ portraitPainted: v.painted, thumbPainted: await thumbOf(v.painted) });
    if (visit !== v) return;
    $("goodbye-qr").innerHTML = qrSvg(url);
    $("goodbye-link-state").textContent = "Scan me!";
    v.url = url;
  } catch (e) {
    // Not saved (no Firebase yet): the code still goes to the project's page, so they can
    // find the garden and us.
    console.warn(e);
    if (visit !== v) return;
    $("goodbye-qr").innerHTML = qrSvg(cfg().gardenersUrl || cfg().takeHomeBase);
    $("goodbye-link-state").textContent = "Scan me!";
    $("goodbye-email").hidden = true;
  }
}

// The gardeners-gallery QR code on the opening screen's junk shelf.
function shelfQr() {
  const svg = qrSvg(cfg().connectUrl);
  if (!svg) return;
  $("shelf-qr").setAttribute("href", `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  $("shelf-connect").setAttribute("visibility", "visible");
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
      if (el.closest("[hidden]") || el.dataset.dwellOff === "true") continue;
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
  const need = Number(over.dataset.dwellTime) || DWELL;
  over.style.setProperty("--dwell", String(Math.min(1, dwellT / need)));
  if (dwellT >= need) {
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
    // Until the hand model has loaded, a thumbs-up can't be read: say so instead of asking.
    const ready = !!st?.ready;
    if (ready !== wasReady) { wasReady = ready; resetOpeningText(); }
    // Someone started (thumbs up is read) and walked off before the garden came up: let go.
    lockGone = gestures?.locked?.() && !someone ? lockGone + dt : 0;
    if (lockGone > 6) { lockGone = 0; gestures.unlock(); resetOpeningText(); }
  } else if (stage === "playing") {
    // Their first sun or rain, held a moment: the portrait is retaken mid-gesture.
    const action = st?.sun ? "sun" : st?.active === "rain" ? "rain" : null;
    actionFor = action ? actionFor + dt : 0;
    if (action && actionFor > ACTION_HOLD && visit && !["sun", "rain"].includes(visit.shot)) takePortrait(action);
    goneFor = someone ? 0 : goneFor + dt;
    const leaveAfter = cfg().leaveAfter || 15;
    // After a few seconds with nobody in view, say so and count down, so it's clear why the
    // garden is about to go back to the start.
    const warn = goneFor > Math.min(4, leaveAfter / 3);
    $("away-banner").hidden = !warn;
    if (warn) $("away-text").textContent = `Going back to the start in ${Math.max(1, Math.ceil(leaveAfter - goneFor))}…`;
    if (goneFor > leaveAfter) toGoodbye();
  } else if (stage === "goodbye") {
    // The goodbye screen goes back to the start goodbyeIdle seconds after it appears, whoever
    // is still in view (people walking past kept it up forever). The last 5 s count down.
    // Next person, N, Enter or Space go at once.
    goneFor += dt;
    const idleAfter = cfg().goodbyeIdle || 15;
    const warn = goneFor > idleAfter - 5;
    $("away-banner").hidden = !warn;
    if (warn) $("away-text").textContent = `Going back to the start in ${Math.max(1, Math.ceil(idleAfter - goneFor))}…`;
    if (goneFor > idleAfter) toOpening();
  }
  if (stage === "opening") $("away-banner").hidden = true;
  // How to leave: in the corner while playing (not during the practice round), the gesture
  // drawn moving; it lights up while someone holds it.
  const leaving = cfg().leaveGesture !== false && stage === "playing" && !hooks.practicing?.() && !hooks.inBooth?.();
  $("done-button").hidden = !leaving;
  if (leaving) {
    const cv = $("exit-pic");
    const ctx = cv.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawLeaveHand(ctx, performance.now() / 1000, (st?.exitProgress || 0));
    $("done-button").dataset.on = String((st?.exitProgress || 0) > 0.05);
  }
  thumbsMeter(st);
  dwell(dt, c);
}

// The leave hint's picture: a big rock-on hand 🤘 that shakes, then holds while a ring fills
// (as they hold it for real, the ring shows their own progress).
function drawLeaveHand(ctx, t, held) {
  const p = (t % 2.6) / 2.6;
  const shake = held > 0.05 || p > 0.35 ? 0 : Math.sin(p * Math.PI * 12) * 6;
  drawHand(ctx, { x: 82, y: 132 + shake, size: 50, side: "right", pose: POSES.rock });
  const k = held > 0.05 ? held : p > 0.35 ? Math.min(1, (p - 0.35) / 0.5) : 0;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(38,48,31,0.15)";
  ctx.beginPath(); ctx.arc(160, 48, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#f2c84b";
  ctx.beginPath(); ctx.arc(160, 48, 24, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// While someone holds a thumbs-up, a meter at the top fills, so they know it's being read.
let thumbsPicDrawn = "";
let farThumbAt = -10;
function drawThumbsPic(kind) {
  if (thumbsPicDrawn === kind) return;
  const cv = $("thumbs-pic");
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (kind === "hand") drawHand(ctx, { x: 100, y: 130, size: 40, side: "right", pose: POSES.rock });
  else if (kind === "peace") drawHand(ctx, { x: 100, y: 130, size: 40, side: "right", pose: POSES.peace });
  else drawThumbsUp(ctx, 100, 126, 40);
  thumbsPicDrawn = kind;
}
function thumbsMeter(st) {
  // The photobooth uses thumbs up and 🤘 for its own things and says so itself.
  if (hooks.inBooth?.()) { $("thumbs-meter").hidden = true; return; }
  const starting = st?.thumbsStarting;
  // Ending: two thumbs up, or rock on 🤘, whichever is further along.
  const hand = !starting && (st?.exitProgress || 0) > (st?.thumbsProgress || 0);
  let k = hand ? st.exitProgress : st?.thumbsProgress || 0;
  // A peace sign being held (opens the guide): the same meter, so they know to keep holding.
  const peace = !starting && stage === "playing" && (st?.guideProgress || 0) > k;
  if (peace) k = st.guideProgress;
  // Starting counts on the opening and goodbye screens; finishing only while playing.
  const show = k > 0.08 && (starting ? stage === "opening" : stage === "playing" && (peace || !hooks.practicing?.()));
  // A thumbs-up held too far back (close to the body) doesn't count: say so, for a moment.
  const t = performance.now() / 1000;
  if (stage === "opening" && st?.farThumbs > 0) farThumbAt = t;
  const reach = !show && stage === "opening" && t - farThumbAt < 1.5;
  $("thumbs-meter").hidden = !show && !reach;
  $("thumbs-meter").dataset.reach = String(reach);
  if (reach) {
    drawThumbsPic("thumbs");
    $("thumbs-text").textContent = "Reach your thumbs out toward the screen!";
    $("thumbs-fill").style.width = "0%";
    return;
  }
  if (!show) return;
  drawThumbsPic(peace ? "peace" : hand ? "hand" : "thumbs");
  $("thumbs-text").textContent = starting ? "Hold it… starting your visit" : peace ? "Keep holding your peace sign… opening the guide" : hand ? "Keep rocking 🤘 to finish your visit…" : "Keep both thumbs up to finish your visit…";
  $("thumbs-fill").style.width = `${Math.round(k * 100)}%`;
}

// ---------- start ----------

export async function begin(g, h = {}) {
  if (!SHOW) return;
  gestures = g;
  hooks = h;
  document.body.dataset.show = "true";
  if (!geminiKey()) console.warn("No Gemini key on this computer: portraits won't be painted. Open once with ?show&gemini=KEY");
  opening = { canvas: $("opening-canvas"), ctx: $("opening-canvas").getContext("2d") };
  if (cfg().recordVisits !== false && navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder) {
    recorder = createRecorder({ say: toast, maxSeconds: () => cfg().recordMax || 90 });
  }
  $("done-button").addEventListener("click", () => toGoodbye());
  $("next-button").addEventListener("click", () => toOpening());
  $("goodbye-email").addEventListener("submit", sendEmail);
  $("keep-form").addEventListener("submit", onKeepSubmit);
  window.addEventListener("keydown", (e) => {
    if (e.target.closest?.("input")) return;
    const k = e.key.toLowerCase();
    if (e.key === "R" && e.shiftKey) hooks.onRestart?.();
    else if (k === "e" && stage === "playing") toGoodbye();
    else if (k === "n") toOpening();
    else if (k === "l") downloadKeepList();
    else if (k === "k" && !e.repeat) recorder ? recorder.toggleArm() : toast("Visit recording isn't available in this browser");
    // On the goodbye screen, Enter or Space is "Next person" (back to the start screen).
    else if ((k === " " || e.key === "Enter") && stage === "goodbye" && !e.repeat) { e.preventDefault(); toOpening(); }
    else if (k === " " && stage === "opening") {
      // Start without the thumbs-up (operator testing): every hand counts until the visit ends.
      gestures?.free?.();
      startVisit();
    }
  });
  // The two thumbs up drawn on the opening banner.
  drawThumbsUp($("cta-thumbs").getContext("2d"), 100, 85, 42);
  // The gardeners-gallery code on the junk shelf (the QR library may still be loading).
  shelfQr();
  window.addEventListener("load", shelfQr);
  toOpening();
  $("opening-sub").textContent = "Waking up the garden…";
  try {
    // ?mirror=character draws the visitor as a 2D plant character instead of the camera picture.
    // The plant mirror puts the visitor outside the ITP floor's window (see window-view.js).
    const mirrorOpts = { video: $("video"), canvas: opening.canvas, bodyPts: () => gestures.state.bodyPts, backdrop: drawWindowView };
    filter = new URLSearchParams(location.search).get("mirror") === "character" ? createCharacter(mirrorOpts) : await createPlantFilter(mirrorOpts);
    resetOpeningText();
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

// The gardeners gallery: every visit, newest first, updating as people finish.
export async function watchVisits(cb, limit = 300) {
  const d = await db();
  if (!d) throw new Error("not set up");
  return d.collection("visits").orderBy("createdAt", "desc").limit(limit)
    .onSnapshot((snap) => cb(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))), (e) => { console.error(e); cb(null); });
}

// Gallery admin: one email/password account (login in tools/.admin-login, not in the repo);
// Firestore rules let only it delete visits.
const ADMIN_EMAIL = "admin@human-nature-garden.firebaseapp.com";
export async function adminSignIn(password) {
  const d = await db();
  if (!d) throw new Error("not set up");
  await firebase.app("show").auth().signInWithEmailAndPassword(ADMIN_EMAIL, password);
}
export async function adminSignOut() {
  await firebase.app("show").auth().signOut();
  fb = null;
}
export async function isAdmin() {
  const d = await db();
  return !!d && firebase.app("show").auth().currentUser?.email === ADMIN_EMAIL;
}
export async function deleteVisit(id) {
  const d = await db();
  if (!d) throw new Error("not set up");
  await d.collection("visits").doc(id).delete();
}

// The photobooth strip (booth.js), saved with this visit so it shows on their own page. One
// per visit: a new strip replaces the last. Kept apart from the visit (which the gallery reads)
// so the gallery stays small.
export async function saveBooth(strip) {
  const v = visit;
  if (!v) throw new Error("no visit");
  const d = await db();
  if (!d) throw new Error("not set up");
  await d.collection("booth").doc(v.id).set({ strip, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
  v.booth = true;
}
export async function loadBooth(id) {
  const d = await db();
  if (!d) return null;
  const snap = await d.collection("booth").doc(id).get();
  return snap.exists ? snap.data().strip : null;
}

// Sign-ups from each visitor's own page: name, email, rating (0 = none, 1–5) and whether they
// want updates. Only the gallery admin can read them back (firestore.rules).
export async function saveSignup({ visit, name, email, rating, updates }) {
  const d = await db();
  if (!d) throw new Error("not set up");
  await d.collection("signups").add({
    visit: String(visit || "").slice(0, 40),
    name: String(name || "").trim().slice(0, 80),
    email: String(email || "").trim().slice(0, 200),
    rating: Math.max(0, Math.min(5, Math.round(Number(rating) || 0))),
    updates: !!updates,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
  });
}
export async function loadSignups() {
  const d = await db();
  if (!d) throw new Error("not set up");
  const snap = await d.collection("signups").orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

// The take-home page reads this too.
export async function loadVisit(id) {
  const d = await db();
  if (!d) throw new Error("not set up");
  const snap = await d.collection("visits").doc(id).get();
  return snap.exists ? snap.data() : null;
}
