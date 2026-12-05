const BULB_DESCRIPTIONS = {
  "st64-amber": "hand-blown ST64 amber-tinted teardrop antique Edison filament bulbs (warm 2200K glowing spiral tungsten filament) in aged solid brass sockets",
  "g95-smoked": "hand-blown G95 oversized smoked-glass globe antique Edison bulbs (warm 2200K golden filament) in brushed antique brass sockets",
  "t45-tubular": "hand-blown T45 elongated tubular vintage Edison filament bulbs inside minimalist aged solid brass wire cages",
  "g125-spiral": "hand-blown G125 sculptural spiral-filament amber antique globes in turned matte-black and solid brass holders",
  "none": "no hanging bulbs (pure architectural concealed LED illumination only)"
};

const MOUNT_DESCRIPTIONS = {
  ceiling: "a luxury sculptural ceiling-suspended branch chandelier",
  wall: "a luxury sculptural wall-mounted branch sconce floating slightly off the wall on concealed solid brass standoffs",
  table: "a luxury sculptural freestanding table/console root-and-branch lamp"
};

function buildPrompt({
  angle = "hero",
  mount = "ceiling",
  bulbStyle = "st64-amber",
  bulbCount = 3,
  ledLengthCm = 80,
  cordLengthCm = 120,
  backgroundStyle = "white",
  customNotes = ""
}) {
  const mountDesc = MOUNT_DESCRIPTIONS[mount] || MOUNT_DESCRIPTIONS.ceiling;
  const bulbDesc = BULB_DESCRIPTIONS[bulbStyle] || BULB_DESCRIPTIONS["st64-amber"];
  const count = Number(bulbCount) || 0;
  const ledLen = Number(ledLengthCm) || 0;
  const cordLen = Number(cordLengthCm) || 0;

  const bulbLine =
    bulbStyle === "none" || count <= 0
      ? "Do NOT add any hanging lightbulbs; illuminate exclusively with the recessed warm LED channel."
      : `Attach exactly ${count} ${bulbDesc}, suspended naturally and artistically from the branch at subtle staggered heights.`;

  const ledLine =
    ledLen > 0
      ? `Integrate a flush, hand-milled ${ledLen} cm warm 2700K CRI 98 optical-silicone recessed LED light strip inlaid along the natural contour/cleft of the wood, casting a soft amber architectural glow onto the polished grain.`
      : "Do NOT add any linear LED strip; illuminate only with the antique bulbs.";

  const cordLine =
    cordLen > 0
      ? `Use braided matte-black / dark Riga linen textile suspension cords (proportionate to ${cordLen} cm drop length) with refined turned solid brass ceiling canopy/cord grips neatly routed along the wood.`
      : "Keep wiring completely concealed with minimal solid brass mounting hardware and no long hanging suspension cords.";

  const bgLine =
    backgroundStyle === "cutout"
      ? "Completely remove the original background and place the finished luminaire isolated on an absolutely uniform, flat pure white (#FFFFFF) seamless cutout background with zero floor horizon, zero room elements, and clean crisp edges suitable for instant background-free transparency cutout."
      : "Completely remove the original background and place the finished luminaire on a pristine, gallery-grade seamless pure white (#FFFFFF) architectural studio sweep with subtle soft contact shadow only where physically natural, zero clutter, zero room furniture.";

  const angleDirectives = {
    hero: "CAMERA ANGLE: Straight-on centered hero studio elevation shot showing the entire luminaire clearly from end to end with generous pure white gallery margins, razor-sharp 4K architectural product photography.",
    "three-quarter": "CAMERA ANGLE: 45-degree three-quarter studio perspective of the EXACT SAME wood branch luminaire, revealing three-dimensional branch curvature, bark relief depth, staggered antique bulb placement, and warm LED glow.",
    detail: "CAMERA ANGLE: Intimate macro craftsmanship close-up of the EXACT SAME wood branch luminaire, focusing tightly on the hand-polished wood grain, natural bark fissure, turned solid brass socket, braided textile cord knot, glowing vintage filament, and recessed warm LED channel.",
    profile: "CAMERA ANGLE: Clean architectural side/underside profile view of the EXACT SAME wood branch luminaire, highlighting the silhouette, recessed LED channel underside, cord routing, and overall proportion for product specification sheets."
  };

  const extra = customNotes && customNotes.trim() ? `Additional artisan instructions: ${customNotes.trim()}` : "";

  return [
    "Transform the raw photographed wood branch into a museum-grade luxury architectural lighting piece by KŪDRA & BĒRZS (Riga, Latvia).",
    `Product form: ${mountDesc}.`,
    "CRITICAL FIDELITY: Preserve the EXACT silhouette, forks, knots, bends, and natural organic character of the photographed branch in the reference image. Do NOT replace it with a generic branch.",
    "WOOD POLISHING & QUALITY: Clean, hand-sand, and oil-polish the wood to a rich satin-matte artisanal finish, enhancing fine wood grain, natural cracks, and tactile bark texture while dramatically upgrading image sharpness, dynamic range, and commercial studio lighting quality.",
    bulbLine,
    ledLine,
    cordLine,
    bgLine,
    angleDirectives[angle] || angleDirectives.hero,
    "No text, no watermarks, no logos, no labels, no hands, no people.",
    extra
  ]
    .filter(Boolean)
    .join("\n\n");
}

function stripDataUrl(b64) {
  if (!b64 || typeof b64 !== "string") return "";
  const idx = b64.indexOf("base64,");
  return idx >= 0 ? b64.slice(idx + 7) : b64;
}

async function callGeminiImage(apiKey, model, parts, aspectRatio = "4:3") {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["IMAGE", "TEXT"],
      imageConfig: {
        aspectRatio
      }
    }
  };

  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = data?.error?.message || `Gemini HTTP ${resp.status}`;
    const err = new Error(msg);
    err.status = resp.status;
    throw err;
  }

  const candidates = data?.candidates || [];
  for (const cand of candidates) {
    const cParts = cand?.content?.parts || [];
    for (const p of cParts) {
      const inline = p.inlineData || p.inline_data;
      if (inline?.data) {
        return {
          imageBase64: inline.data,
          mimeType: inline.mimeType || inline.mime_type || "image/png",
          model
        };
      }
    }
  }
  throw new Error("Gemini returned no image output. Try adjusting the photo or lighting options.");
}

function resolveGeminiApiKeys(env = process.env) {
  const raw = [
    env.GEMINI_API_KEY,
    env.GOOGLE_API_KEY,
    env.VITE_GEMINI_API_KEY_3,
    env.VITE_GEMINI_API_KEY_2,
    env.VITE_GEMINI_API_KEY_1
  ];
  const seen = new Set();
  const out = [];
  for (const val of raw) {
    const trimmed = typeof val === "string" ? val.trim() : "";
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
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

  const apiKeys = resolveGeminiApiKeys(process.env);
  if (apiKeys.length === 0) {
    return res.status(503).json({
      error: "GEMINI_API_KEY (or GOOGLE_API_KEY) is not set in Vercel Environment Variables. Add it in Vercel Project Settings → Environment Variables."
    });
  }

  try {
    const {
      imageBase64,
      mimeType = "image/jpeg",
      heroReferenceBase64,
      heroReferenceMimeType = "image/png",
      angle = "hero",
      mount = "ceiling",
      bulbStyle = "st64-amber",
      bulbCount = 3,
      ledLengthCm = 80,
      cordLengthCm = 120,
      backgroundStyle = "white",
      aspectRatio = "4:3",
      customNotes = ""
    } = req.body || {};

    const cleanBranch = stripDataUrl(imageBase64);
    if (!cleanBranch) {
      return res.status(400).json({ error: "Missing branch photo (imageBase64)" });
    }

    const prompt = buildPrompt({
      angle,
      mount,
      bulbStyle,
      bulbCount,
      ledLengthCm,
      cordLengthCm,
      backgroundStyle,
      customNotes
    });

    const parts = [
      { text: prompt },
      {
        inlineData: {
          mimeType,
          data: cleanBranch
        }
      }
    ];

    const cleanHero = stripDataUrl(heroReferenceBase64);
    if (cleanHero && angle !== "hero") {
      parts.push({
        text: "Second reference image is the finalized Hero studio shot of this exact luminaire. Match its exact polished wood tone, antique bulbs, LED strip, and brass hardware from the requested new camera angle:"
      });
      parts.push({
        inlineData: {
          mimeType: heroReferenceMimeType,
          data: cleanHero
        }
      });
    }

    const primaryModel = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
    const models = primaryModel === "gemini-2.5-flash-image"
      ? [primaryModel]
      : [primaryModel, "gemini-2.5-flash-image"];

    let result = null;
    let lastErr = null;
    for (const model of models) {
      for (const apiKey of apiKeys) {
        try {
          result = await callGeminiImage(apiKey, model, parts, aspectRatio);
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (result) break;
    }
    if (!result) throw lastErr || new Error("Image generation failed");

    return res.status(200).json({
      ok: true,
      angle,
      model: result.model,
      mimeType: result.mimeType,
      imageDataUrl: `data:${result.mimeType};base64,${result.imageBase64}`
    });
  } catch (err) {
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
      error: err.message || "Image generation failed"
    });
  }
}
