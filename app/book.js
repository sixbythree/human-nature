// The plant book (everyday game only): a page for every plant in the garden, filled in as you
// go. Opening a plant's card finds its page (a real photo, its name, what it is). Picking its
// fruit, or cutting it down if it's a weed, fills in the rest. Kept in profile.book:
//   { tomato: { met: true, done: true, count: 12 } }   count = fruit picked, or weeds cut
import { SPECIES, FAMILIES, CROPS } from "./plants.js";
import { PLANT_INFO } from "./plant-info.js";

const $ = (id) => document.getElementById(id);
const isWeed = (s) => SPECIES[s].kind === "weed";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const credit = (p) => esc(p.credit.replace(/, uploaded by .*/, "").replace(/^\(c\) /, "").replace(", some rights reserved", ""));

// Gifts come from the ITP garden's helpers, so they only get a page once someone has met one.
export function pages(profile) {
  return Object.keys(SPECIES).filter((s) => PLANT_INFO[s] && (!SPECIES[s].gift || profile.book[s]));
}
export const found = (profile) => pages(profile).filter((s) => profile.book[s]?.met).length;

// Both return true the first time, so the game can say so.
export function meet(profile, species) {
  if (!PLANT_INFO[species] || profile.book[species]?.met) return false;
  profile.book[species] = { met: true, done: false, count: 0 };
  return true;
}
export function complete(profile, species, count = 1) {
  if (!PLANT_INFO[species]) return false;
  meet(profile, species);
  const e = profile.book[species];
  const first = !e.done;
  e.done = true;
  e.count += count;
  return first;
}

let chosen = null;
export const choose = (species) => { chosen = species; };

export function render(profile, facts, fruitNames) {
  const list = pages(profile);
  if (!list.includes(chosen)) chosen = list.find((s) => profile.book[s]?.met) || list[0];
  $("book-count").textContent = `${found(profile)} of ${list.length} plants found`;
  $("book-tiles").innerHTML = list.map((s) => {
    const e = profile.book[s];
    // The seeds in your bag have names already; wild plants and weeds are a surprise.
    const name = e?.met || CROPS.includes(s) ? SPECIES[s].name : "?";
    return `<button type="button" class="book-tile" data-species="${s}" data-found="${!!e?.met}" data-done="${!!e?.done}">
      ${e?.met ? `<img src="${PLANT_INFO[s].photos[0].src}" alt="">` : `<span class="book-blank" aria-hidden="true">?</span>`}
      <span class="book-tile-name">${name === "?" ? "Not found yet" : name}</span>
    </button>`;
  }).join("");
  renderPage(profile, facts, fruitNames);
}

export function renderPage(profile, facts, fruitNames) {
  for (const b of $("book-tiles").children) {
    b.dataset.chosen = String(b.dataset.species === chosen);
    b.setAttribute("aria-pressed", String(b.dataset.species === chosen));
  }
  const sp = SPECIES[chosen];
  const info = PLANT_INFO[chosen];
  const e = profile.book[chosen];
  const page = $("book-page");
  page.scrollTop = 0;
  if (!e?.met) {
    const how = CROPS.includes(chosen)
      ? `Sow ${/^[aeiou]/i.test(sp.name) ? "an" : "a"} ${sp.name.toLowerCase()} seed, then select the plant to find this page.`
      : isWeed(chosen) ? "A weed. It comes up on its own. When you see one, select it to find this page."
      : "A wild plant. Birds drop its seeds as they fly over. When one comes up, select it to find this page.";
    page.innerHTML = `<div class="book-empty"><span class="book-blank" aria-hidden="true">?</span><h3>${CROPS.includes(chosen) ? sp.name : "Not found yet"}</h3><p>${how}</p></div>`;
    return;
  }
  const family = FAMILIES[chosen];
  const fact = facts[family];
  const names = fruitNames[chosen];
  const tally = !e.count ? "" : isWeed(chosen) ? `You've cut ${e.count}.` : `You've picked ${e.count} ${e.count === 1 ? names?.[0] : names?.[1]}.`;
  const photos = e.done ? info.photos : info.photos.slice(0, 1);
  page.innerHTML = `
    <img class="book-photo" src="${info.photos[0].src}" alt="A real ${sp.name.toLowerCase()} plant">
    <h3>${sp.name}</h3>
    <p class="book-latin"><i>${esc(sp.latin || info.latin)}</i> · ${family}</p>
    <p>${esc(sp.about)}</p>
    ${e.done ? `
      <h4>Known for</h4><p>${esc(info.knownFor)}</p>
      <h4>Uses</h4><p>${esc(info.uses)}</p>
      ${fact ? `<h4>Its family</h4><p>${esc(fact)}</p>` : ""}
      <div class="book-more">${info.photos.slice(1).map((p) => `<img src="${p.src}" alt="Another ${sp.name.toLowerCase()} plant">`).join("")}</div>
      ${tally ? `<p class="book-tally">${tally}</p>` : ""}`
    : `<p class="book-todo">${isWeed(chosen) ? "Cut one down" : "Pick its fruit"} to fill in the rest of this page.</p>`}
    <p class="fine">Read more: <a href="${info.links.wikipedia}" target="_blank" rel="noopener">Wikipedia</a> · <a href="${info.links.inaturalist}" target="_blank" rel="noopener">iNaturalist</a><br>
    Photos: ${photos.map(credit).join("; ")}</p>`;
}

// Arrow keys turn to the next or previous plant.
export function step(profile, by) {
  const list = pages(profile);
  chosen = list[(list.indexOf(chosen) + by + list.length) % list.length];
}
