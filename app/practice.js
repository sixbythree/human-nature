// The practice round: at the start of each visit, before the garden counts, the visitor tries
// each gesture once. One at a time, with its drawing: it ticks off when they do it and moves
// on, or moves on by itself if they're stuck. "Skip practice" (hover or click) goes straight in.
// The garden is live underneath, so what they do in practice really happens.

import { CARD_ANIMS } from "./hand-art.js";

const STEPS = [
  { anim: "sun", title: "Bring out the sun", how: "Stretch your hands and arms out wide" },
  { anim: "rain", title: "Pray for rain", how: "Put your hands together" },
  { anim: "sow", title: "Sow seeds", how: "Hold up an OK sign over the soil" },
  { anim: "pick", title: "Look at a plant", how: "Point at a plant and hold still" },
  { anim: "look", title: "Look around", how: "Make a fist, pull it sideways, let go" },
  { anim: "t", title: "Open the guide", how: "Make a T with your hands to see every gesture" },
];
const STUCK = 15;   // seconds on one step before it moves on by itself
const FADE = 0.45;  // seconds a done card takes to fade out before the next one fades in
const NICE = 3;     // seconds between a gesture done and the next step (a breather; the next one is named)

export function createPractice({ $, sound, onDone }) {
  let step = -1;
  let t = 0;
  let doneAt = -1;   // t when the current step was done, or -1
  let raf = 0;

  const el = $("practice");
  const cv = $("practice-pic");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = 200 * dpr;
  cv.height = 140 * dpr;

  function render() {
    const s = STEPS[step];
    $("practice-step").textContent = `Practice ${step + 1} of ${STEPS.length}`;
    $("practice-title").textContent = s.title;
    $("practice-how").textContent = s.how;
    el.dataset.done = "false";
    delete $("practice-how").dataset.next;
    $("practice-dots").innerHTML = STEPS.map((_, i) => `<i class="${i < step ? "done" : i === step ? "now" : ""}"></i>`).join("");
  }

  function draw(now) {
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 200, 140);
    if (step >= 0) CARD_ANIMS[STEPS[step].anim]?.(ctx, now / 1000);
    raf = requestAnimationFrame(draw);
  }

  function go(n) {
    step = n;
    t = 0;
    doneAt = -1;
    if (step >= STEPS.length) return finish();
    render();
    // The card stays in the middle, where it can't be missed; the new one fades in.
    delete el.dataset.fade;
  }

  function finish() {
    step = -1;
    el.hidden = true;
    cancelAnimationFrame(raf);
    onDone?.();
  }

  // The visitor did the gesture for this step.
  function did(anim) {
    if (step < 0 || doneAt >= 0 || STEPS[step].anim !== anim) return false;
    doneAt = t;
    el.dataset.done = "true";
    $("practice-how").textContent = anim === "t" ? "That's the guide. Make a fist to close it." : "Nice! That's it.";
    sound.play("toastGood");
    return true;
  }

  $("practice-skip").addEventListener("click", () => { if (step >= 0) { sound.play("select"); finish(); } });

  return {
    start() {
      el.hidden = false;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
      go(0);
    },
    // Ends it without the hand-off (the visit ended mid-practice).
    stop() {
      step = -1;
      delete el.dataset.fade;
      el.hidden = true;
      cancelAnimationFrame(raf);
    },
    active: () => step >= 0,
    current: () => (step >= 0 ? STEPS[step].anim : null),
    did,
    // Every frame while playing. `seen` says what the camera reads right now.
    tick(dt, seen) {
      if (step < 0) return;
      t += dt;
      const anim = STEPS[step].anim;
      if (doneAt < 0) {
        if ((anim === "sun" && seen.sun) || (anim === "rain" && seen.rain) || (anim === "pick" && seen.plantCard)) did(anim);
        else if (t > STUCK) {
          // Stuck: say so, and move on.
          $("practice-how").textContent = "Let's try the next one.";
          doneAt = t;
        }
      }
      // The breather: name what's next, then move on.
      if (doneAt >= 0 && t - doneAt > NICE * 0.45 && STEPS[step + 1] && !$("practice-how").dataset.next) {
        $("practice-how").dataset.next = "1";
        $("practice-how").textContent += ` Next: ${STEPS[step + 1].title.toLowerCase()}…`;
      }
      // Fade the card out, then bring in the next.
      if (doneAt >= 0 && t - doneAt > NICE - FADE) el.dataset.fade = "out";
      if (doneAt >= 0 && t - doneAt > NICE) go(step + 1);
    },
  };
}
