// Winter Show settings. Everything here is safe to publish: Firebase and EmailJS keys for
// web pages are public by design; Firestore rules (firestore.rules) control access.
window.showConfig = Object.freeze({
  // Paste the web-app config from your own Firebase project (Project settings → Your apps).
  // While this is null, visits aren't saved and no QR code is shown.
  firebase: null,
  // From emailjs.com: { serviceId, templateId, publicKey }. While null, the email box is hidden.
  emailjs: null,
  // Gemini model that paints portraits. The key itself is never stored here (see paint.js).
  // "gemini-3-pro-image-preview" keeps likeness better but is slower and costs more.
  geminiModel: "gemini-2.5-flash-image",
  // Where visitors' take-home pages live. QR codes and emails point here.
  takeHomeBase: "https://sixbythree.github.io/human-nature/app/take.html",
  // Seconds without anyone in view before a visit ends by itself.
  leaveAfter: 15,
  // Seconds the goodbye screen (QR code, email) stays up before the next person.
  goodbyeFor: 90,
});
