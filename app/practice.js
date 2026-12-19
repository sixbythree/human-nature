// The practice round: at the start of each visit, before the garden counts, the visitor tries
// each gesture once. One at a time, with its drawing: it ticks off when they do it and moves
// on, or moves on by itself if they're stuck. "Skip practice" (wave a hand for wind twice, hover or click) goes straight in.
// The garden is live underneath, so what they do in practice really happens.

import { CARD_ANIMS } from "./hand-art.js";

const ALL_STEPS = [
  { anim: "sun", title: "Bring out the sun", how: "Raise both hands up high" },
  { anim: "rain", title: "Pray for rain", how: "Put your hands together" },
  { anim: "sow", title: "Sow seeds", how: "Hold up an OK sign over the soil" },
  { anim: "pick", title: "Look at a plant", how: "Point at a plant and hold still" },
  { anim: "look", title: "Look around", how: "Make one fist (just one hand), pull it sideways, let go" },
  { anim: "t", title: "Open the guide", how: "Make a T with your hands to see every gesture" },
];
const STUCK = 15;   // seconds on one step before it moves on by itself
const FADE = 0.45;  // seconds a done card takes to fade out before the next one fades in
const NICE = 3;     // seconds between a gesture done and the next step (a breather; the next one is named)
// "Skip practice" sits in the middle of the screen, right where a new visitor's hands are
// after their thumbs up: hovering there skipped the whole round before they saw it. So the
// button can't be hovered for this long at the start (waving twice or a click still work).
const SKIP_GRACE = 5;

export function createPractice({ $, sound, onDone, skip = [], peaceGuide = false }) {
  // Steps left out for this show (sowing, when the helpers plant instead). With peaceGuide
  // (the show) the guide opens with a peace sign instead of the T.
  const STEPS = ALL_STEPS.filter((s) => !skip.includes(s.anim))
    .map((s) => (peaceGuide && s.anim === "t" ? { ...s, draw: "peace", how: "Hold up a peace sign to see every gesture" } : s));
  let step = -1;
  let t = 0;
  let tryingAt = -10;
  let doneAt = -1;   // t when the current step was done, or -1
  let raf = 0;
  let elapsed = 0;   // seconds since the round started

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
    if (step >= 0) CARD_ANIMS[STEPS[step].draw || STEPS[step].anim]?.(ctx, now / 1000);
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
    tryingAt = -10;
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
      elapsed = 0;
      $("practice-skip").dataset.dwellOff = "true";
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
    // Ends it now, with the hand-off (the guide, the last step, was closed).
    end() { if (step >= 0) finish(); },
    current: () => (step >= 0 ? STEPS[step].anim : null),
    did,
    // Every frame while playing. `seen` says what the camera reads right now.
    tick(dt, seen) {
      if (step < 0) return;
      t += dt;
      elapsed += dt;
      if (elapsed > SKIP_GRACE) delete $("practice-skip").dataset.dwellOff;
      const anim = STEPS[step].anim;
      // While they're mid-gesture the card goes see-through, and comes back a moment after.
      // (Not in the first moment of a step, so they can read it first.)
      if (seen.trying && doneAt < 0 && t > 1.5) tryingAt = t;
      el.dataset.trying = String(doneAt < 0 && t - tryingAt < 0.8);
      // Look around: two fists don't drag; say so while they're both up.
      if (anim === "look" && doneAt < 0) {
        const how = seen.fists >= 2 ? "Just one fist! Drop the other hand." : STEPS[step].how;
        if ($("practice-how").textContent !== how) $("practice-how").textContent = how;
      }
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
