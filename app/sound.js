// Sound for Human Nature, all made live with the Web Audio API (no sound files):
//  - ambience: a soft breeze through the leaves, distant crickets, and rain when it rains
//  - birdsong: little chirps and trills now and then, fewer in the rain
//  - music: a slow, peaceful generative piece (warm pads and gentle plucks on a pentatonic scale)
//  - gesture sounds: a short sound for each thing you do
//
// Browsers only allow sound after someone clicks or presses a key, so start() is called on
// the first input (and tried again until it runs). There should always be sound: it always
// starts on. V mutes until the page reloads (nothing is remembered); ?mute starts muted (for
// testing); ?music=off keeps the music off.

const params = new URLSearchParams(location.search);
const MUTE_KEY = "human-nature-muted";

const LEVELS = { master: 0.8, music: 0.22, ambience: 0.5, birds: 0.35, sfx: 0.55, rain: 0.5 };

// C major pentatonic across a few octaves, and a slow chord cycle (I, vi, IV, V-ish).
const SCALE = [0, 2, 4, 7, 9];
const CHORDS = [
  [48, 55, 64, 71],   // Cmaj7
  [45, 52, 60, 67],   // Am7
  [41, 48, 57, 64],   // Fmaj7
  [43, 50, 59, 62],   // G6-ish
];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

export function createSound() {
  let ac = null;
  let master, musicBus, ambBus, birdBus, sfxBus, rainGain, rumbleGain, breezeGain, cricketGain, echo;
  let noise = null;
  let muted = params.has("mute");
  // A mute used to be saved and carried over to the next visit, leaving the show silent.
  try { localStorage.removeItem(MUTE_KEY); } catch { /* blocked */ }
  const musicOn = params.get("music") !== "off";
  let weather = { rain: 0, sun: 0 };
  let birdIn = 2;
  let noteIn = 1;
  let chordIn = 0;
  let chordAt = 0;
  let last = 0;

  function start() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : LEVELS.master;
    // A gentle limiter so nothing spikes.
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ac.destination);

    // A soft echo shared by the music, birds and chimes.
    echo = ac.createDelay(1.5);
    echo.delayTime.value = 0.42;
    const fb = ac.createGain();
    fb.gain.value = 0.35;
    const echoTone = ac.createBiquadFilter();
    echoTone.type = "lowpass";
    echoTone.frequency.value = 2600;
    echo.connect(echoTone).connect(fb).connect(echo);
    const echoOut = ac.createGain();
    echoOut.gain.value = 0.5;
    echoTone.connect(echoOut).connect(master);

    const bus = (level, wet) => {
      const g = ac.createGain();
      g.gain.value = level;
      g.connect(master);
      if (wet) { const s = ac.createGain(); s.gain.value = wet; g.connect(s).connect(echo); }
      return g;
    };
    musicBus = bus(musicOn ? LEVELS.music : 0, 0.6);
    ambBus = bus(LEVELS.ambience, 0);
    birdBus = bus(LEVELS.birds, 0.3);
    sfxBus = bus(LEVELS.sfx, 0.25);

    // Two seconds of noise, looped, for wind, rain and swishes.
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Breeze: low noise that swells slowly.
    breezeGain = loopNoise("lowpass", 500, 0.7, ambBus, 0.12);
    lfo(breezeGain.gain, 0.07, 0.06, 0.12);
    // Leaves: a little high rustle that comes and goes.
    const leaves = loopNoise("bandpass", 3200, 1.2, ambBus, 0.02);
    lfo(leaves.gain, 0.13, 0.025, 0.02);
    // Crickets: a quiet, fast pulsing tone, far away.
    cricketGain = ac.createGain();
    cricketGain.gain.value = 0.012;
    const cr = ac.createOscillator();
    cr.frequency.value = 4400;
    const crAm = ac.createGain();
    crAm.gain.value = 0;
    const crLfo = ac.createOscillator();
    crLfo.frequency.value = 28;
    const crDepth = ac.createGain();
    crDepth.gain.value = 1;
    crLfo.connect(crDepth).connect(crAm.gain);
    cr.connect(crAm).connect(cricketGain).connect(ambBus);
    cr.start();
    crLfo.start();
    // Rain: a hiss and a soft rumble, both silent until it rains.
    rainGain = loopNoise("bandpass", 1800, 0.5, ambBus, 0);
    rumbleGain = loopNoise("lowpass", 220, 0.8, ambBus, 0);
    last = ac.currentTime;
    chordAt = ac.currentTime;
  }

  function loopNoise(type, freq, q, out, level) {
    const src = ac.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.loopStart = Math.random();
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.value = level;
    src.connect(f).connect(g).connect(out);
    src.start(0, Math.random() * 2);
    return g;
  }

  function lfo(param, rate, depth, center) {
    const o = ac.createOscillator();
    o.frequency.value = rate;
    const g = ac.createGain();
    g.gain.value = depth;
    param.value = center;
    o.connect(g).connect(param);
    o.start();
  }

  // ---------- building blocks ----------

  // One tone with an envelope. type: sine/triangle/square/sawtooth.
  function tone({ freq, to, type = "sine", at = 0, dur = 0.2, attack = 0.005, vol = 0.3, out = sfxBus, pan = 0, filter }) {
    if (!ac) return;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o.connect(g);
    if (filter) {
      const f = ac.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = filter;
      node = node.connect(f);
    }
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // A burst of filtered noise that sweeps (whooshes, swishes, rustles).
  function swish({ from, to, dur = 0.3, at = 0, vol = 0.3, q = 1, type = "bandpass", out = sfxBus, attack }) {
    if (!ac) return;
    const t = ac.currentTime + at;
    const src = ac.createBufferSource();
    src.buffer = noise;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (attack ?? dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  // A soft bell: a sine with a quiet overtone.
  function bell(freq, at = 0, vol = 0.18, dur = 1.2, out = sfxBus) {
    tone({ freq, at, dur, vol, out, attack: 0.004 });
    tone({ freq: freq * 2.01, at, dur: dur * 0.5, vol: vol * 0.25, out, attack: 0.004 });
  }

  // ---------- birds ----------

  function birdCall() {
    if (!ac) return;
    const pan = rnd(-0.8, 0.8);
    const kind = Math.floor(Math.random() * 3);
    const base = rnd(2400, 3800);
    if (kind === 0) {
      // A few quick chirps.
      const n = Math.floor(rnd(2, 5));
      for (let i = 0; i < n; i++) tone({ freq: base, to: base * rnd(1.2, 1.5), at: i * rnd(0.09, 0.14), dur: 0.07, vol: 0.18, out: birdBus, pan });
    } else if (kind === 1) {
      // A falling whistle, then a rising one.
      tone({ freq: base * 1.3, to: base * 0.8, dur: 0.25, vol: 0.15, out: birdBus, pan, attack: 0.02 });
      tone({ freq: base * 0.8, to: base * 1.25, at: 0.32, dur: 0.22, vol: 0.13, out: birdBus, pan, attack: 0.02 });
    } else {
      // A trill.
      const n = Math.floor(rnd(6, 11));
      for (let i = 0; i < n; i++) tone({ freq: base * (i % 2 ? 1.12 : 1), at: i * 0.045, dur: 0.04, vol: 0.1, out: birdBus, pan });
    }
  }

  // ---------- music ----------

  function pad(notes, at, dur) {
    for (const n of notes) {
      for (const det of [-4, 4]) {
        const t = ac.currentTime + at;
        const o = ac.createOscillator();
        o.type = "triangle";
        o.frequency.value = midi(n);
        o.detune.value = det;
        const f = ac.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 700 + weather.sun * 900;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.05, t + dur * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(f).connect(g).connect(musicBus);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
    }
  }

  function pluck() {
    const oct = Math.random() < 0.6 ? 72 : 84;
    const n = oct + SCALE[Math.floor(Math.random() * SCALE.length)];
    tone({ freq: midi(n), dur: rnd(1.2, 2.2), vol: rnd(0.07, 0.12), out: musicBus, attack: 0.01, pan: rnd(-0.4, 0.4) });
    if (Math.random() < 0.3) tone({ freq: midi(n + (Math.random() < 0.5 ? 7 : 12)), at: rnd(0.2, 0.4), dur: 1.4, vol: 0.05, out: musicBus, attack: 0.01 });
  }

  // ---------- each frame ----------

  function update(env) {
    if (!ac || ac.state !== "running") return;
    const now = ac.currentTime;
    const dt = Math.min(0.2, now - last);
    last = now;
    weather = { rain: env.rain || 0, sun: env.sun || 0 };
    const r = weather.rain;
    rainGain.gain.setTargetAtTime(r * 0.22 * LEVELS.rain / 0.5, now, 0.4);
    rumbleGain.gain.setTargetAtTime(r * 0.18, now, 0.6);
    cricketGain.gain.setTargetAtTime(0.012 * (1 - r) * (1 - weather.sun * 0.5), now, 1);

    birdIn -= dt * (1 - r * 0.85);
    if (birdIn <= 0) { birdIn = rnd(2.5, 8); birdCall(); }

    if (musicOn) {
      if (now >= chordAt) {
        pad(CHORDS[chordIn % CHORDS.length], 0, 10);
        chordIn++;
        chordAt = now + 8;
      }
      noteIn -= dt;
      if (noteIn <= 0) { noteIn = rnd(0.7, 2.4) * (r > 0.5 ? 1.5 : 1); pluck(); }
    }
  }

  // ---------- gesture and game sounds ----------

  const C5 = midi(72), E5 = midi(76), G5 = midi(79), A5 = midi(81), C6 = midi(84), D6 = midi(86), E6 = midi(88);
  const SFX = {
    select: () => { tone({ freq: 660, to: 990, dur: 0.09, vol: 0.2 }); tone({ freq: 1320, at: 0.06, dur: 0.12, vol: 0.08 }); },
    close: () => { tone({ freq: 880, to: 600, dur: 0.12, vol: 0.15 }); },
    pick: () => { tone({ freq: 340, to: 900, dur: 0.07, vol: 0.25 }); bell(E6, 0.05, 0.12, 0.6); },
    helperPick: () => { tone({ freq: 340, to: 900, dur: 0.07, vol: 0.12 }); },
    chop: () => swish({ from: 4500, to: 700, dur: 0.2, vol: 0.4, q: 0.7, attack: 0.02 }),
    cut: () => { swish({ from: 1800, to: 400, dur: 0.35, vol: 0.25, q: 0.6, at: 0.05 }); tone({ freq: 180, to: 90, dur: 0.15, vol: 0.2, at: 0.08 }); },
    slipper: () => { swish({ from: 600, to: 3000, dur: 0.15, vol: 0.2 }); tone({ freq: 140, to: 60, dur: 0.14, vol: 0.45, at: 0.14, filter: 600 }); swish({ from: 2500, to: 800, dur: 0.08, vol: 0.25, at: 0.14, attack: 0.005 }); },
    flee: () => { for (let i = 0; i < 5; i++) tone({ freq: 1200 + i * 150, dur: 0.04, vol: 0.06, at: i * 0.05 }); },
    pest: () => { tone({ freq: 520, dur: 0.14, vol: 0.14, type: "triangle" }); tone({ freq: 415, at: 0.16, dur: 0.22, vol: 0.14, type: "triangle" }); },
    sow: () => { tone({ freq: rnd(1500, 2100), to: 900, dur: 0.05, vol: 0.12, type: "triangle" }); tone({ freq: 220, dur: 0.06, vol: 0.08, at: 0.12, filter: 500 }); },
    seedsOpen: () => { [C5, E5, G5].forEach((f, i) => bell(f, i * 0.06, 0.1, 0.5)); },
    seedsDone: () => { bell(G5, 0, 0.12, 0.6); bell(C6, 0.08, 0.12, 0.8); },
    sun: () => { [C5, E5, G5, C6, E6].forEach((f, i) => bell(f, i * 0.09, 0.1, 1.4)); swish({ from: 3000, to: 8000, dur: 1.2, vol: 0.05, q: 2 }); },
    rain: () => { for (let i = 0; i < 6; i++) tone({ freq: rnd(1400, 2600), to: rnd(700, 1100), dur: 0.08, vol: 0.12, at: i * rnd(0.08, 0.16) }); },
    dragStart: () => swish({ from: 300, to: 900, dur: 0.3, vol: 0.12, q: 0.8 }),
    gust: () => { swish({ from: 300, to: 1800, dur: 0.5, vol: 0.35, q: 0.6 }); swish({ from: 1800, to: 250, dur: 0.7, vol: 0.25, q: 0.6, at: 0.4 }); },
    fall: () => { tone({ freq: 900, to: 220, dur: 0.45, vol: 0.14, type: "triangle" }); tone({ freq: 110, to: 55, dur: 0.18, vol: 0.4, at: 0.45, filter: 500 }); },
    controls: () => { bell(G5, 0, 0.12, 0.8); bell(D6, 0.12, 0.12, 1); },
    resume: () => { bell(D6, 0, 0.12, 0.6); bell(G5, 0.1, 0.12, 0.9); },
    pause: () => tone({ freq: 440, to: 330, dur: 0.25, vol: 0.15, type: "triangle" }),
    birdSeed: () => { tone({ freq: 2200, to: 1200, dur: 0.5, vol: 0.06 }); tone({ freq: 300, dur: 0.06, vol: 0.12, at: 1.05, filter: 700 }); },
    unlock: () => { [C5, E5, G5, A5, C6, E6].forEach((f, i) => bell(f, 1.1 + i * 0.07, 0.11, 1.2)); },
    water: () => { for (let i = 0; i < 14; i++) tone({ freq: rnd(900, 1900), to: rnd(500, 800), dur: 0.05, vol: 0.05, at: i * 0.15 + rnd(0, 0.08) }); },
    weed: () => { swish({ from: 900, to: 2500, dur: 0.25, vol: 0.15, q: 1 }); tone({ freq: 500, to: 900, dur: 0.06, vol: 0.12, at: 0.2 }); },
    gate: () => { tone({ freq: 600, to: 760, dur: 0.35, vol: 0.04, type: "sawtooth", filter: 1200 }); },
    toastGood: () => bell(A5, 0, 0.06, 0.5),
    car: () => { swish({ from: 200, to: 900, dur: 0.5, vol: 0.18, q: 0.5 }); swish({ from: 900, to: 150, dur: 0.6, vol: 0.14, q: 0.5, at: 0.45 }); },
    honk: () => { tone({ freq: 392, dur: 0.22, vol: 0.12, type: "sawtooth", filter: 1400 }); tone({ freq: 494, dur: 0.22, vol: 0.1, type: "sawtooth", filter: 1400 }); },
  };

  function play(name) {
    if (!ac || muted || ac.state !== "running") return;
    const f = SFX[name];
    if (f) f();
  }

  function setMuted(on) {
    muted = on;
    if (ac) master.gain.setTargetAtTime(on ? 0 : LEVELS.master, ac.currentTime, 0.1);
  }

  return { start, update, play, names: () => Object.keys(SFX), state: () => ac && ac.state, setMuted, muted: () => muted, toggle: () => setMuted(!muted) };
}
