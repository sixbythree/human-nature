// The gardeners gallery: every visitor's portrait and garden title, newest first.
// It listens to Firestore, so new gardeners appear by themselves as people finish.

import { watchVisits } from "./show.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const seen = new Set();
let first = true;

function when(v) {
  const d = v.createdAt?.toDate ? v.createdAt.toDate() : v.day ? new Date(`${v.day}T12:00`) : null;
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function card(v) {
  const img = v.thumbPainted || v.thumb || v.portraitPainted || v.portrait;
  const fresh = !first && !seen.has(v.id);
  seen.add(v.id);
  const who = [v.name, when(v)].filter(Boolean).join(" · ");
  return `<a class="gardener${fresh ? " new" : ""}" href="take.html?v=${encodeURIComponent(v.id)}">
    ${img ? `<img src="${esc(img)}" alt="${esc(v.name || "A gardener")} as a plant person" loading="lazy">` : `<span class="noimg" aria-hidden="true">🌱</span>`}
    <div>
      <strong>${esc(v.title || "Gardener")}</strong>
      ${v.titleWhy ? `<p>${esc(v.titleWhy)}</p>` : ""}
      ${who ? `<p class="who">${esc(who)}</p>` : ""}
    </div>
  </a>`;
}

function render(list) {
  if (!list) { $("state").textContent = "The gardeners couldn't load right now. Try again in a minute."; return; }
  $("state").hidden = list.length > 0;
  $("state").textContent = "No gardeners yet. The first one is on their way.";
  $("count").textContent = list.length ? `${list.length} so far.` : "";
  $("grid").innerHTML = list.map(card).join("");
  first = false;
}

async function main() {
  // Firebase loads with `defer`; wait for it.
  if (document.readyState === "loading") await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
  try { await watchVisits(render); }
  catch (e) { console.error(e); $("state").textContent = "The gallery isn't connected yet."; }
}
main();
