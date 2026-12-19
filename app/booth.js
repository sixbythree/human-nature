// The hidden photobooth. Holding the hand pointer on 370 Jay St (ITP's building, past the left
// fence) opens it: the camera fills the screen like a mirror, inside a photobooth frame.
// Two thumbs up takes a strip of four photos (3-2-1, flash, then three more a moment apart).
// The strip is saved with the visit, so it shows on the visitor's own page (take.html).
// Rock on (🤘) goes back to the garden; so does 30 s with nothing happening.

const SHOTS = 4;
const FIRST_COUNT = 3;   // seconds of countdown before the first photo
const GAP = 2.2;         // seconds between the next photos
const IDLE = 30;         // seconds with nothing happening before it closes by itself
const FRAME_W = 440;     // each photo in the strip (4:3)
const FRAME_H = 330;

export function createBooth({ $, video, sound, save, onOpen = () => {}, onClose = () => {} }) {
  const el = $("booth");
  const cv = $("booth-cam");
  const ctx = cv.getContext("2d");
  let open = false;
  let idleSince = 0;   // ms: when something last happened (closes after IDLE seconds of nothing)
  let raf = 0;
  let last = 0;
  // The strip being taken: { start (ms, the thumbs up), shots: [canvas] }
  let run = null;
  let flash = 0;

  function slots() {
    const box = $("booth-slots");
    const shots = run?.shots || [];
    box.innerHTML = Array.from({ length: SHOTS }, (_, i) => `<span class="booth-slot${shots[i] ? " full" : ""}"></span>`).join("");
    shots.forEach((s, i) => {
      const img = new Image();
      img.src = s.toDataURL("image/jpeg", 0.7);
      img.alt = "";
      box.children[i].appendChild(img);
    });
  }
  function say(main, sub = "") {
    $("booth-say").textContent = main;
    $("booth-sub").textContent = sub;
  }
  const ready = () => say("Two thumbs up 👍👍 for 4 photos", "🤘 to go back to the garden");

  // One photo: the middle 4:3 of the camera, mirrored like the screen.
  function grab() {
    const c = document.createElement("canvas");
    c.width = FRAME_W;
    c.height = FRAME_H;
    const g = c.getContext("2d");
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const sw = Math.min(vw, vh * (4 / 3)), sh = sw * (3 / 4);
    g.translate(FRAME_W, 0);
    g.scale(-1, 1);
    g.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, FRAME_W, FRAME_H);
    return c;
  }

  // The four photos as one strip, on cream with a footer, as a JPEG data URL.
  function strip(shots) {
    const pad = 22, gap = 16, foot = 70;
    const c = document.createElement("canvas");
    c.width = FRAME_W + pad * 2;
    c.height = pad + SHOTS * FRAME_H + (SHOTS - 1) * gap + foot;
    const g = c.getContext("2d");
    g.fillStyle = "#fdfcf6";
    g.fillRect(0, 0, c.width, c.height);
    shots.forEach((s, i) => g.drawImage(s, pad, pad + i * (FRAME_H + gap)));
    g.fillStyle = "#26301f";
    g.textAlign = "center";
    g.font = '700 34px "Caveat", cursive';
    g.fillText("ITP digi-garden photobooth", c.width / 2, c.height - foot + 38);
    g.font = '500 15px "Inter", sans-serif';
    g.fillStyle = "#5f6b58";
    const day = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    g.fillText(`Human Nature · Winter Show · ${day}`, c.width / 2, c.height - 14);
    return c.toDataURL("image/jpeg", 0.8);
  }

  function draw(now) {
    if (!open) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    // The live camera, filling the frame, mirrored.
    const w = cv.clientWidth, h = cv.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const k = Math.max(w / vw, h / vh);
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    if (video.readyState >= 2) ctx.drawImage(video, (w - vw * k) / 2, (h - vh * k) / 2, vw * k, vh * k);
    ctx.restore();

    if (run) {
      const due = FIRST_COUNT + run.shots.length * GAP;
      const left = due - (now - run.start) / 1000;
      if (left <= 0 && run.shots.length < SHOTS) {
        run.shots.push(grab());
        flash = 1;
        sound.play("select");
        slots();
        if (run.shots.length === SHOTS) finish();
      } else if (run.shots.length < SHOTS) {
        // The count: big for the first photo, small between the rest.
        const n = Math.ceil(left);
        $("booth-count").textContent = run.shots.length === 0 || left < 1.5 ? String(n) : "";
        say(`Photo ${run.shots.length + 1} of ${SHOTS}`, run.shots.length === 0 ? "Get ready…" : "Strike a new pose!");
      }
    } else if (now - idleSince > IDLE * 1000) { close(); return; }
    if (flash > 0) {
      flash = Math.max(0, flash - dt * 2.5);
      $("booth-flash").style.opacity = String(flash);
    }
    raf = requestAnimationFrame(draw);
  }

  async function finish() {
    const shots = run.shots;
    run = null;
    idleSince = performance.now();
    $("booth-count").textContent = "";
    say("Saving your strip…", "");
    const url = strip(shots);
    $("booth-strip").src = url;
    $("booth-result").hidden = false;
    try {
      await save(url);
      say("Saved to your garden page 🌱", "👍👍 for another strip · 🤘 back to the garden");
    } catch (e) {
      console.warn("photobooth strip not saved", e);
      say("Couldn't save this one", "👍👍 to try again · 🤘 back to the garden");
    }
  }

  function openBooth() {
    if (open) return;
    open = true;
    idleSince = performance.now();
    run = null;
    last = 0;
    el.hidden = false;
    $("booth-result").hidden = true;
    $("booth-count").textContent = "";
    slots();
    ready();
    sound.play("dragStart");
    onOpen();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }
  function close() {
    if (!open) return;
    open = false;
    run = null;
    el.hidden = true;
    cancelAnimationFrame(raf);
    onClose();
  }
  // Two thumbs up: a new strip (not while one is being taken).
  function shoot() {
    if (!open || run) return;
    $("booth-result").hidden = true;
    run = { start: performance.now(), shots: [] };
    slots();
  }

  return { open: openBooth, close, shoot, active: () => open };
}
