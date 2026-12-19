// The gardeners gallery: every visitor's portrait and garden title, newest first.
// It listens to Firestore, so new gardeners appear by themselves as people finish.

import { watchVisits, adminSignIn, adminSignOut, isAdmin, deleteVisit, loadSignups } from "./show.js";
import { SPECIES } from "./plants.js";
import { FRUIT_NAMES } from "./farm.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const seen = new Set();
let first = true;
// Opened from the goodbye screen's code: ?v=<their visit id> puts their card first.
const mine = new URLSearchParams(location.search).get("v");
let admin = false;
let last = [];

function when(v) {
  const d = v.createdAt?.toDate ? v.createdAt.toDate() : v.day ? new Date(`${v.day}T12:00`) : null;
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

// What they picked, e.g. "3 tomatoes, 1 pumpkin".
function harvest(v) {
  return Object.entries(v.fruit || {}).filter(([s, n]) => n > 0 && SPECIES[s]).sort((a, b) => b[1] - a[1]).map(([s, n]) => {
    const names = FRUIT_NAMES[s];
    return `${n} ${names ? (n === 1 ? names[0] : names[1]) : SPECIES[s].name.toLowerCase()}`;
  }).join(", ");
}

function card(v) {
  const img = v.thumbPainted || v.thumb || v.portraitPainted || v.portrait;
  const fresh = !first && !seen.has(v.id);
  seen.add(v.id);
  const who = [v.name, when(v)].filter(Boolean).join(" · ");
  const me = v.id === mine;
  return `<div class="slot${me ? " me" : ""}"><a class="gardener${fresh ? " new" : ""}" href="take.html?v=${encodeURIComponent(v.id)}">
    ${me ? `<span class="you">This is you · tap to save your picture</span>` : ""}
    ${img ? `<img src="${esc(img)}" alt="${esc(v.name || "A gardener")} as a plant person" loading="lazy">` : `<span class="noimg" aria-hidden="true">🌱</span>`}
    <div>
      <strong>${esc(v.title || "Gardener")}</strong>
      ${v.titleWhy ? `<p>${esc(v.titleWhy)}</p>` : ""}
      ${harvest(v) ? `<p class="picked">Picked ${esc(harvest(v))}</p>` : ""}
      ${who ? `<p class="who">${esc(who)}</p>` : ""}
    </div>
  </a>${admin ? `<button class="del" type="button" data-id="${esc(v.id)}">Delete</button>` : ""}</div>`;
}

function render(list) {
  if (list) last = list;
  if (!list) { $("state").textContent = "The gardeners couldn't load right now. Try again in a minute."; return; }
  $("state").hidden = list.length > 0;
  $("state").textContent = "No gardeners yet. The first one is on their way.";
  $("count").textContent = list.length ? `${list.length} so far.` : "";
  // Their own card first.
  const sorted = mine ? [...list.filter((v) => v.id === mine), ...list.filter((v) => v.id !== mine)] : list;
  $("grid").innerHTML = sorted.map(card).join("");
  first = false;
}

// Admin (gardeners.html?admin): sign in, then each card gets a Delete button.
async function setAdmin(on) {
  admin = on;
  $("admin-state").textContent = on ? "Signed in as admin. Delete removes a visit for good." : "Admin: sign in to delete visits.";
  $("admin-password").hidden = on;
  $("admin-go").hidden = on;
  $("admin-out").hidden = !on;
  $("admin-signups").hidden = !on;
  render(last);
}

function adminSetup() {
  if (!new URLSearchParams(location.search).has("admin")) return;
  $("admin").hidden = false;
  $("admin").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("admin-state").textContent = "Signing in…";
    try { await adminSignIn($("admin-password").value); $("admin-password").value = ""; await setAdmin(true); restart(); }
    catch (err) { console.error(err); $("admin-state").textContent = "That password didn't work."; }
  });
  $("admin-out").addEventListener("click", async () => { await adminSignOut(); await setAdmin(false); restart(); });
  // Everyone who filled in "Stay in the garden" on their own page, newest first.
  $("admin-signups").addEventListener("click", async () => {
    const b = $("admin-signups");
    b.disabled = true;
    try {
      const rows = (await loadSignups()).map((s) => [
        s.createdAt?.toDate ? s.createdAt.toDate().toISOString() : "", s.name, s.email, s.rating || "", s.updates ? "yes" : "no", s.visit,
      ]);
      const csv = [["sent", "name", "email", "rating", "wants updates", "visit"], ...rows]
        .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      a.download = `human-nature-signups-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      $("admin-state").textContent = `Signed in as admin. ${rows.length} sign-up${rows.length === 1 ? "" : "s"} downloaded.`;
    } catch (err) {
      console.error(err);
      $("admin-state").textContent = "Couldn't load the sign-ups.";
    }
    b.disabled = false;
  });
  $("grid").addEventListener("click", async (e) => {
    const b = e.target.closest(".del");
    if (!b) return;
    const v = last.find((x) => x.id === b.dataset.id);
    if (!confirm(`Delete "${v?.title || "this gardener"}"${v?.name ? ` (${v.name})` : ""}? This can't be undone.`)) return;
    b.disabled = true;
    try { await deleteVisit(b.dataset.id); }
    catch (err) { console.error(err); b.disabled = false; alert("Couldn't delete it. Are you still signed in?"); }
  });
  isAdmin().then(setAdmin).catch(() => {});
}

// Signing in or out swaps the Firebase user, so listen again.
let stop = null;
async function restart() {
  stop?.();
  stop = await watchVisits(render);
}

async function main() {
  // Firebase loads with `defer`; wait for it.
  if (document.readyState === "loading") await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
  adminSetup();
  try { await restart(); }
  catch (e) { console.error(e); $("state").textContent = "The gallery isn't connected yet."; }
}
main();
