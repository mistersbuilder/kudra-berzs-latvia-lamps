import test from "node:test";
import assert from "node:assert/strict";
import { mapSupabaseProductToPiece, fetchSupabaseProducts } from "../supabase-bridge.js";
import generateLampHandler from "../api/generate-lamp.js";
import healthHandler from "../api/health.js";
import catalogHandler from "../api/catalog.js";

function mockRes() {
  const out = { statusCode: 200, body: null, headers: {} };
  return {
    out,
    setHeader(k, v) {
      out.headers[k] = v;
    },
    status(code) {
      out.statusCode = code;
      return this;
    },
    json(payload) {
      out.body = payload;
      return this;
    },
    end() {
      return this;
    }
  };
}

test("supabase-bridge maps Sundun-ecom public.products row with multi-angle gallery into KŪDRA & BĒRZS piece", () => {
  const row = {
    id: "uuid-123",
    slug: "vidzeme-canopy-iii",
    name: "Vidzeme Mystery Canopy · III",
    collection: "kudra-berzs",
    material: "3,200-Yr Bog Oak & Silver Birch",
    price: 8900,
    sku: "MF-2026-03",
    stock_status: "in_stock",
    description: ["Flagship 165 cm forest canopy.", "Curator Review: Hand-polished oak."],
    details: [
      { label: "Mount", value: "ceiling" },
      { label: "Scale", value: "SCALE XL · 165 CM" },
      { label: "Edition", value: "1 OF 1 · LOT III / IX" },
      { label: "Forest Origin", value: "Vidzeme Sanctuary (50 km NE of Riga)" },
      { label: "Lighting", value: "2700K LED Halo + 5× Edison" },
      { label: "Bulbs", value: "5× ST64 Amber" },
      { label: "LED Strip", value: "160 cm" },
      { label: "Suspension Cord", value: "180 cm" }
    ],
    images: [
      "https://example.supabase.co/storage/v1/object/public/design-images/items/hero.png",
      "https://example.supabase.co/storage/v1/object/public/design-images/items/3q.png",
      "https://example.supabase.co/storage/v1/object/public/design-images/items/detail.png"
    ],
    tags: ["kudra-berzs", "ceiling", "size-xl"]
  };

  const piece = mapSupabaseProductToPiece(row, 2);
  assert.equal(piece.id, "vidzeme-canopy-iii");
  assert.equal(piece.mount, "ceiling");
  assert.equal(piece.size, "xl");
  assert.equal(piece.price, 8900);
  assert.equal(piece.serial, "#MF-2026-03");
  assert.equal(piece.bulbCount, 5);
  assert.equal(piece.ledLengthCm, 160);
  assert.equal(piece.cordLengthCm, 180);
  assert.equal(piece.gallery.length, 3);
  assert.equal(piece.gallery[0].angle, "hero");
  assert.equal(piece.gallery[1].angle, "three-quarter");
  assert.equal(piece.gallery[2].angle, "detail");
});

test("fetchSupabaseProducts queries published products and falls back to all published products if collection is empty", async () => {
  const urls = [];
  const fakeFetch = async (url) => {
    urls.push(url);
    if (url.includes("collection=eq.kudra-berzs")) {
      return { ok: true, status: 200, json: async () => [] };
    }
    return {
      ok: true,
      status: 200,
      json: async () => [
        {
          id: "p1",
          slug: "chest-lamp-1",
          name: "Atelier Piece I",
          price: 3200,
          images: ["https://cdn.example/p1.png"],
          details: [{ label: "Mount", value: "wall" }],
          tags: ["wall", "size-m"]
        }
      ]
    };
  };

  const result = await fetchSupabaseProducts({
    supabaseUrl: "https://demo.supabase.co",
    supabaseAnonKey: "anon-key",
    collection: "kudra-berzs",
    allowAllFallback: true,
    fetchImpl: fakeFetch
  });

  assert.equal(result.source, "supabase");
  assert.equal(result.pieces.length, 1);
  assert.equal(result.pieces[0].mount, "wall");
  assert.equal(urls.length, 2);
});

test("api/generate-lamp.js resolves GOOGLE_API_KEY, sends Hero reference on secondary angles, and falls back to gemini-2.5-flash-image", async () => {
  const origFetch = globalThis.fetch;
  const origGemini = process.env.GEMINI_API_KEY;
  const origGoogle = process.env.GOOGLE_API_KEY;
  delete process.env.GEMINI_API_KEY;
  process.env.GOOGLE_API_KEY = "test-google-key";

  const seenBodies = [];
  const seenUrls = [];
  globalThis.fetch = async (url, init) => {
    seenUrls.push(url);
    seenBodies.push(JSON.parse(init.body));
    if (url.includes("gemini-3.1-flash-image-preview")) {
      return { ok: false, status: 429, json: async () => ({ error: { message: "Rate limited" } }) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ inlineData: { mimeType: "image/png", data: "SU1BR0VPVVQ=" } }]
            }
          }
        ]
      })
    };
  };

  try {
    const res = mockRes();
    await generateLampHandler(
      {
        method: "POST",
        headers: {},
        body: {
          imageBase64: "data:image/jpeg;base64,BRANCH123",
          heroReferenceBase64: "data:image/png;base64,HERO456",
          angle: "three-quarter",
          mount: "ceiling",
          bulbStyle: "st64-amber",
          bulbCount: 3,
          ledLengthCm: 80,
          cordLengthCm: 150,
          backgroundStyle: "white"
        }
      },
      res
    );

    assert.equal(res.out.statusCode, 200);
    assert.equal(res.out.body.ok, true);
    assert.equal(res.out.body.model, "gemini-2.5-flash-image");
    assert.equal(res.out.body.imageDataUrl, "data:image/png;base64,SU1BR0VPVVQ=");
    assert.ok(seenUrls[0].includes("gemini-3.1-flash-image-preview"));
    assert.ok(seenUrls[1].includes("gemini-2.5-flash-image"));
    // Verify both branch photo AND Hero reference image were passed to Gemini
    const parts = seenBodies[0].contents[0].parts;
    const inlineParts = parts.filter((p) => p.inlineData);
    assert.equal(inlineParts.length, 2);
    assert.equal(inlineParts[0].inlineData.data, "BRANCH123");
    assert.equal(inlineParts[1].inlineData.data, "HERO456");
  } finally {
    globalThis.fetch = origFetch;
    if (origGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origGemini;
    if (origGoogle === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = origGoogle;
  }
});

test("api/health.js reports Gemini + Supabase configuration accurately", async () => {
  const prevSbUrl = process.env.SUPABASE_URL;
  const prevSbKey = process.env.SUPABASE_ANON_KEY;
  const prevGem = process.env.GOOGLE_API_KEY;
  process.env.SUPABASE_URL = "https://demo.supabase.co";
  process.env.SUPABASE_ANON_KEY = "demo-anon";
  process.env.GOOGLE_API_KEY = "demo-google-key";

  try {
    const res = mockRes();
    await healthHandler({ method: "GET", headers: {} }, res);
    assert.equal(res.out.statusCode, 200);
    assert.equal(res.out.body.geminiConfigured, true);
    assert.equal(res.out.body.supabaseConfigured, true);
    assert.equal(res.out.body.supabaseCollection, "kudra-berzs");
  } finally {
    if (prevSbUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevSbUrl;
    if (prevSbKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = prevSbKey;
    if (prevGem === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = prevGem;
  }
});

test("api/catalog.js GET returns live Supabase products when configured, else falls back to catalog.json", async () => {
  const origFetch = globalThis.fetch;
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = "https://demo.supabase.co";
  process.env.SUPABASE_ANON_KEY = "demo-anon";

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => [
      {
        id: "sb-1",
        slug: "gauja-arch-ii",
        name: "Gauja Ravine Arch · II",
        price: 4200,
        images: ["https://demo.supabase.co/storage/v1/object/public/design-images/items/gauja.png"],
        details: [{ label: "Mount", value: "ceiling" }],
        tags: ["kudra-berzs", "ceiling", "size-m"]
      }
    ]
  });

  try {
    const res = mockRes();
    await catalogHandler({ method: "GET", headers: {} }, res);
    assert.equal(res.out.statusCode, 200);
    assert.equal(res.out.body.source, "supabase");
    assert.equal(res.out.body.pieces.length, 1);
    assert.equal(res.out.body.pieces[0].name, "Gauja Ravine Arch · II");
  } finally {
    globalThis.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = prevKey;
  }
});
