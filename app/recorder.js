// Records each visit as a video, from inside Chrome (no Cmd+Shift+5, no macOS dialogs).
//
// Once a day the operator presses K and picks this tab: Chrome then shares the tab with the
// page (picture and sound) until the tab closes. Each visit is recorded from the two thumbs
// up until the visitor leaves, at most recordMax seconds (show-config.js), and saved to the
// Downloads folder as human-nature-<date>-<time>-<visit id>.mp4 (or .webm).
//
// To skip Chrome's "share this tab?" prompt, launch Chrome with
//   --auto-accept-this-tab-capture
// (K still has to be pressed once: Chrome only shares after a key press or click.)

const TYPES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm",
];

export function createRecorder({ say = () => {}, maxSeconds = () => 90 } = {}) {
  let stream = null;
  let rec = null;
  let limit = 0;
  const dot = document.getElementById("rec-dot");

  const live = () => !!stream && stream.getVideoTracks().some((tr) => tr.readyState === "live");
  const showDot = () => { if (dot) dot.dataset.state = rec ? "on" : live() ? "armed" : "off"; };

  // K: share this tab (once). Pressing it again while armed turns recording off.
  async function toggleArm() {
    if (live()) {
      stop();
      for (const tr of stream.getTracks()) tr.stop();
      stream = null;
      showDot();
      say("Visit recording off (K to turn it back on)");
      return;
    }
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
        preferCurrentTab: true,
        selfBrowserSurface: "include",
        surfaceSwitching: "exclude",
        systemAudio: "include",
      });
    } catch (err) {
      console.warn(err);
      stream = null;
      say("Recording not started: share this tab when Chrome asks (K to try again)");
      showDot();
      return;
    }
    // "Stop sharing" in Chrome's bar ends it: save what there is, and say so.
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      stop();
      stream = null;
      showDot();
      say("Visit recording stopped (sharing ended). Press K to start again.");
    });
    showDot();
    // No sound track: "Also share tab audio" was unticked in Chrome's prompt.
    if (!stream.getAudioTracks().length) {
      say("Recording visits, but WITHOUT sound. Press K twice and keep \"Also share tab audio\" ticked.");
      return;
    }
    say(`Recording each visit with sound (up to ${maxSeconds()} s) to Downloads. K turns it off.`, "good");
  }

  // A visit started.
  function start(visitId) {
    if (!live() || rec) return;
    const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || "";
    let r;
    try {
      r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
    } catch (err) {
      console.error(err);
      return;
    }
    // Each recording keeps its own pieces and name, so the next visit can start while the
    // last one is still being saved.
    const chunks = [];
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const ext = (r.mimeType || type).includes("mp4") ? "mp4" : "webm";
    const fileName = `human-nature-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${visitId || "visit"}.${ext}`;
    r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => {
      const blob = new Blob(chunks, { type: r.mimeType || type || "video/webm" });
      if (!blob.size) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      console.log(`visit recording saved: ${fileName} (${(blob.size / 1e6).toFixed(1)} MB)`);
    };
    r.start(1000);
    rec = r;
    clearTimeout(limit);
    limit = setTimeout(stop, maxSeconds() * 1000);
    showDot();
  }

  // The visit ended (or the time limit came): save the file.
  function stop() {
    clearTimeout(limit);
    const r = rec;
    rec = null;
    if (r && r.state !== "inactive") r.stop();
    showDot();
  }

  return { toggleArm, start, stop, armed: live, recording: () => !!rec };
}
