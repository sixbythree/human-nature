// The gardeners gallery: every visitor's portrait and garden title, newest first.
// It reads Firestore's REST API directly, asking only for what a card shows (the small
// thumbnail, never the full portrait), with no sign-in to wait for. The newest gardener (or
// your own card, from ?v=) shows at once; the rest follow in pages behind a loading line.
// It checks for new gardeners every few seconds, so they appear by themselves.

import { adminSignIn, adminSignOut, isAdmin, deleteVisit, loadSignups } from "./show.js";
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
let loadingMore = true;

// ---------- reading visits (public, read-only) ----------

const CARD_FIELDS = ["thumb", "thumbPainted", "title", "titleWhy", "name", "fruit", "createdAt", "day"];
const PAGE = 24;      // gardeners per page after the first
const POLL = 15000;   // ms between checks for new gardeners
function restBase() {
  const id = window.showConfig?.firebase?.projectId;
  return id ? `https://firestore.googleapis.com/v1/projects/${id}/databases/(default)/documents` : null;
}
const mask = () => CARD_FIELDS.map((f) => `mask.fieldPaths=${f}`).join("&");
// Firestore's typed JSON values into plain ones.
function plain(v) {
  if (!v) return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) { const d = new Date(v.timestampValue); return { toDate: () => d, toMillis: () => d.getTime() }; }
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(plain);
  return undefined;
}
const fromDoc = (doc) => ({ id: doc.name.split("/").pop(), ...Object.fromEntries(Object.entries(doc.fields || {}).map(([k, x]) => [k, plain(x)])) });
async function fetchPage(size, token) {
  const url = `${restBase()}/visits?pageSize=${size}&orderBy=createdAt%20desc&${mask()}${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`;
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`visits ${r.status}`);
  const j = await r.json();
  return { list: (j.documents || []).map(fromDoc), next: j.nextPageToken || null };
}
async function fetchOne(id) {
  const r = await fetch(`${restBase()}/visits/${encodeURIComponent(id)}?${mask()}`, { cache: "no-store" });
  return r.ok ? fromDoc(await r.json()) : null;
}
// Keep one copy of each visit, newest first.
const byId = new Map();
function merge(list) {
  for (const v of list) byId.set(v.id, v);
  return [...byId.values()].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}
async function load() {
  if (!restBase()) throw new Error("not set up");
  // First: your own card (if the link has it) and the newest gardener, together.
  const [own, top] = await Promise.all([mine ? fetchOne(mine).catch(() => null) : null, fetchPage(1)]);
  render(merge([...(own ? [own] : []), ...top.list]));
  // Then everyone else, a page at a time.
  let token = top.next;
  while (token) {
    const page = await fetchPage(PAGE, token);
    render(merge(page.list));
    token = page.next;
  }
  loadingMore = false;
  render();
  // New gardeners, as people finish.
  setInterval(async () => {
    try { const fresh = await fetchPage(6); render(merge(fresh.list)); } catch (e) { console.warn(e); }
  }, POLL);
}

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
  list = last;
  $("loading").hidden = true;
  $("more").hidden = !loadingMore || !list.length;
  $("state").hidden = list.length > 0;
  $("state").textContent = "No gardeners yet. The first one is on their way.";
  $("count").textContent = list.length && !loadingMore ? `${list.length} so far.` : "";
  // Their own card first.
  const sorted = mine ? [...list.filter((v) => v.id === mine), ...list.filter((v) => v.id !== mine)] : list;
  $("grid").innerHTML = sorted.map(card).join("");
  // Cards that arrive while the first pages load aren't "new"; only later ones glow.
  if (!loadingMore) first = false;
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
    try { await deleteVisit(b.dataset.id); byId.delete(b.dataset.id); render([...byId.values()].sort((a, c) => (c.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))); }
    catch (err) { console.error(err); b.disabled = false; alert("Couldn't delete it. Are you still signed in?"); }
  });
  isAdmin().then(setAdmin).catch(() => {});
}

// Signing in or out only changes the Delete buttons.
function restart() { render(); }

async function main() {
  // Firebase loads with `defer`; wait for it.
  if (document.readyState === "loading") await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
  adminSetup();
  try { await load(); }
  catch (e) {
    console.error(e);
    $("loading").hidden = true;
    $("more").hidden = true;
    $("state").hidden = false;
    $("state").textContent = byId.size ? "Some gardeners couldn't load. Refresh to try again." : "The gardeners couldn't load right now. Try again in a minute.";
  }
}
main();
