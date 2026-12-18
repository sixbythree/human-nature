// Garden helpers: the characters from Sammy's Visual Language card (Fall 2024). Each is drawn
// the way the card draws them: a coloured face peeking out from a hair silhouette, a little
// nose mark, and round hands in the face's colour, here with clothes of their own.
//
// They don't live in the garden: one or two come by now and then to check on it, walking
// along the outside of the back fence and in through the gate, and leave the same way. Now
// and then a group comes in for a picnic and sits on a blanket for a while. Inside, they look
// at plants, shoo bugs that visitors have left alone (with the slipper), and pick fruit that
// has sat ripe for a while, so visitors always get the first go, pull up grown weeds, and
// water thirsty plants from their own watering cans when it hasn't rained (picnickers get up
// from the blanket to do it too).
// In the rain, umbrellas open.

const rnd = (a, b) => a + Math.random() * (b - a);
const BUG_WAIT = 5;   // seconds a bug is left to the visitor before a helper goes after it
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// From the card: face, hair, hair style, and extras. Clothes are picked per visit.
export const FACES = ["#7a3fd8", "#f6e83a", "#e0559a", "#f2c21a", "#1aa0e8", "#e8402e", "#ff6a2a", "#5ab0e8", "#1f8a2e", "#f6a8d4", "#ff7a1a", "#6670c4", "#9b4ce0"];

export const ROSTER = [
  { name: "Kalinda", face: "#7a3fd8", hair: "#5a3a1a", style: "long", streak: "#f2b134", streak2: "#9ab86a" },
  { name: "Michelle", face: "#fbefd6", hair: "#0d0d0d", style: "long" },
  { name: "Amelia", face: "#f6f04a", hair: "#151515", style: "bob" },
  { name: "Amanda", face: "#d95fae", hair: "#3a2418", style: "bob" },
  { name: "Jinnie", face: "#e8c440", hair: "#0d0d0d", style: "bob" },
  { name: "Ping", face: "#5aa8f0", hair: "#0d0d0d", style: "long" },
  { name: "Sammy", face: "#e8402e", hair: "#151515", style: "bigcap", cap: "#f9d3de", beard: true, earring: true },
  { name: "Ray", face: "#5aa0f0", hair: "#0d0d0d", style: "long", cap: "#0d0d0d" },
  { name: "DJ", face: "#c4a060", hair: "#151515", style: "long", glasses: true },
  { name: "Fatma", face: "#e8602a", hair: "#2a1a0e", style: "curly", glasses: "white" },
  { name: "Chris", face: "#5aaee8", hair: "#151a18", style: "short", spiky: true },
  { name: "Queenie", face: "#3a7a1e", hair: "#0d0d0d", style: "long" },
  { name: "Haoren", face: "#5c5c5c", hair: "#0d0d0d", style: "round", spiky: true },
  { name: "Sophia", face: "#ecc0e8", hair: "#6b4423", style: "curly" },
  { name: "Jenn", face: "#d84a2a", hair: "#f0a030", style: "long" },
  { name: "Luna", face: "#e87a4a", hair: "#0d0d0d", style: "long" },
  { name: "Tianyi", face: "#6a70c0", hair: "#151515", style: "round" },
  { name: "Nikki", face: "#9b30e8", hair: "#f0b040", style: "long", roots: "#6b4020" },
];
// The cast's real heads, from Sammy's Illustrator art (app/characters/*.svg, three-quarter view
// facing right; a few also have a back view for walking away). Until a picture loads, or if
// one fails, the head is drawn by hand below in the same style.
const HEAD_META = { sammy: [101.5, 102, 39.9, 56.1], fatma: [122.2, 141.1, 67.2, 58], michelle: [83.9, 138.9, 41.2, 46.5], chris: [79.2, 98.2, 39.7, 52.3], kalinda: [88.3, 145.6, 44.7, 46.2], queenie: [83.1, 129.2, 43.1, 46], amanda: [96.1, 99.5, 51.1, 46.7], haoren: [77.5, 95.8, 39.3, 49.9], jinnie: [83.8, 106, 41.1, 46.2], sophia: [127.3, 134.9, 69.2, 58], amelia: [85.3, 110.1, 43.5, 45.9], luna: [82.8, 139.4, 43.7, 45.9], ping: [84.5, 137.2, 40.7, 46.3], nikki: [86.6, 139.6, 43.2, 46.2], jenn: [84, 128, 41.1, 46.4], dj: [88.3, 92.4, 44.5, 46.4], ray: [100.9, 145, 39.4, 51.6], tianyi: [79.9, 93.2, 39, 47.3] };
const BACK_META = { jenn: [81.1, 150.6, 40.5, 47], dj: [90.5, 97.5, 45.3, 47], ray: [81.4, 159.4, 40.7, 47], tianyi: [82.7, 98.8, 41.3, 47] };
const loadPic = (src) => { const img = new Image(); img.decoding = "async"; img.src = src; return img; };
const HEADS = {};
const BACKS = {};
for (const k of Object.keys(HEAD_META)) HEADS[k] = loadPic(`characters/${k}.svg`);
for (const k of Object.keys(BACK_META)) BACKS[k] = loadPic(`characters/${k}-back.svg`);
const FACE_W = 72;   // the face shape's width in the art, drawn 1.5 head radii wide
// How each head sits on its body, set by hand in head-fit.html and saved to
// characters/head-fit.json: { sammy: { x, y, size, flip }, ... }. x and y move the head in head
// radii, size scales it, flip mirrors the art across its own middle (in the portrait).
// Missing: the art as drawn.
let HEAD_FIT = {};
fetch("characters/head-fit.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).then((f) => { HEAD_FIT = f || {}; }).catch(() => {});
export function setHeadFit(fit) { HEAD_FIT = fit || {}; }
// Every head was fitted (head-fit.html) as a standing portrait looking left: the art that faces
// right was flipped, the art that already faces left wasn't. So in the garden the fitted figure
// is that portrait walking left, and its mirror image walking right, for every drawn head.
// (Mirroring only the flipped ones left the six left-facing heads walking backwards.)
const hasArt = (look) => !!(look.name && HEAD_META[look.name.toLowerCase()]);

const SHIRTS = ["#f2c84b", "#5b8fd9", "#e05a4f", "#6bb36b", "#a46ad6", "#f08a3c", "#3ab0a8", "#f4f1ea", "#e47fae", "#8fc1e3"];
const PANTS = ["#34507f", "#b89a6a", "#3a3a3a", "#5b6b3a", "#7a4f3a", "#4a6fa5"];
const CANS = ["#5f9e6e", "#d9a441", "#4f86c6", "#c8553d", "#9aa3a8"];
const UMBRELLAS = ["#e8402e", "#f2c21a", "#1aa0e8", "#6bb36b", "#e47fae", "#7a3fd8", "#ff8c00"];

export function createHelpers(api) {
  // api: { ctx, project(x, z), plantScreen(p), plants(), isRipe(p), camX(), gateX, env,
  //        pests(), shoo(plant), pickFruit(p), isWeed(p), pullWeed(p), water(p, amount), watered(p) }
  const helpers = [];
  const ripeSince = new Map();
  const claimed = new Set();
  const order = ROSTER.map((_, i) => i).sort(() => Math.random() - 0.5);
  let next = 0;
  let visitIn = 3;
  let picnicIn = rnd(90, 150);
  let picnic = null;            // { x, z, until, unfold }
  // Slip and slide: after it has poured for a while, a yellow slide comes out and everyone
  // in the garden takes turns running and sliding down it.
  let wet = 0;
  let sliding = false;
  const slide = { show: 0, z: 0.5, x0: () => G() - 0.5, x1: () => G() + 0.45 };
  const gate = { open: 0 };
  // 370 Jay's front doors (api.doorX, past the left fence): helpers come out of them and go
  // back in. They swing open while someone is close.
  const door = { open: 0 };
  const D = () => api.doorX ?? G() - 2;
  const G = () => api.gateX;
  const inUse = () => new Set(helpers.map((h) => h.look));

  function newHelper(extra = {}) {
    const used = inUse();
    let look = null;
    for (let i = 0; i < order.length && !look; i++) { const l = ROSTER[order[next++ % order.length]]; if (!used.has(l)) look = l; }
    if (!look) return null;
    const side = Math.random() < 0.5 ? -1 : 1;
    const h = {
      look,
      shirt: pick(SHIRTS.filter((c) => c !== look.face)),
      pants: pick(PANTS),
      umbrellaColor: pick(UMBRELLAS),
      canColor: pick(CANS),
      umbrella: 0,
      // Start at 370 Jay's doors (ITP's building) and walk along the back fence to the gate.
      x: D(), z: 0, dir: 1, fromDoor: true,
      state: "approach",       // approach → enter → inside → leave → exit
      stay: rnd(35, 60),
      walk: Math.random() * 6, task: null, wait: 0, act: 0, wave: 0, sit: 0,
      lean: 0, leanV: 0, push: 0, fall: 0, down: 0, fallDir: 1,
      ...extra,
    };
    helpers.push(h);
    return h;
  }

  const regulars = () => helpers.filter((h) => !h.picnic && !h.you);
  // A thirsty crop near the gate that nobody's seeing to (only when it isn't raining).
  const thirsty = (plants) => (api.env.rain || 0) < 0.1 && plants.find((p) => api.isCrop(p) && p.water < 0.3 && Math.abs(p.x - G()) < 1.2 && !claimed.has(p));

  function update(dt) {
    const now = performance.now() / 1000;
    const rain = api.env.rain || 0;
    const plants = api.plants().filter((p) => !p.cut && !p.dead);
    wet = Math.max(0, Math.min(20, wet + (rain > 0.5 ? dt : -dt * 0.4)));
    sliding = sliding ? wet > 3 : wet > 8;
    slide.show += ((sliding ? 1 : 0) - slide.show) * Math.min(1, dt * 1.5);
    for (const p of plants) {
      if (api.isRipe(p)) { if (!ripeSince.has(p)) ripeSince.set(p, now); }
      else ripeSince.delete(p);
    }

    // Visits: one or two at a time, now and then. A bug with nobody around to chase it calls
    // a helper in sooner.
    if (api.pests().length && !regulars().some((h) => h.state === "inside")) visitIn = Math.min(visitIn, 1.5);
    visitIn -= dt;
    if (visitIn <= 0) {
      visitIn = rnd(8, 18);
      // At most three in the garden at a time (the visitor's own character counts), four for
      // the slide; a picnic group comes on top of that.
      const yous = helpers.filter((o) => o.you).length;
      if (regulars().length + yous < (sliding ? 4 : 3)) newHelper();
    }
    // A picnic now and then (not in the rain): a group comes in together and sits a while.
    picnicIn -= dt;
    if (picnicIn <= 0 && !picnic && rain < 0.2) {
      picnicIn = rnd(150, 240);
      picnic = { x: G() + rnd(-0.35, 0.35), z: rnd(0.25, 0.4), until: now + rnd(45, 70), unfold: 0 };
      const n = 4;
      const group = [];
      for (let i = 0; i < n; i++) {
        const h = newHelper({ picnic: true, seat: i, stay: 999 });
        if (h) { h.x += (h.x > G() ? 1 : -1) * i * 0.08; group.push(h.look.name || "a friend"); }
      }
      if (group.length) api.picnic?.(group);
    }
    if (picnic) {
      const seated = helpers.some((h) => h.picnic && h.sit > 0.5);
      picnic.unfold = Math.min(1, picnic.unfold + (seated ? dt * 1.5 : 0));
      // Rain or time ends it: everyone heads home.
      if (now > picnic.until || rain > 0.4) {
        for (const h of helpers) if (h.picnic && h.state === "inside") { h.state = "leave"; h.task = null; }
        if (!helpers.some((h) => h.picnic && h.state === "inside")) picnic.unfold = Math.max(0, picnic.unfold - dt * 2);
        if (!helpers.some((h) => h.picnic)) picnic = null;
      }
    }

    let nearGate = false;
    for (const h of helpers) {
      if (h.frozen) continue;
      // A gust from a fan: they wobble on a spring, get pushed along, or sit down hard.
      h.leanV += (-h.lean * 45 - h.leanV * 5) * dt;
      h.lean = Math.max(-1.2, Math.min(1.2, h.lean + h.leanV * dt));
      if (h.push) {
        h.x += h.push * dt;
        h.push *= Math.pow(0.02, dt);
        if (Math.abs(h.push) < 0.005) h.push = 0;
        if (h.state === "inside") { h.x = Math.max(0.05, Math.min(api.worldW - 0.05, h.x)); h.z = Math.max(0.08, h.z); }
      }
      h.fall = Math.max(0, h.fall - dt);
      h.down += ((h.fall > 0.4 ? 1 : 0) - h.down) * Math.min(1, dt * (h.fall > 0.4 ? 14 : 3));
      if (h.fall > 0 || h.down > 0.05) {
        h.umbrella += ((rain > 0.3 ? 1 : 0) - h.umbrella) * Math.min(1, dt * 4);
        continue;
      }
      const onSlide = h.task && h.task.kind === "slide" && h.task.phase !== "toStart";
      h.umbrella += ((rain > 0.3 && h.state !== "approach" && !onSlide ? 1 : 0) - h.umbrella) * Math.min(1, dt * 4);
      if (h.wave > 0) h.wave -= dt;
      if (h.splash > 0) h.splash -= dt;
      const stepTo = (tx, tz, speed) => {
        const dx = tx - h.x;
        const dz = tz - h.z;
        const d = Math.hypot(dx, dz * 1.5);
        if (d < 0.012) { h.x = tx; h.z = tz; h.away = false; return true; }
        h.x += (dx / d) * speed * dt;
        h.z += (dz / d) * speed * dt * 0.7;
        // Face the way they're walking: the head art flips to look left or right.
        if (Math.abs(dx) > 0.0005) h.dir = dx > 0 ? 1 : -1;
        // Walking mostly away from us (toward the back fence): show the back of the head.
        h.away = dz < 0 && Math.abs(dz) * 1.5 > Math.abs(dx);
        h.walk += dt * 9;
        return false;
      };
      // A trip mostly toward or away from us goes as two diagonal legs (out to one side, then
      // back in), so they always walk the way they're facing instead of gliding up or down the
      // screen sideways. straight: no detour (through the gate).
      const walkTo = (tx, tz, speed, straight = false) => {
        if (!straight) {
          if (h.via && (Math.abs(h.via.tx - tx) > 0.02 || Math.abs(h.via.tz - tz) > 0.02)) h.via = null;
          if (!h.via) {
            const ddx = tx - h.x, ddz = tz - h.z;
            if (Math.abs(ddz) > 0.06 && Math.abs(ddz) * 1.2 > Math.abs(ddx)) {
              // The turning point lies beyond both the start and the target, so both legs
              // travel sideways at least as far as they travel in depth.
              const need = (Math.abs(ddz) / 2) * 1.3;
              const right = Math.max(h.x, tx) + need, left = Math.min(h.x, tx) - need;
              const fits = (x) => x > 0.06 && x < api.worldW - 0.06;
              const cost = (x) => Math.abs(x - h.x) + Math.abs(tx - x);
              let vx = cost(right) <= cost(left) ? right : left;
              if (!fits(vx)) vx = vx === right ? left : right;
              if (!fits(vx)) vx = Math.max(0.06, Math.min(api.worldW - 0.06, vx));
              h.via = { x: vx, z: h.z + ddz / 2, tx, tz };
            } else h.via = { done: true, tx, tz };
          }
          if (!h.via.done) { if (stepTo(h.via.x, h.via.z, speed)) h.via.done = true; return false; }
        }
        if (stepTo(tx, tz, speed)) { h.via = null; return true; }
        return false;
      };
      if (Math.abs(h.x - G()) < 0.12 && h.z < 0.12 && (h.state === "enter" || h.state === "leave" || h.state === "exit" || h.state === "approach")) nearGate = true;

      if (h.state === "approach") {
        // Along the outside of the fence to the gate, then wait for it to swing open.
        if (walkTo(G(), 0, 0.28) && gate.open > 0.8) h.state = "enter";
        continue;
      }
      if (h.state === "enter") {
        if (walkTo(G(), 0.1, 0.12, true)) {
          h.state = "inside"; h.wait = rnd(0.3, 1.5); h.task = null;
          if (h.look.name && !h.picnic && !h.you) api.arrived?.(h.look.name);
        }
        continue;
      }
      if (h.state === "leave") {
        h.sit = Math.max(0, h.sit - dt * 2);
        if (h.sit > 0) continue;
        if (h.task && h.task.plant) claimed.delete(h.task.plant);
        h.task = null;
        if (walkTo(G(), 0.1, 0.14) && gate.open > 0.8) h.state = "exit";
        continue;
      }
      if (h.state === "exit") {
        if (h.z > 0.001) { walkTo(G(), 0, 0.12, true); continue; }
        // Back along the fence to 370 Jay, and in through its doors.
        if (walkTo(D(), 0, 0.28)) h.gone = true;
        continue;
      }

      // ---------- inside ----------
      h.stay -= dt;
      // Slip and slide: walk to the top, wait for a turn, run, slide down on your bottom.
      if (sliding && !h.picnic && h.act <= 0 && (!h.task || h.task.kind === "wander") && h.stay > -25) {
        h.task = { kind: "slide", phase: "toStart" };
      }
      if (h.task && h.task.kind === "slide") {
        const T = h.task;
        if (!sliding || h.stay < -25) { h.task = null; h.sit = 0; h.wave = 0; continue; }
        const x0 = slide.x0(), x1 = slide.x1();
        if (T.phase === "toStart") {
          if (walkTo(x0 - 0.14, slide.z, 0.16)) { T.phase = "wait"; T.wait = rnd(0.4, 2.5); h.dir = 1; }
        } else if (T.phase === "wait") {
          T.wait -= dt;
          h.dir = 1;
          const clear = !helpers.some((o) => o !== h && o.task && o.task.kind === "slide" && (o.task.phase === "run" || (o.task.phase === "slide" && o.x < x0 + 0.3)));
          if (T.wait <= 0 && clear) T.phase = "run";
        } else if (T.phase === "run") {
          if (walkTo(x0 + 0.04, slide.z, 0.55)) { T.phase = "slide"; T.v = 0.75; }
        } else {
          h.x += T.v * dt;
          T.v = Math.max(0.1, T.v - dt * 0.3);
          h.sit = Math.min(1, h.sit + dt * 8);
          h.wave = 0.3;
          h.dir = 1;
          if (h.x >= x1) { T.phase = "toStart"; h.sit = 0; h.wave = 0; h.splash = 0.6; }
        }
        continue;
      }
      if (h.picnic && !h.task) {
        // Now and then one of them gets up to water a thirsty plant, then comes back.
        const busy = helpers.some((o) => o.picnic && o.task);
        const dry = !busy && h.sit > 0.9 && Math.random() < dt * 0.15 && thirsty(plants);
        if (dry) { h.task = { kind: "water", plant: dry }; claimed.add(dry); h.sit = 0; continue; }
        // Walk to a spot on the blanket and sit.
        const a = (h.seat / 4) * Math.PI * 2 + 0.5;
        const sx = picnic ? picnic.x + Math.cos(a) * 0.09 : h.x;
        const sz = picnic ? picnic.z + Math.sin(a) * 0.035 : h.z;
        if (h.sit > 0 || walkTo(sx, sz, 0.12)) {
          h.sit = Math.min(1, h.sit + dt * 2);
          h.dir = picnic && picnic.x > h.x ? 1 : -1;
          if (Math.random() < dt * 0.08) h.wave = 1.2;
        }
        continue;
      }
      if (h.stay <= 0 && h.act <= 0 && (!h.task || h.task.kind === "wander")) { h.state = "leave"; continue; }

      if (h.act > 0) {
        h.act -= dt;
        if (h.task && h.task.kind === "water") api.water(h.task.plant, dt * 0.3);
        if (h.act <= 0 && h.task) {
          if (h.task.kind === "water") api.watered(h.task.plant, h.look.name);
          if (h.task.kind === "plant") api.plantSeed?.(h, h.task.x, h.task.z);
          if (h.task.kind === "sign") api.postSign?.(h, h.task.job);
          if (h.task.kind === "shoo") api.shoo(h.task.plant);
          else if (h.task.kind === "pick" && api.isRipe(h.task.plant)) api.pickFruit(h.task.plant, h.look.name);
          else if (h.task.kind === "weed" && !h.task.plant.cut) api.pullWeed(h.task.plant, h.look.name);
          claimed.delete(h.task.plant);
          h.task = null;
          h.wait = rnd(1, 3);
          h.wave = 1.2;
        }
        continue;
      }
      if (!h.picnic && (!h.task || h.task.kind === "wander")) {
        const dry = Math.random() < dt * 0.5 && thirsty(plants);
        const bug = api.pests().find((b) => b.t > BUG_WAIT && !claimed.has(b.plant));
        const fruit = plants.find((p) => ripeSince.has(p) && now - ripeSince.get(p) > 25 && !claimed.has(p));
        // Grown weeds near the gate, one at a time, so visitors still have weeds to cut.
        const weeding = helpers.some((o) => o.task && o.task.kind === "weed");
        const weed = !weeding && api.plants().find((p) => !p.cut && (p.dead || (api.isWeed(p) && p.growth > 0.7)) && Math.abs(p.x - G()) < 1.2 && !claimed.has(p));
        if (bug) { h.task = { kind: "shoo", plant: bug.plant }; claimed.add(bug.plant); }
        else if (fruit) { h.task = { kind: "pick", plant: fruit }; claimed.add(fruit); }
        else if (dry) { h.task = { kind: "water", plant: dry }; claimed.add(dry); }
        else if (weed && Math.random() < dt * (weed.dead ? 0.8 : 0.3)) { h.task = { kind: "weed", plant: weed }; claimed.add(weed); }
        // A bed without a sign: one helper goes and puts it up.
        else if (api.signJob && !helpers.some((o) => o.task && o.task.kind === "sign") && Math.random() < dt * 0.6 && (h.job = api.signJob(h))) {
          h.task = { kind: "sign", x: h.job.x, z: Math.min(0.95, h.job.z + 0.02), job: h.job };
        }
        // Sowing (the show leaves it to the helpers): one at a time, at a free spot.
        else if (api.plantSpot && !helpers.some((o) => o.task && o.task.kind === "plant") && Math.random() < dt * 0.35) {
          const spot = api.plantSpot(h);
          if (spot) h.task = { kind: "plant", x: spot.x, z: spot.z };
        }
      }
      if (!h.task) {
        h.wait -= dt;
        if (h.wait <= 0) {
          const near = plants.filter((p) => Math.abs(p.x - G()) < 1.1);
          const p = near.length && Math.random() < 0.7 ? pick(near) : null;
          h.task = p ? { kind: "wander", x: p.x + rnd(-0.06, 0.06), z: Math.min(0.7, Math.max(0.12, p.z - 0.04)) } : { kind: "wander", x: G() + rnd(-0.9, 0.9), z: rnd(0.12, 0.65) };
        }
        continue;
      }
      const tp = h.task.plant;
      if (tp && (tp.cut || (tp.dead && h.task.kind !== "weed"))) { claimed.delete(tp); h.task = null; continue; }
      const tx = tp ? tp.x - 0.05 * Math.sign(tp.x - h.x || 1) : h.task.x;
      const tz = tp ? Math.max(0.1, tp.z - 0.02) : h.task.z;
      if (walkTo(tx, tz, h.task.kind === "wander" ? 0.11 : 0.18)) {
        if (h.task.kind === "wander") { h.task = null; h.wait = rnd(1.5, 4); }
        else { h.act = h.task.kind === "weed" ? 1.2 : h.task.kind === "water" ? 2.4 : h.task.kind === "plant" ? 1.0 : h.task.kind === "sign" ? 1.4 : 0.7; h.dir = (tp ? tp.x : h.task.x) >= h.x ? 1 : -1; }
      }
    }
    for (let i = helpers.length - 1; i >= 0; i--) if (helpers[i].gone) helpers.splice(i, 1);
    gate.open += ((nearGate ? 1 : 0) - gate.open) * Math.min(1, dt * 3);
    const nearDoor = helpers.some((h) => !h.gone && h.z < 0.05 && Math.abs(h.x - D()) < 0.14 && (h.state === "approach" || h.state === "exit"));
    door.open += ((nearDoor ? 1 : 0) - door.open) * Math.min(1, dt * 4);
  }

  // ---------- drawing, in the card's style ----------

  let ctx = api.ctx;

  function hairBack(look, r, d) {
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    switch (look.style) {
      case "long":
        ctx.moveTo(-r * 0.95, -r * 0.2);
        ctx.quadraticCurveTo(-r * 1.0, -r * 1.15, 0, -r * 1.1);
        ctx.quadraticCurveTo(r * 1.0, -r * 1.15, r * 0.95, -r * 0.2);
        ctx.lineTo(r * 0.85, r * 1.7);
        ctx.quadraticCurveTo(0, r * 1.95, -r * 0.85, r * 1.7);
        ctx.closePath();
        break;
      case "bob":
        ctx.moveTo(-r * 0.95, -r * 0.1);
        ctx.quadraticCurveTo(-r * 1.0, -r * 1.15, 0, -r * 1.1);
        ctx.quadraticCurveTo(r * 1.0, -r * 1.15, r * 0.95, -r * 0.1);
        ctx.lineTo(r * 0.9, r * 0.95);
        ctx.quadraticCurveTo(0, r * 1.15, -r * 0.9, r * 0.95);
        ctx.closePath();
        break;
      case "curly":
        for (let i = 0; i < 14; i++) {
          const a = Math.PI * 0.9 + (i / 13) * Math.PI * 1.3;
          const cx = Math.cos(a) * r * 0.9;
          const cy = Math.sin(a) * r * 0.95 + (i > 10 ? r * 0.3 : 0);
          ctx.moveTo(cx + r * 0.38, cy);
          ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
        }
        ctx.moveTo(r * 0.9, r * 0.6);
        ctx.arc(-d * r * 0.55, r * 0.65, r * 0.45, 0, Math.PI * 2);
        break;
      case "round":
        // A big round mop of hair, from the card's guys.
        ctx.ellipse(-d * r * 0.25, -r * 0.25, r * 0.98, r * 0.92, 0, 0, Math.PI * 2);
        break;
      case "bigcap":
        // Short hair at the back of the neck, under the cap.
        ctx.ellipse(-d * r * 0.35, r * 0.15, r * 0.55, r * 0.6, 0, 0, Math.PI * 2);
        break;
      default: // short, bun
        ctx.ellipse(-d * r * 0.08, -r * 0.2, r * 0.92, r * 0.88, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    if (look.style === "bun") {
      ctx.beginPath();
      ctx.arc(-d * r * 0.35, -r * 1.05, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    if (look.roots) {
      // Darker roots at the top of dyed hair.
      ctx.fillStyle = look.roots;
      ctx.beginPath();
      ctx.ellipse(-d * r * 0.1, -r * 0.92, r * 0.75, r * 0.26, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    if (look.streak) {
      ctx.strokeStyle = look.streak;
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      ctx.moveTo(-d * r * 0.5, -r * 0.6);
      ctx.quadraticCurveTo(-d * r * 0.75, r * 0.4, -d * r * 0.55, r * 1.4);
      ctx.stroke();
      if (look.streak2) {
        ctx.strokeStyle = look.streak2;
        ctx.lineWidth = r * 0.08;
        ctx.beginPath();
        ctx.moveTo(-d * r * 0.2, -r * 0.8);
        ctx.quadraticCurveTo(-d * r * 0.45, r * 0.5, -d * r * 0.25, r * 1.55);
        ctx.stroke();
      }
    }
  }

  function head(look, r, d, away = false) {
    const key = look.name && look.name.toLowerCase();
    const useBack = away && key && BACKS[key] && BACKS[key].complete && BACKS[key].naturalWidth;
    const img = useBack ? BACKS[key] : key && HEADS[key];
    if (img && img.complete && img.naturalWidth) {
      const [w, h, cx, cy] = useBack ? BACK_META[key] : HEAD_META[key];
      const fit = (!useBack && HEAD_FIT[key]) || {};
      const k = ((1.5 * r) / FACE_W) * (fit.size || 1);
      // The face always looks the way they're going (d). The fit was made looking left (d = -1),
      // so the head's place on the body mirrors with d: e is the side it sits on. Art that faces
      // right (the flipped ones) is drawn as is walking right; art that faces left is mirrored.
      // Back views have no fit and are drawn as before.
      const e = useBack ? d : -d;
      const face = useBack || fit.flip ? d : -d;
      ctx.save();
      ctx.translate(e * ((fit.x || 0) * r + (w / 2 - cx) * k), (fit.y || 0) * r);
      ctx.scale(face * k, k);
      ctx.drawImage(img, -w / 2, -cy, w, h);
      ctx.restore();
      return;
    }
    hairBack(look, r, d);
    const big = look.style === "bigcap";
    // The face peeks out on the side they're facing; the hair covers the back of it.
    ctx.save();
    ctx.beginPath();
    if (big) ctx.ellipse(d * r * 0.08, r * 0.05, r * 0.78, r * 0.82, 0, 0, Math.PI * 2);
    else ctx.ellipse(d * r * 0.18, r * 0.05, r * 0.6, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = look.face;
    ctx.fill();
    ctx.clip();
    if (big) {
      // The card's pink-cap guy: a black beard across the bottom of the face, a red mouth.
      if (look.beard) {
        ctx.fillStyle = "#151515";
        ctx.beginPath();
        ctx.moveTo(-r, r * 0.25);
        ctx.quadraticCurveTo(d * r * 0.2, r * 0.05, r, r * 0.3);
        ctx.lineTo(r, r);
        ctx.lineTo(-r, r);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = look.face;
        ctx.beginPath();
        ctx.ellipse(d * r * 0.5, r * 0.42, r * 0.2, r * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (look.spiky) {
      // Spiky fringe: points hanging down across the forehead, hair over the back of the head.
      ctx.fillStyle = look.hair;
      ctx.beginPath();
      ctx.moveTo(-d * r * 1.2, r * 0.35);
      ctx.lineTo(-d * r * 1.2, -r * 1.3);
      ctx.lineTo(d * r * 1.2, -r * 1.3);
      ctx.lineTo(d * r * 1.0, -r * 0.5);
      const spikes = 5;
      for (let i = 0; i <= spikes; i++) {
        const x = d * r * (0.9 - (i / spikes) * 1.05);
        ctx.lineTo(x + d * r * 0.1, -r * (i % 2 ? 0.45 : 0.4));
        ctx.lineTo(x, -r * (0.02 + (i % 3) * 0.06));
      }
      ctx.lineTo(-d * r * 0.2, r * 0.35);
      ctx.closePath();
      ctx.fill();
    } else if (look.style === "round") {
      // A helmet of hair down to the brow and over the back of the face.
      ctx.fillStyle = look.hair;
      ctx.beginPath();
      ctx.moveTo(-d * r * 1.2, r * 0.45);
      ctx.lineTo(-d * r * 1.2, -r * 1.3);
      ctx.lineTo(d * r * 1.2, -r * 1.3);
      ctx.lineTo(d * r * 1.0, -r * 0.5);
      ctx.quadraticCurveTo(d * r * 0.15, -r * 0.45, -d * r * 0.15, r * 0.45);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = look.hair;
      if (look.style !== "short" && look.style !== "bun") {
        ctx.beginPath();
        ctx.rect(d > 0 ? -r * 2 : r * 0.12, -r * 2, r * 1.88, r * 4);
        ctx.ellipse(d * r * 0.1, -r * 0.85, r * 0.75, r * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(d * r * 0.05, -r * 0.8, r * 0.8, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // The little nose mark from the card.
    if (!big) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.moveTo(d * r * 0.42, r * 0.02);
      ctx.lineTo(d * r * 0.5, r * 0.22);
      ctx.lineTo(d * r * 0.36, r * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    if (look.glasses) {
      // Black rectangular frames, the front lens sticking out past the face, as on the card.
      ctx.strokeStyle = look.glasses === "white" ? "#ffffff" : "#151515";
      ctx.lineWidth = Math.max(1, r * 0.07);
      for (const gx of [0.3, 0.82]) {
        ctx.beginPath();
        ctx.roundRect(d * r * gx - r * 0.17, -r * 0.27, r * 0.34, r * 0.24, r * 0.06);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(d * r * 0.47, -r * 0.17);
      ctx.lineTo(d * r * 0.65, -r * 0.17);
      ctx.moveTo(d * r * 0.13, -r * 0.18);
      ctx.lineTo(-d * r * 0.15, -r * 0.12);
      ctx.stroke();
    }
    if (look.earring) {
      ctx.fillStyle = "#151515";
      ctx.beginPath();
      ctx.arc(-d * r * 0.2, r * 0.78, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    if (look.cap) {
      ctx.fillStyle = look.cap;
      if (big) {
        // A big cap pulled down over the top half of the head, long brim forward.
        ctx.beginPath();
        ctx.moveTo(-r * 1.0, -r * 0.05);
        ctx.quadraticCurveTo(-r * 1.05, -r * 1.25, d * r * 0.1, -r * 1.25);
        ctx.quadraticCurveTo(r * 1.05, -r * 1.2, r * 0.98, -r * 0.1);
        ctx.quadraticCurveTo(0, r * 0.12, -r * 1.0, -r * 0.05);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(d * r * 1.05, -r * 0.12, r * 0.62, r * 0.14, d * 0.12, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.6, r * 0.95, r * 0.55, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(d * r * 0.85, -r * 0.6, r * 0.62, r * 0.13, d * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // A watering can held by its handle: carried level, tipped forward and pouring while watering.
  function canAt(h, s, hx, hy, d, pouring) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(d, 1);
    ctx.rotate(pouring ? 0.55 : 0);
    const w = s * 1.1, ht = s * 0.8;
    ctx.fillStyle = h.canColor;
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = Math.max(1, s * 0.08);
    // Body hangs below the hand.
    ctx.beginPath();
    ctx.roundRect(-w * 0.35, s * 0.15, w, ht, s * 0.15);
    ctx.fill();
    ctx.stroke();
    // Handle arc over the top, spout out the front.
    ctx.beginPath();
    ctx.arc(w * 0.15, s * 0.2, w * 0.3, Math.PI, 0);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, s * 0.16);
    ctx.strokeStyle = h.canColor;
    ctx.beginPath();
    ctx.moveTo(w * 0.6, s * 0.15 + ht * 0.7);
    ctx.lineTo(w * 1.05, s * 0.1);
    ctx.stroke();
    ctx.restore();
    if (pouring) {
      // Droplets falling from the spout.
      const t = performance.now() / 1000;
      const sx = hx + d * s * 1.15;
      const sy = hy + s * 0.4;
      ctx.fillStyle = "rgba(120,180,235,0.9)";
      for (let i = 0; i < 6; i++) {
        const k = (t * 2.2 + i / 6) % 1;
        ctx.beginPath();
        ctx.arc(sx + d * (i % 3 - 1) * s * 0.12 + d * k * s * 0.2, sy + k * s * 2.6, s * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function umbrella(h, s, hx, hy) {
    const k = h.umbrella;
    const top = -s * 5.2;
    ctx.strokeStyle = "#3a3a3a";
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx, top);
    ctx.stroke();
    const w = s * 2.1 * k;
    ctx.fillStyle = h.umbrellaColor;
    ctx.beginPath();
    ctx.moveTo(hx - w, top + s * 0.55);
    ctx.quadraticCurveTo(hx - w, top - s * 1.2 * k, hx, top - s * 1.25 * k);
    ctx.quadraticCurveTo(hx + w, top - s * 1.2 * k, hx + w, top + s * 0.55);
    // Scalloped edge.
    for (let i = 3; i >= 0; i--) {
      const x0 = hx - w + (i / 4) * 2 * w;
      ctx.quadraticCurveTo(x0 + w * 0.25, top + s * 0.25, x0, top + s * 0.55);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.stroke();
  }

  // A darker version of a colour (for the far arm and leg).
  const shadeCache = new Map();
  function shade(col, k) {
    const key = col + k;
    if (shadeCache.has(key)) return shadeCache.get(key);
    const n = parseInt(col.slice(1), 16);
    const out = "#" + [16, 8, 0].map((b) => Math.round(((n >> b) & 255) * k).toString(16).padStart(2, "0")).join("");
    shadeCache.set(key, out);
    return out;
  }

  function drawHelper(h, at) {
    const p = at || api.project(h.x, h.z);
    const s = p.unit * 0.1;            // head radius
    const d = h.dir;
    // The body's look (which leg and arm are in front) goes with the head: a flipped head was
    // fitted in head-fit.html onto the body as drawn facing right, so the whole figure is that
    // picture walking left and its mirror image walking right. Hands still reach the way they go.
    const bd = hasArt(h.look) ? -d : d;
    const moving = (!h.sit && !(h.down > 0.05) && h.act <= 0 && (h.state !== "inside" || (h.task && h.wait <= 0))) || Math.abs(h.push) > 0.05;
    const step = moving ? Math.sin(h.walk) : 0;
    const seated = Math.max(h.sit, h.down);
    const slidingNow = h.task && h.task.kind === "slide" && h.task.phase === "slide";
    const sitDrop = seated * s * 1.2;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (!at) {
      ctx.fillStyle = "rgba(30,40,20,0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 1.1, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Spray of water while sliding, and a splash at the end of the slide.
    if (slidingNow || h.splash > 0) {
      const t = performance.now() / 1000;
      ctx.fillStyle = "rgba(150,200,245,0.85)";
      const n = slidingNow ? 6 : 10;
      for (let i = 0; i < n; i++) {
        const k = (t * 3 + i / n) % 1;
        const ang = Math.PI * (0.55 + (i / n) * 0.6);
        const dist = s * (0.6 + k * (slidingNow ? 1.4 : 2.2));
        ctx.beginPath();
        ctx.arc(-d * Math.abs(Math.cos(ang)) * dist + (slidingNow ? 0 : d * s), -Math.sin(ang) * dist * 0.8, s * 0.12 * (1 - k * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Wobbling in a gust: tip over from the feet. Fallen: leaning back on their hands.
    ctx.rotate(h.lean * 0.5 + h.down * h.fallDir * 0.35);
    // Legs, seen from the side: the far leg (darker, drawn first) and the near leg. Walking,
    // they swing opposite each other; sitting, they stick out forward.
    const swing = step;   // > 0: the near leg is forward
    ctx.lineCap = "round";
    ctx.lineWidth = s * 0.42;
    for (const near of [false, true]) {
      ctx.strokeStyle = near ? h.pants : shade(h.pants, 0.72);
      const hipX = (near ? 1 : -1) * bd * s * 0.15;
      const foot = (near ? swing : -swing) * d * s * 0.5;
      ctx.beginPath();
      if (seated > 0.5) {
        ctx.moveTo(hipX, -s * 0.3);
        ctx.lineTo(d * s * 1.1 + hipX * 0.5, -s * (near ? 0.12 : 0.2));
      } else {
        ctx.moveTo(hipX, -s * 1.3);
        ctx.lineTo(hipX + foot, -s * 0.15);
      }
      ctx.stroke();
    }
    const bob = moving ? Math.abs(step) * s * 0.08 : 0;
    ctx.translate(0, -bob + sitDrop);
    // Where each hand goes.
    const acting = h.act > 0;
    const wave = h.wave > 0 ? Math.sin(h.wave * 14) * 0.4 : 0;
    let umbrellaHand = null;
    const hands = {};
    for (const k of [-1, 1]) {
      const front = k === d;
      // Walking: the near arm swings with the far leg, the far arm with the near leg (the
      // right arm goes forward with the left leg, and the left arm with the right leg).
      const armSwing = (front ? -swing : swing) * d * s * 0.55;
      let hx = moving ? k * s * 0.6 + armSwing : k * s * 1.05;
      let hy = -s * 1.55;
      if (h.down > 0.5) { hx = -d * s * 1.2 + k * s * 0.2; hy = -s * (front ? 2.9 : 0.9); }   // one hand down behind, one up
      else if (h.umbrella > 0.05 && !front) { hx = k * s * 0.7; hy = -s * 2.6; umbrellaHand = { hx, hy }; }
      else if (front && acting && h.task && h.task.kind === "weed") { hx = d * s * 1.2; hy = -s * (0.5 + Math.abs(Math.sin(h.act * 9)) * 0.6); }
      else if (front && h.task && h.task.kind === "water") { hx = d * s * (acting ? 1.25 : 1.0); hy = -s * (acting ? 2.1 : 1.7); }
      else if (front && acting) { hx = d * s * 1.3; hy = -s * (2.4 + Math.sin((0.7 - h.act) * 12) * 0.5); }
      else if (front && h.wave > 0) { hx = d * s * 1.1; hy = -s * (3.3 + wave); }
      hands[k] = { hx, hy };
    }
    const limb = (k, shirt, skin) => {
      const { hx, hy } = hands[k];
      ctx.strokeStyle = shirt;
      ctx.lineWidth = s * 0.38;
      ctx.beginPath();
      ctx.moveTo(k * s * 0.55, -s * 2.45);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(hx, hy, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
    };
    // The far arm behind the body (darker), the near arm in front.
    limb(-bd, shade(h.shirt, 0.78), shade(h.look.face, 0.8));
    // Body: the card's rounded shape, in their shirt colour.
    ctx.fillStyle = h.shirt;
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, -s * 1.1);
    ctx.quadraticCurveTo(-s * 1.0, -s * 2.9, 0, -s * 3.0);
    ctx.quadraticCurveTo(s * 1.0, -s * 2.9, s * 0.85, -s * 1.1);
    ctx.quadraticCurveTo(0, -s * 0.85, -s * 0.85, -s * 1.1);
    ctx.fill();
    limb(bd, h.shirt, h.look.face);
    const near = hands[d];
    if (h.task && h.task.kind === "water") canAt(h, s, near.hx, near.hy, d, acting);
    if (acting && h.task && h.task.kind === "pick") {
      ctx.fillStyle = "#e0503a";
      ctx.beginPath();
      ctx.arc(near.hx + d * s * 0.25, near.hy - s * 0.3, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(0, -s * 3.55);
    head(h.look, s, d, h.away);
    ctx.restore();
    if (umbrellaHand) umbrella(h, s, umbrellaHand.hx, umbrellaHand.hy);
    ctx.restore();
  }

  // A standing portrait on its own small canvas (for the gestures card's helpers page).
  function portrait(cv, look, shirt, pants, opts = {}) {
    const dpr = 2 * (opts.zoom || 1);
    cv.width = 90 * dpr;
    cv.height = 110 * dpr;
    const saved = ctx;
    ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    const fake = { look, shirt, pants, x: 0, z: 0, sit: 0, down: 0, act: 0, wave: 0, lean: 0, push: 0, umbrella: 0, walk: 0, state: "inside", task: null, wait: 1, fallDir: 1, away: !!opts.away, dir: opts.dir || (hasArt(look) ? -1 : 1) };
    drawHelper(fake, { x: 45, y: 106, unit: 190 });
    ctx = saved;
  }

  // The picnic blanket: red gingham, unfolding as the group sits down.
  function drawSlide() {
    if (slide.show <= 0.01) return;
    const a = api.project(slide.x0(), slide.z);
    const b = api.project(slide.x0() + (slide.x1() - slide.x0() + 0.06) * slide.show, slide.z);
    const hh = a.unit * 0.07;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(a.x - hh, a.y - hh, b.x - a.x + hh * 2, hh * 2, hh);
    ctx.fillStyle = "#f6d43a";
    ctx.fill();
    ctx.strokeStyle = "#26301f";
    ctx.lineWidth = Math.max(1, a.unit * 0.008);
    ctx.stroke();
    // Wet shine and a blue stripe down the middle.
    ctx.fillStyle = "rgba(90,160,230,0.55)";
    ctx.fillRect(a.x, a.y - hh * 0.25, b.x - a.x, hh * 0.5);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 6; i++) {
      const x = a.x + ((i + 0.3) / 6) * (b.x - a.x);
      ctx.fillRect(x, a.y - hh * 0.7, hh * 0.9, hh * 0.18);
    }
    ctx.restore();
  }

  function drawBlanket() {
    drawSlide();
    if (!picnic || picnic.unfold <= 0.01) return;
    const p = api.project(picnic.x, picnic.z);
    const w = p.unit * 0.55 * picnic.unfold;
    const hgt = p.unit * 0.14 * picnic.unfold;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath();
    ctx.ellipse(0, 0, w, hgt, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f4efe4";
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = "rgba(214,64,52,0.75)";
    const n = 8;
    for (let i = -n; i <= n; i += 2) ctx.fillRect((i / n) * w, -hgt, w / n, hgt * 2);
    for (let j = -4; j <= 4; j += 2) ctx.fillRect(-w, (j / 4) * hgt, w * 2, hgt / 4);
    ctx.restore();
    // A basket in the middle.
    if (picnic.unfold > 0.8) {
      ctx.fillStyle = "#b07a45";
      ctx.beginPath();
      ctx.roundRect(p.x - p.unit * 0.05, p.y - p.unit * 0.06, p.unit * 0.1, p.unit * 0.055, p.unit * 0.012);
      ctx.fill();
      ctx.strokeStyle = "#7a5330";
      ctx.lineWidth = Math.max(1, p.unit * 0.008);
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.unit * 0.06, p.unit * 0.035, Math.PI, 0);
      ctx.stroke();
    }
  }

  // A fan gust from screen point (sx, sy): helpers near it are blown away from the hand.
  // Closest ones may fall on their butts. Returns how many fell, or -1 if nobody was near.
  function blow(sx, sy, W) {
    let hit = 0, fell = 0;
    for (const h of helpers) {
      if (h.state === "approach" || h.state === "exit") continue;
      const p = api.project(h.x, h.z);
      const dx = p.x - sx;
      const reach = W * 0.22;
      if (Math.abs(dx) > reach || sy > p.y + p.unit * 0.1) continue;
      hit++;
      const dir = Math.sign(dx) || 1;
      const strength = 1 - Math.abs(dx) / reach;
      h.leanV += dir * (6 + strength * 8);
      if (h.sit > 0.5) { h.wave = 1.2; continue; }   // sitting already: they just hold on
      h.push = dir * (0.15 + strength * 0.35);
      if (h.task && h.task.plant) claimed.delete(h.task.plant);
      h.task = null; h.act = 0; h.wait = rnd(1, 2);
      if (Math.random() < 0.25 + strength * 0.45) { h.fall = rnd(2.2, 3.2); h.fallDir = dir; h.dir = -dir; fell++; }
      else h.wave = 0.8;
    }
    return hit ? fell : -1;
  }

  return {
    update,
    blow,
    portrait,
    all: () => helpers,
    // The visitor as one of the cast: walks in through the gate and helps out while they play.
    addYou: (you) => {
      for (const h of helpers) if (h.you) h.gone = true;
      return newHelper({ ...you, you: true, stay: 1e9 });
    },
    youLeave: () => {
      for (const h of helpers) {
        if (!h.you) continue;
        if (h.state === "approach") h.gone = true;
        else if (h.state === "inside") { if (h.task && h.task.plant) claimed.delete(h.task.plant); h.task = null; h.state = "leave"; }
      }
    },
    // Operator/testing shortcuts.
    visitNow: () => { visitIn = 0; },
    picnicNow: () => { picnicIn = 0; },
    // Everyone standing in a row inside the gate (to check how they look).
    lineup: () => {
      helpers.length = 0;
      ROSTER.forEach((look, i) => {
        helpers.push({ look, shirt: SHIRTS[i % SHIRTS.length], pants: PANTS[i % PANTS.length], umbrellaColor: UMBRELLAS[0], canColor: CANS[0], umbrella: 0,
          x: G() - 0.6 + (i % 9) * 0.15, z: i < 9 ? 0.55 : 0.8, dir: 1, state: "inside", stay: 999, walk: 0, task: null, wait: 999, act: 0, wave: 0, sit: 0,
          lean: 0, leanV: 0, push: 0, fall: 0, down: 0, fallDir: 1, frozen: true });
      });
    },
    gate,
    door,
    // Inside the fence: drawn among the plants by depth.
    inside: () => helpers.filter((h) => h.state !== "approach" && !(h.state === "exit" && h.z <= 0.001)),
    // Outside the fence (walking to or from the gate): drawn behind the fence.
    outside: () => helpers.filter((h) => h.state === "approach" || (h.state === "exit" && h.z <= 0.001)),
    draw: drawHelper,
    drawBlanket,
    pests: null,
  };
}
