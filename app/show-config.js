// Winter Show settings. Everything here is safe to publish: Firebase and EmailJS keys for
// web pages are public by design; Firestore rules (firestore.rules) control access.
window.showConfig = Object.freeze({
  // The show's own Firebase project (human-nature-garden). Visits are saved here; the gardeners
  // gallery reads them. Set to null to stop saving (the goodbye code then goes to the gallery).
  firebase: {
    apiKey: "AIzaSyD-t8WCWye_dJ2E7dZlG4ViVJKRJALWSos",
    authDomain: "human-nature-garden.firebaseapp.com",
    projectId: "human-nature-garden",
    storageBucket: "human-nature-garden.firebasestorage.app",
    messagingSenderId: "905347316405",
    appId: "1:905347316405:web:93b383ffd89aa8136c1cfc",
  },
  // From emailjs.com: { serviceId, templateId, publicKey }. While null, the email box is hidden.
  emailjs: null,
  // Gemini model that paints portraits. The key itself is never stored here (see paint.js).
  // "gemini-3-pro-image-preview" keeps likeness better but is slower and costs more.
  geminiModel: "gemini-2.5-flash-image",
  // Each visitor's own page (take.html, live on GitHub Pages): the goodbye code adds
  // ?v=<their visit id>, so they get their picture and garden title.
  takeHomeBase: "https://sixbythree.github.io/human-nature/app/take.html",
  // Every gardener's picture and garden title, newest first. six-hq.com/human-nature-gardeners
  // redirects here too.
  gardenersUrl: "https://sixbythree.github.io/human-nature/app/gardeners.html",
  // The code in the corner and on the time-out card. null hides it.
  contactUrl: "https://sixbythree.github.io/human-nature/app/gardeners.html",
  // The code on the junk shelf of the opening screen: every gardener so far. null hides it.
  connectUrl: "https://www.six-hq.com/human-nature-gardeners",
  // Seconds without anyone in view before a visit ends by itself.
  leaveAfter: 15,
  // Seconds the goodbye screen waits with nobody in view before going back to the start.
  goodbyeIdle: 15,
  // The goodbye screen (QR code, email) stays until "Next person" is pressed.
  // Hands further from the camera than this don't count: the hand's size in the picture
  // (wrist to middle knuckle, in screen heights; about 0.12 at arm's length, 0.04 at 2 m).
  // The [ and ] keys tune it on site, and that's saved on the computer over this.
  handMinSize: 0.055,
  // Rock on 🤘 (held a moment) ends a visit, with a "To leave" card in the top right showing
  // how. false turns both off; two thumbs up (or E) still ends it.
  leaveGesture: true,
  // A hand held near the left or right edge of the screen moves the field that way. Off: the
  // fist drag is the one way to look around (visitors found edge panning confusing).
  edgePan: false,
  // Each visit recorded as a video to the Downloads folder: press K once and share this tab
  // (Chrome launched with --auto-accept-this-tab-capture skips the prompt). Recording starts
  // with the two thumbs up and stops when the visitor leaves, or after recordMax seconds.
  recordVisits: true,
  recordMax: 90,
  // Praying hands always bring rain (false: the classic game's chance, which can say no).
  rainAlways: true,
});
