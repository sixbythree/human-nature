// The take-home page: a visitor's portrait and harvest from the show (take.html?v=<id>),
// and a guide to every plant in the garden with real photos.

import { PLANT_INFO } from "./plant-info.js";
import { SPECIES } from "./plants.js";
import { FRUIT_NAMES } from "./farm.js";
import { watchVisit } from "./show.js";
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
  const mine = new Set();
  if (visit) {
    $("state").hidden = true;
    showPortrait(visit);
    const fruit = Object.entries(visit.fruit || {}).filter(([, n]) => n > 0);
    const seeds = Object.entries(visit.seeds || {}).filter(([, n]) => n > 0);
    for (const [s] of [...fruit, ...seeds]) mine.add(s);
    for (const [s, n] of Object.entries(visit.sowed || {})) if (n > 0) mine.add(s);
    $("haul").innerHTML = fruit.length
      ? `<p>At the Winter Show you picked ${fruit.map(([s, n]) => words(s, n)).join(", ")}, and took home ${seeds.map(([s, n]) => `${n} ${SPECIES[s].name.toLowerCase()}`).join(", ")} seeds.</p>`
      : `<p>You tended the ITP garden at the Winter Show and left it growing for the next person.</p>`;
    if (mine.size) {
      $("yours-section").hidden = false;
      $("yours").innerHTML = [...mine].filter((s) => PLANT_INFO[s]).map((s) => {
        const tag = visit.seeds?.[s] ? `Your seeds · ${visit.seeds[s]}` : visit.fruit?.[s] ? "You picked it" : "You planted it";
        return card(s, { yours: tag });
      }).join("");
      $("others-title").textContent = "The rest of the garden";
    }
  } else {
    $("title").textContent = "The ITP garden";
    $("state").textContent = id ? "We couldn't find that visit, but here is every plant in the garden." : "Every plant that grows in Human Nature, with real photos.";
  }
  $("others").innerHTML = Object.keys(PLANT_INFO).filter((s) => !mine.has(s)).map((s) => card(s, { full: false })).join("");
}

// The Firebase scripts load with defer, after this module may start.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main);
else main();
