// Gemini paints each visitor as an animated plant spirit, from a plain camera frame.
//
// The API key never goes in this code (the app is public on GitHub Pages). On the show
// laptop, open the app once with ?show&gemini=YOUR_KEY: the key is kept in that browser's
// storage and taken out of the address bar. ?gemini=clear forgets it.

const STORE = "human-nature-gemini-key";

const PROMPT = `Render as a frame from a modern 3D animated feature film: stylized proportions, big expressive eyes, soft glowing light, rich saturated color. ` +
  `Transform this exact person into a living island spirit whose whole body is made of plants. ` +
  `Their skin is entirely living green: soft moss, tiny leaves and short grass form every surface of their face, neck and shoulders, with no human skin showing. ` +
  `Their features are sculpted from the greenery but stay clearly recognizable: same face shape, nose, lips, eyes, facial hair and expression. ` +
  `Keep their real hairstyle, hair length and head shape: their hair (and facial hair, if any) becomes the same shape made of moss, tiny leaves and ferns. Short hair stays short; never add long hair. A small crown of flowers sits on top. ` +
  `Pink, magenta and white tropical flowers bloom across their shoulders and chest, and tiny glowing spores drift off them. ` +
  `Their eyes stay warm, human and expressive. If there are several people, transform each of them. ` +
  `Background: a lush glowing garden at dusk with fireflies. Joyful, serene, wonder-filled. ` +
  `An original character design; no text, no logos, no existing characters.`;

export function geminiKey() {
  const params = new URLSearchParams(location.search);
  const given = params.get("gemini");
  if (given) {
    if (given === "clear") localStorage.removeItem(STORE);
    else localStorage.setItem(STORE, given.trim());
    params.delete("gemini");
    const q = params.toString().replace(/=(?=&|$)/g, "");
    history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
  }
  return localStorage.getItem(STORE);
}

// Re-encode as a JPEG about `width` wide, so it fits in a Firestore document.
function shrink(src, width = 1024, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const k = Math.min(1, width / img.naturalWidth);
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Gemini's image didn't load"));
    img.src = src;
  });
}

// photo: a JPEG data URL. Resolves to the painted portrait as a JPEG data URL.
export async function paint(photo, { model = "gemini-2.5-flash-image", timeout = 60000 } = {}) {
  const key = geminiKey();
  if (!key) throw new Error("No Gemini key on this computer (open the app once with ?show&gemini=KEY)");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: photo.split(",")[1] } }] }],
        generationConfig: { responseModalities: ["IMAGE"] },
      }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${data.error?.message || ""}`);
    const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    const img = part && (part.inlineData || part.inline_data);
    if (!img) throw new Error(`Gemini returned no image (${data.candidates?.[0]?.finishReason || "unknown"})`);
    return shrink(`data:${img.mimeType || img.mime_type || "image/png"};base64,${img.data}`);
  } finally {
    clearTimeout(timer);
  }
}
