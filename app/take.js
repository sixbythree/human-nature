// The take-home page: a visitor's portrait and harvest from the show (take.html?v=<id>),
// and a guide to every plant in the garden with real photos.

import { PLANT_INFO } from "./plant-info.js";
import { SPECIES } from "./plants.js";
import { FRUIT_NAMES } from "./farm.js";
import { watchVisit, saveSignup, loadBooth } from "./show.js";
import { makeCard } from "./card.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function card(id, { yours = "", full = true } = {}) {
  const p = PLANT_INFO[id];
  const sp = SPECIES[id];
  if (!p) return "";
  const photos = p.photos.map((ph) => `<img src="${esc(ph.src)}" alt="A real ${esc(sp.name.toLowerCase())}" loading="lazy">`).join("");
  const credits = p.photos.map((ph) => esc(ph.credit.replace(/, uploaded by .*/, ""))).join(" · ");
  return `<article class="plant">
    ${yours ? `<span class="yours">${esc(yours)}</span>` : ""}
    <h3>${esc(sp.name)}</h3>
    <p class="latin">${esc(p.latin)}${p.family ? ` · ${esc(p.family)} family` : ""}${sp.kind === "weed" ? " · a weed" : ""}</p>
    <div class="photos">${photos}</div>
    ${full ? `<p class="credit">${credits}</p>` : ""}
    <p><span class="label">Known for.</span> ${esc(p.knownFor)}</p>
    ${full ? `<p><span class="label">What people do with it.</span> ${esc(p.uses)}</p><p>${esc(p.summary)}</p>` : ""}
    <p class="links"><a href="${esc(p.links.wikipedia)}">Wikipedia</a> · <a href="${esc(p.links.inaturalist)}">See it on iNaturalist</a></p>
  </article>`;
}

function words(id, n) {
  const names = FRUIT_NAMES[id];
  return `${n} ${names ? (n === 1 ? names[0] : names[1]) : SPECIES[id].name.toLowerCase()}`;
}

async function main() {
  const id = new URLSearchParams(location.search).get("v");
  if (!id) return render(null, null);
  let first = true;
  try {
    await watchVisit(id, (visit) => {
      if (first) { first = false; render(visit, id); }
      else if (visit) showPortrait(visit);
    });
  } catch (e) {
    console.error(e);
    render(null, id);
  }
}

let cardFor = "";
function showPortrait(visit) {
  const src = visit.portraitPainted || visit.portrait;
  $("portrait").hidden = !src;
  if (!src) return;
  $("portrait-img").src = src;
  // The title, under the picture; "Save your picture" saves both together, like the goodbye
  // screen (the plain portrait until that's made).
  $("garden-title").hidden = !visit.title;
  $("gt-name").textContent = visit.title || "";
  $("gt-why").textContent = visit.titleWhy || "";
  $("portrait-save").href = src;
  const key = `${src.length}:${visit.title}`;
  if (cardFor !== key) {
    cardFor = key;
    makeCard({ portrait: src, title: visit.title, why: visit.titleWhy, name: visit.name })
      .then((card) => { if (cardFor === key) $("portrait-save").href = card; })
      .catch((e) => console.warn("card not made", e));
  }
  const waiting = !visit.portraitPainted && visit.createdAt && Date.now() - visit.createdAt.toMillis() < 5 * 60 * 1000;
  $("portrait-note").hidden = !waiting;
}

function render(visit, id) {
  if (visit) {
    $("state").hidden = true;
    showPortrait(visit);
    // A gardener's page shows only what they harvested, not the whole garden.
    const fruit = Object.entries(visit.fruit || {}).filter(([s, n]) => n > 0 && SPECIES[s]).sort((a, b) => b[1] - a[1]);
    const seeds = Object.entries(visit.seeds || {}).filter(([s, n]) => n > 0 && SPECIES[s]);
    $("haul").innerHTML = fruit.length
      ? `<p>At the Winter Show you picked ${fruit.map(([s, n]) => words(s, n)).join(", ")}${seeds.length ? `, and took home ${seeds.map(([s, n]) => `${n} ${SPECIES[s].name.toLowerCase()}`).join(", ")} seeds` : ""}.</p>`
      : `<p>You tended the ITP garden at the Winter Show and left it growing for the next person.</p>`;
    const picked = fruit.filter(([s]) => PLANT_INFO[s]);
    $("yours-section").hidden = !picked.length;
    $("yours-title").textContent = "What you harvested";
    $("yours").innerHTML = picked.map(([s, n]) => card(s, { yours: `You picked ${words(s, n)}` })).join("");
    $("others-section").hidden = true;
    setupStay(visit, id);
    // Their photobooth strip, if they found the hidden booth.
    loadBooth(id).then((strip) => {
      if (!strip) return;
      $("booth-strip-img").src = strip;
      $("booth-strip-save").href = strip;
      $("booth-strip").hidden = false;
    }).catch((e) => console.warn("no photobooth strip", e));
    return;
  }
  $("title").textContent = "The ITP garden";
  $("state").textContent = id ? "We couldn't find that visit, but here is every plant in the garden." : "Every plant that grows in Human Nature, with real photos.";
  $("others").innerHTML = Object.keys(PLANT_INFO).map((s) => card(s, { full: false })).join("");
}

// Stay in the garden: a rating (🌻 1–5), name, email and an updates opt-in, saved privately.
// The rating alone is enough; the email is needed only to get updates. Once sent, this
// browser remembers it for this visit and shows the thank-you instead.
const RATE_WORDS = ["", "Not for me", "It was OK", "Good", "Really good", "Loved it"];
const sentKey = (id) => `human-nature-signup-${id}`;
function thanks(rating, updates) {
  $("stay").hidden = true;
  $("stay-thanks").hidden = false;
  const parts = [];
  if (rating) parts.push(`You gave the garden ${rating} of 5.`);
  if (updates) parts.push("We'll write when Human Nature grows.");
  $("stay-thanks-note").textContent = parts.join(" ");
}
function setupStay(visit, id) {
  try {
    const sent = JSON.parse(localStorage.getItem(sentKey(id)) || "null");
    if (sent) return thanks(sent.rating, sent.updates);
  } catch { /* blocked */ }
  $("stay").hidden = false;
  if (visit.name) $("stay-name").value = visit.name;
  let rating = 0;
  const stars = [...$("stars").querySelectorAll("button")];
  const setRating = (n) => {
    rating = n;
    stars.forEach((b, i) => { b.classList.toggle("on", i < n); b.setAttribute("aria-pressed", String(i < n)); });
    $("rate-word").textContent = RATE_WORDS[n];
  };
  stars.forEach((b) => b.addEventListener("click", () => setRating(Number(b.dataset.n))));
  $("stay").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("stay-name").value.trim();
    const email = $("stay-email").value.trim();
    const updates = $("stay-updates").checked;
    const err = (msg) => { $("stay-error").textContent = msg; };
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("That email doesn't look right.");
    if (updates && !email) return err("Add your email to get updates.");
    if (!rating && !email) return err("Pick a rating, or leave your email.");
    err("");
    $("stay-send").disabled = true;
    $("stay-send").textContent = "Sending…";
    try {
      await saveSignup({ visit: id, name, email, rating, updates });
      try { localStorage.setItem(sentKey(id), JSON.stringify({ rating, updates })); } catch { /* blocked */ }
      thanks(rating, updates);
    } catch (e2) {
      console.error(e2);
      err("That didn't send. Check your connection and try again.");
      $("stay-send").disabled = false;
      $("stay-send").textContent = "Send";
    }
  });
}

// The Firebase scripts load with defer, after this module may start.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main);
else main();
