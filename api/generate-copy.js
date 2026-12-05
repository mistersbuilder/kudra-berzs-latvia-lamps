function stripDataUrl(b64) {
  if (!b64 || typeof b64 !== "string") return "";
  const idx = b64.indexOf("base64,");
  return idx >= 0 ? b64.slice(idx + 7) : b64;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-pin");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  if (process.env.ADMIN_PIN && req.headers["x-admin-pin"] !== process.env.ADMIN_PIN) {
    return res.status(401).json({ error: "Invalid or missing Admin PIN" });
  }

  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VITE_GEMINI_API_KEY_3 ||
    process.env.VITE_GEMINI_API_KEY_2 ||
    process.env.VITE_GEMINI_API_KEY_1;
  if (!apiKey) {
    return res.status(503).json({ error: "GEMINI_API_KEY (or GOOGLE_API_KEY) is not set in Vercel Environment Variables." });
  }

  try {
    const {
      imageBase64,
      mimeType = "image/jpeg",
      mount = "ceiling",
      size = "m",
      bulbStyle = "st64-amber",
      bulbCount = 3,
      ledLengthCm = 80,
      cordLengthCm = 120
    } = req.body || {};

    const cleanImg = stripDataUrl(imageBase64);
    const prompt = [
      "You are the curator for KŪDRA & BĒRZS Atelier (Riga, Latvia), creating luxury 1-of-1 architectural branch luminaires from Latvian old-growth forests.",
      `Selected configuration: mount=${mount}, size=${size.toUpperCase()}, antique_bulb_style=${bulbStyle}, bulb_count=${bulbCount}, led_strip_length_cm=${ledLengthCm}, suspension_cord_length_cm=${cordLengthCm}.`,
      "Return ONLY valid JSON with these exact keys:",
      '{ "name": "Poetic Latvian-inspired piece name", "desc": "2-sentence luxury catalog description", "timber": "Short botanical timber description", "lighting": "Concise lighting architecture summary mentioning bulbs/LED/cord", "specs": "One-line technical spec summary", "critique": "Curator Review: 2-sentence editorial provenance note", "cardSpecs": ["Edition 1/1", "size cm", "wood short", "lighting short"] }'
    ].join("\n");

    const parts = [{ text: prompt }];
    if (cleanImg) {
      parts.push({ inlineData: { mimeType, data: cleanImg } });
    }

    const model = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data?.error?.message || `Gemini HTTP ${resp.status}`);
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText);
    return res.status(200).json({ ok: true, copy: parsed });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Copy generation failed" });
  }
}
