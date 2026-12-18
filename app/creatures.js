// Garden life: birds over the hills, butterflies, bees on the flowers, ladybugs on the leaves,
// a line of ants across the ground, and a squirrel along the fence. And pests: caterpillars
// and beetles that land on crops and eat them until someone shoos them off with a chop,
// which brings a slipper down next to them (nobody gets hurt: they scurry or fly away).
//
// Everything is drawn in the garden's flat, ink-outlined style. Sizes follow the field's
// perspective (project / plantScreen), so creatures far back are small.

const INK = "#26301f";
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function createCreatures(api) {
  // api: { ctx, size() -> {W, H}, horizon(), project(x, z), plantScreen(p), plants(), isCrop(p),
  //        camX(), worldW, env, playing(), onPest(pest), onShoo(pest) }
  const birds = [];
  const butterflies = [];
  const bees = [];
  const ladybugs = [];
  const pests = [];
  const fleeing = [];
  const slippers = [];
  let ants = null;
  let squirrel = null;
  let birdIn = 2;
  let antsIn = 4;
  let squirrelIn = 10;
  let pestIn = 25;
  let flyIn = 1.5;
  let seedIn = rnd(35, 60);

  const live = () => api.plants().filter((p) => !p.cut && !p.dead);
  const flowering = () => live().filter((p) => api.isCrop(p) && p.growth > 0.6 && !p.barren);
  const leafy = () => live().filter((p) => p.growth > 0.35);

  // ---------- update ----------

  function update(dt) {
    const { W } = api.size();
    const env = api.env;
    const rain = env.rain || 0;

    // Birds: a few at a time, sometimes a small flock, fewer in the rain.
    birdIn -= dt * (1 - rain * 0.7);
    if (birdIn <= 0 && birds.length < 5) {
      birdIn = rnd(7, 16);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y = rnd(0.12, 0.6);
      const n = Math.random() < 0.4 ? Math.floor(rnd(2, 4)) : 1;
      const speed = rnd(0.05, 0.09);
      for (let i = 0; i < n; i++) birds.push({ x: dir > 0 ? -0.05 - i * 0.04 : 1.05 + i * 0.04, y: y + (i % 2 ? 0.04 : -0.02) * i, dir, speed, size: rnd(7, 11), phase: Math.random() * 6 });
    }
    for (const b of birds) { b.x += b.dir * b.speed * dt; b.phase += dt * 9; }
    for (let i = birds.length - 1; i >= 0; i--) if (birds[i].x < -0.2 || birds[i].x > 1.2) birds.splice(i, 1);
    // Now and then a bird over the field drops a seed, sometimes of a plant nobody has planted.
    seedIn -= dt;
    if (seedIn <= 0 && api.dropSeed && (!api.playing || api.playing())) {
      const b = birds.find((o) => o.x > 0.2 && o.x < 0.8);
      if (b) {
        seedIn = rnd(45, 80);
        api.dropSeed(b.x * W - api.camX() * W * 0.03, b.y * api.horizon());
      }
    }

    // Butterflies: two drift around the field when it isn't pouring. New ones fly in from
    // the side of the view, one at a time; in the rain they fly off up and out to the side.
    const wantFlies = rain > 0.5 ? 0 : 2;
    const staying = butterflies.filter((f) => !f.leaving).length;
    flyIn -= dt;
    if (staying < wantFlies && flyIn <= 0) {
      flyIn = rnd(3, 7);
      const side = Math.random() < 0.5 ? -1 : 1;
      butterflies.push({ x: api.camX() + side * 1.0, z: rnd(0.25, 0.7), h: rnd(0.4, 0.7), vx: -side * 0.22, vz: 0, phase: Math.random() * 6, color: pick(["#f2b134", "#e86f4c", "#f4f0e8", "#8fb7e8"]), leaving: false, arriving: true, side });
    }
    if (staying > wantFlies) for (const f of butterflies) if (!f.leaving) { f.leaving = true; f.side = f.x < api.camX() ? -1 : 1; }
    for (const f of butterflies) {
      f.phase += dt * 14;
      if (f.leaving) { f.x += f.side * 0.3 * dt; f.h += dt * 0.25; continue; }
      // Arriving: fly straight in, bobbing, until well inside the view.
      if (f.arriving) {
        f.x += f.vx * dt;
        f.h += Math.sin(f.phase * 0.2) * dt * 0.15;
        if (Math.abs(f.x - api.camX()) < 0.45) { f.arriving = false; f.vx *= 0.3; }
        continue;
      }
      f.vx += rnd(-1, 1) * dt * 0.25;
      f.vz += rnd(-1, 1) * dt * 0.2;
      f.vx *= 0.97;
      f.vz *= 0.97;
      // Stay near the view.
      f.vx += (api.camX() - f.x) * dt * 0.05;
      f.x += f.vx * dt;
      f.z = Math.max(0.15, Math.min(0.9, f.z + f.vz * dt));
      f.h = Math.max(0.15, Math.min(0.75, f.h + Math.sin(f.phase * 0.13) * dt * 0.1));
    }
    for (let i = butterflies.length - 1; i >= 0; i--) {
      const f = butterflies[i];
      if (f.leaving && (Math.abs(f.x - api.camX()) > 1.2 || f.h > 2.5)) butterflies.splice(i, 1);
    }

    // Bees: around the flowering crops, one per flower up to four.
    const flowers = flowering();
    const wantBees = rain > 0.5 ? 0 : Math.min(4, flowers.length);
    while (bees.length < wantBees) bees.push({ plant: pick(flowers), ang: Math.random() * 6, speed: rnd(2, 3.5), r: rnd(0.5, 1), phase: Math.random() * 6, hop: rnd(3, 8) });
    while (bees.length > wantBees) bees.pop();
    for (const b of bees) {
      b.ang += b.speed * dt;
      b.phase += dt * 40;
      b.hop -= dt;
      if (b.hop <= 0 || !b.plant || b.plant.cut || b.plant.dead || !flowers.includes(b.plant)) { b.plant = pick(flowers); b.hop = rnd(3, 8); }
    }

    // Ladybugs: crawl up and down the leaves of grown plants.
    const leaves = leafy();
    const wantBugs = Math.min(3, leaves.length);
    while (ladybugs.length < wantBugs) ladybugs.push({ plant: pick(leaves), t: rnd(0.2, 0.8), dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? -1 : 1, rest: rnd(0, 2) });
    while (ladybugs.length > wantBugs) ladybugs.pop();
    for (const l of ladybugs) {
      if (!l.plant || l.plant.cut || l.plant.dead || !leaves.includes(l.plant)) { l.plant = pick(leaves); l.t = rnd(0.2, 0.8); }
      if (l.rest > 0) { l.rest -= dt; continue; }
      l.t += l.dir * dt * 0.06;
      if (l.t > 0.9 || l.t < 0.15) { l.dir *= -1; l.rest = rnd(0.5, 2.5); }
    }

    // Ants: now and then, a line of them marches across the field.
    if (!ants) {
      antsIn -= dt;
      if (antsIn <= 0) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const cx = api.camX();
        ants = { x: cx - dir * 0.9, z: rnd(0.35, 0.85), dir, n: Math.floor(rnd(10, 18)), wob: Math.random() * 6 };
      }
    } else {
      ants.x += ants.dir * 0.035 * dt;
      ants.wob += dt;
      if (Math.abs(ants.x - api.camX()) > 1.3) { ants = null; antsIn = rnd(14, 28); }
    }

    // A squirrel runs along the back fence, stops to look around, and runs on.
    if (!squirrel) {
      squirrelIn -= dt;
      if (squirrelIn <= 0) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        squirrel = { x: api.camX() - dir * 1.3, dir, run: 0, stop: rnd(0.7, 1.6), stopped: 0 };
      }
    } else {
      const s = squirrel;
      if (s.stopped > 0) s.stopped -= dt;
      else {
        s.x += s.dir * 0.32 * dt;
        s.run += dt;
        if (s.stop > 0 && s.run > s.stop) { s.stopped = rnd(0.8, 1.8); s.stop = -1; }
      }
      if (Math.abs(s.x - api.camX()) > 1.6) { squirrel = null; squirrelIn = rnd(18, 35); }
    }

    // Pests: only while someone is playing. One lands on a crop now and then and eats it.
    if (api.playing()) {
      pestIn -= dt;
      const crops = live().filter((p) => api.isCrop(p) && p.growth > 0.3 && !pests.some((x) => x.plant === p));
      if (pestIn <= 0 && pests.length < 2 && crops.length) {
        pestIn = rnd(28, 45);
        const plant = pick(crops);
        const pest = { plant, kind: Math.random() < 0.55 ? "caterpillar" : "beetle", t: 0, wig: Math.random() * 6 };
        pests.push(pest);
        api.onPest(pest);
      }
    }
    for (let i = pests.length - 1; i >= 0; i--) {
      const p = pests[i];
      p.t += dt;
      p.wig += dt * 6;
      const pl = p.plant;
      if (!pl || pl.cut || pl.dead) { pests.splice(i, 1); continue; }
      // It eats: fruit goes backwards, and growing slows to a crawl.
      if (p.t > 1) {
        pl.fruit = Math.max(0, pl.fruit - dt / 22);
        if (pl.growth < 1) pl.growth = Math.max(0.15, pl.growth - dt * 0.004);
      }
    }
    for (let i = fleeing.length - 1; i >= 0; i--) {
      const f = fleeing[i];
      f.t += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.kind === "beetle") f.vy -= dt * 120;
      if (f.t > 1.8) fleeing.splice(i, 1);
    }
    for (let i = slippers.length - 1; i >= 0; i--) {
      slippers[i].t += dt;
      if (slippers[i].t > 1.1) slippers.splice(i, 1);
    }
  }

  // ---------- shooing ----------

  // A chop near a pest (or on the plant it's eating) brings a slipper down and sends it off.
  // Returns the pest it shooed, or null.
  function shoo(sx, preferPlant) {
    if (!pests.length) return null;
    const { W } = api.size();
    let best = preferPlant ? pests.find((p) => p.plant === preferPlant) : null;
    if (!best && sx != null) {
      let bestD = W * 0.14;
      for (const p of pests) {
        const at = pestAt(p);
        const d = Math.abs(at.x - sx);
        if (d < bestD) { bestD = d; best = p; }
      }
    }
    if (!best) return null;
    const at = pestAt(best);
    pests.splice(pests.indexOf(best), 1);
    const away = at.x < W / 2 ? -1 : 1;
    slippers.push({ x: at.x + at.s * 2.2 * -away, y: at.y + at.s, s: at.s, t: 0 });
    fleeing.push({ kind: best.kind, x: at.x, y: at.y, s: at.s, vx: away * (best.kind === "beetle" ? 90 : 260), vy: best.kind === "beetle" ? -60 : 30, t: 0, dir: away });
    api.onShoo(best);
    return best;
  }

  // A gust of wind (the fan gesture) blows away every pest near it, the way the wind blows.
  // Returns how many went.
  function blow(sx, dir) {
    const { W } = api.size();
    let n = 0;
    for (const p of [...pests]) {
      const at = pestAt(p);
      if (Math.abs(at.x - sx) > W * 0.4) continue;
      pests.splice(pests.indexOf(p), 1);
      fleeing.push({ kind: p.kind, x: at.x, y: at.y, s: at.s, vx: dir * 420, vy: -140, t: 0, dir });
      n++;
    }
    return n;
  }

  function pestAt(p) {
    const s = api.plantScreen(p.plant);
    const size = Math.max(6, s.unit * 0.065);
    const arrive = Math.min(1, p.t);
    const y = s.top + (s.y - s.top) * 0.35;
    // Beetles fly in from above; caterpillars climb up.
    const dy = p.kind === "beetle" ? -(1 - arrive) * 120 : (1 - arrive) * (s.y - y);
    return { x: s.x + s.half * 0.5, y: y + dy, s: size };
  }

  // ---------- drawing ----------

  const ctx = api.ctx;

  function outline(w) {
    ctx.lineWidth = w;
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
  }

  function drawBird(b) {
    const { W } = api.size();
    const hy = api.horizon();
    const x = b.x * W - api.camX() * W * 0.03;
    const y = b.y * hy;
    const w = Math.sin(b.phase) * 0.7;
    const s = b.size;
    outline(Math.max(1.5, s * 0.22));
    ctx.beginPath();
    ctx.moveTo(x - s, y - s * 0.5 * w);
    ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.35 - s * 0.3 * w, x, y);
    ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.35 - s * 0.3 * w, x + s, y - s * 0.5 * w);
    ctx.stroke();
  }

  function drawButterfly(f) {
    const p = api.project(f.x, f.z);
    const s = Math.max(4, p.unit * 0.07);
    const x = p.x;
    const y = p.y - p.unit * f.h + Math.sin(f.phase * 0.5) * s * 0.4;
    const open = 0.25 + 0.75 * Math.abs(Math.cos(f.phase));
    outline(Math.max(1, s * 0.12));
    ctx.fillStyle = f.color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * s * 0.55 * open, y - s * 0.25, s * 0.6 * open, s * 0.55, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x + side * s * 0.4 * open, y + s * 0.35, s * 0.4 * open, s * 0.35, -side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.55);
    ctx.lineTo(x, y + s * 0.55);
    ctx.stroke();
  }

  function drawBee(b) {
    const ps = api.plantScreen(b.plant);
    const s = Math.max(4, ps.unit * 0.045);
    const r = ps.half * (0.6 + b.r * 0.5);
    const x = ps.x + Math.cos(b.ang) * r;
    const y = ps.top + Math.sin(b.ang * 1.7) * s * 2 - s;
    // Wings.
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    outline(Math.max(0.8, s * 0.12));
    const flap = Math.abs(Math.sin(b.phase));
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * s * 0.25, y - s * 0.55, s * 0.32, s * 0.5 * (0.5 + flap * 0.5), side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Body with stripes.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.75, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f6c232";
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = INK;
    for (const k of [-0.25, 0.15]) ctx.fillRect(x + k * s, y - s, s * 0.18, s * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.75, s * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawLadybug(l) {
    const ps = api.plantScreen(l.plant);
    const s = Math.max(3.5, ps.unit * 0.04);
    const x = ps.x + l.side * Math.max(3, ps.half * 0.35 * (1 - l.t * 0.5));
    const y = ps.y - (ps.y - ps.top) * l.t;
    outline(Math.max(0.8, s * 0.15));
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y - s * 0.75 * l.dir, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8402e";
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.62, s * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.75);
    ctx.lineTo(x, y + s * 0.75);
    ctx.stroke();
    ctx.fillStyle = INK;
    for (const [dx, dy] of [[-0.3, -0.2], [0.3, -0.2], [-0.28, 0.3], [0.28, 0.3]]) {
      ctx.beginPath();
      ctx.arc(x + dx * s, y + dy * s, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAnts() {
    if (!ants) return;
    for (let i = 0; i < ants.n; i++) {
      const wx = ants.x - ants.dir * i * 0.018;
      const z = ants.z + Math.sin(ants.wob * 0.3 + i * 0.5) * 0.015;
      const p = api.project(wx, z);
      const { W } = api.size();
      if (p.x < -10 || p.x > W + 10) continue;
      const s = Math.max(2.2, p.unit * 0.02);
      const bob = Math.sin(ants.wob * 18 + i) * s * 0.15;
      const x = p.x;
      const y = p.y - s * 0.6 + bob;
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(0.6, s * 0.18);
      for (const k of [-1, 0, 1]) {
        const step = Math.sin(ants.wob * 18 + i + k) * s * 0.3;
        ctx.beginPath();
        ctx.moveTo(x + k * s * 0.35, y);
        ctx.lineTo(x + k * s * 0.35 - s * 0.2 + step, y + s * 0.6);
        ctx.moveTo(x + k * s * 0.35, y);
        ctx.lineTo(x + k * s * 0.35 + s * 0.2 - step, y + s * 0.6);
        ctx.stroke();
      }
      for (const [dx, r] of [[-0.75, 0.32], [0, 0.24], [0.65, 0.42]]) {
        ctx.beginPath();
        ctx.arc(x + dx * s * ants.dir, y, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSquirrel() {
    if (!squirrel) return;
    const s0 = squirrel;
    const p = api.project(s0.x, 0);
    const { W } = api.size();
    if (p.x < -60 || p.x > W + 60) return;
    const s = p.unit * 0.16;
    const hop = s0.stopped > 0 ? 0 : Math.abs(Math.sin(s0.run * 12)) * s * 0.5;
    const x = p.x;
    const y = p.y - p.unit * 0.32 * 0.85 - s * 0.45 - hop;
    const d = s0.dir;
    outline(Math.max(1, s * 0.08));
    // Bushy tail.
    ctx.fillStyle = "#a9724a";
    ctx.beginPath();
    ctx.moveTo(x - d * s * 0.5, y + s * 0.2);
    ctx.bezierCurveTo(x - d * s * 1.6, y + s * 0.1, x - d * s * 1.5, y - s * 1.4, x - d * s * 0.7, y - s * 1.2);
    ctx.bezierCurveTo(x - d * s * 1.1, y - s * 0.8, x - d * s * 0.9, y - s * 0.1, x - d * s * 0.2, y - s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Body and head.
    ctx.fillStyle = "#b7825a";
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.6, s * 0.38, d * -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + d * s * 0.55, y - s * 0.3, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + d * s * 0.45, y - s * 0.5);
    ctx.lineTo(x + d * s * 0.5, y - s * 0.72);
    ctx.lineTo(x + d * s * 0.62, y - s * 0.52);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x + d * s * 0.66, y - s * 0.34, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCaterpillar(x, y, s, wig, dir = 1, alpha = 1) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    outline(Math.max(1, s * 0.14));
    for (let i = 4; i >= 0; i--) {
      const cx = x - dir * i * s * 0.55;
      const cy = y - Math.abs(Math.sin(wig + i * 0.8)) * s * 0.3;
      ctx.fillStyle = i === 0 ? "#8cc04a" : i % 2 ? "#6fa83c" : "#7db446";
      ctx.beginPath();
      ctx.arc(cx, cy, s * (i === 0 ? 0.5 : 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x + dir * s * 0.18, y - s * 0.12 - Math.abs(Math.sin(wig)) * s * 0.3, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBeetle(x, y, s, wig, alpha = 1, flying = false) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    outline(Math.max(1, s * 0.13));
    if (flying) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      const flap = Math.abs(Math.sin(wig * 6));
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + side * s * 0.5, y - s * 0.3, s * 0.5, s * 0.25 + flap * s * 0.3, side * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      for (const k of [-0.35, 0, 0.35]) {
        const step = Math.sin(wig + k * 9) * s * 0.12;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.5, y + k * s + step);
        ctx.lineTo(x + s * 0.5, y + k * s - step);
        ctx.stroke();
      }
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y - s * 0.62, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3e6b8f";
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.42, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.5);
    ctx.lineTo(x, y + s * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  function drawPest(p) {
    const at = pestAt(p);
    if (p.kind === "caterpillar") drawCaterpillar(at.x, at.y, at.s, p.wig);
    else drawBeetle(at.x, at.y, at.s, p.wig, 1, p.t < 1);
    // A little red "!" so it's easy to spot.
    if (p.t > 1) {
      const pulse = 0.5 + 0.5 * Math.sin(p.t * 5);
      const bx = at.x + at.s * 0.9;
      const by = at.y - at.s * 1.8;
      const r = Math.max(6, at.s * 0.7);
      ctx.beginPath();
      ctx.arc(bx, by, r * (1 + pulse * 0.12), 0, Math.PI * 2);
      ctx.fillStyle = "#d2452c";
      ctx.fill();
      outline(1.5);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${Math.round(r * 1.4)}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", bx, by + r * 0.05);
    }
  }

  function drawFleeing(f) {
    const alpha = Math.max(0, 1 - f.t / 1.8);
    if (f.kind === "caterpillar") drawCaterpillar(f.x, f.y, f.s, f.t * 30, f.dir, alpha);
    else drawBeetle(f.x, f.y, f.s, f.t * 4, alpha, true);
  }

  // A cartoon house slipper slaps down beside the pest, then lifts away.
  function drawSlipper(sl) {
    const t = sl.t;
    const s = Math.max(10, sl.s * 3.2);
    let y = sl.y;
    let rot = 0;
    let squash = 1;
    let alpha = 1;
    if (t < 0.2) { const k = t / 0.2; y = sl.y - (1 - k * k) * s * 4; rot = (1 - k) * -0.6; }
    else if (t < 0.45) { squash = 1 - 0.15 * Math.sin(((t - 0.2) / 0.25) * Math.PI); }
    else { const k = (t - 0.45) / 0.65; y = sl.y - k * k * s * 3; rot = k * 0.4; alpha = 1 - k; }
    ctx.save();
    ctx.globalAlpha *= Math.max(0, alpha);
    ctx.translate(sl.x, y);
    ctx.rotate(rot);
    ctx.scale(1, squash);
    outline(Math.max(1.5, s * 0.07));
    // Sole.
    ctx.fillStyle = "#e98aa0";
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Fluffy top.
    ctx.fillStyle = "#f7c6d1";
    ctx.beginPath();
    ctx.ellipse(s * 0.25, -s * 0.18, s * 0.55, s * 0.3, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Whap lines.
    if (t > 0.18 && t < 0.5) {
      outline(2);
      ctx.save();
      ctx.globalAlpha *= 1 - (t - 0.18) / 0.32;
      for (const a of [-2.4, -1.57, -0.7]) {
        ctx.beginPath();
        ctx.moveTo(sl.x + Math.cos(a) * s * 1.15, sl.y + Math.sin(a) * s * 0.7);
        ctx.lineTo(sl.x + Math.cos(a) * s * 1.5, sl.y + Math.sin(a) * s * 0.95);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Layers: "sky" right after the backdrop, "ground" before the plants, "front" after them.
  function draw(layer) {
    ctx.save();
    if (layer === "sky") for (const b of birds) drawBird(b);
    else if (layer === "ground") { drawSquirrel(); drawAnts(); }
    else {
      for (const l of ladybugs) drawLadybug(l);
      for (const b of bees) drawBee(b);
      for (const f of butterflies) drawButterfly(f);
      for (const p of pests) drawPest(p);
      for (const f of fleeing) drawFleeing(f);
      for (const sl of slippers) drawSlipper(sl);
    }
    ctx.restore();
  }

  function reset() {
    pests.length = 0;
    pestIn = 25;
  }

  return { update, draw, shoo, blow, reset, pests };
}
