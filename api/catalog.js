import fs from "node:fs/promises";
import path from "node:path";
import { fetchSupabaseProducts } from "../supabase-bridge.js";

const OWNER = () => process.env.GITHUB_OWNER || "mistersbuilder";
const REPO = () => process.env.GITHUB_REPO || "kudra-berzs-latvia-lamps";
const BRANCH = () => process.env.GITHUB_BRANCH || "main";

function parseDataUrl(dataUrl) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || "");
  if (!match) return null;
  const mime = match[1];
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  return { mime, ext, base64: match[2] };
}

function slugify(str) {
  return String(str || "piece")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "piece";
}

async function ghFetch(endpoint, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  const resp = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok && resp.status !== 404) {
    throw new Error(data?.message || `GitHub API HTTP ${resp.status}`);
  }
  return { status: resp.status, data };
}

async function ghGetFile(filePath) {
  return ghFetch(
    `/repos/${OWNER()}/${REPO()}/contents/${filePath}?ref=${encodeURIComponent(BRANCH())}`
  );
}

async function ghPutFile(filePath, contentBase64, message) {
  const existing = await ghGetFile(filePath);
  const body = {
    message,
    content: contentBase64,
    branch: BRANCH()
  };
  if (existing.status === 200 && existing.data?.sha) {
    body.sha = existing.data.sha;
  }
  const putRes = await ghFetch(`/repos/${OWNER()}/${REPO()}/contents/${filePath}`, {
    method: "PUT",
    body: JSON.stringify(body)
  });
  return putRes.data;
}

async function readLocalCatalog() {
  const filePath = path.join(process.cwd(), "catalog.json");
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function writeLocalCatalogAndImages(catalog, imageWrites) {
  for (const img of imageWrites) {
    const absPath = path.join(process.cwd(), img.path);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    await fs.writeFile(absPath, Buffer.from(img.base64, "base64"));
  }
  const catPath = path.join(process.cwd(), "catalog.json");
  await fs.writeFile(catPath, JSON.stringify(catalog, null, 2) + "\n", "utf8");
}

async function loadCatalog() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseAnonKey && process.env.CATALOG_SOURCE !== "github") {
    try {
      const sb = await fetchSupabaseProducts({
        supabaseUrl,
        supabaseAnonKey,
        collection: process.env.SUPABASE_COLLECTION || "kudra-berzs",
        allowAllFallback: true
      });
      if (sb.pieces.length > 0) return sb;
    } catch {
      // Fall through cleanly to GitHub / local catalog.json
    }
  }
  if (process.env.GITHUB_TOKEN && process.env.LOCAL_DEV_FS !== "1") {
    const res = await ghGetFile("catalog.json");
    if (res.status === 200 && res.data?.content) {
      const jsonStr = Buffer.from(res.data.content, "base64").toString("utf8");
      return JSON.parse(jsonStr);
    }
  }
  return readLocalCatalog();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-pin");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    try {
      const catalog = await loadCatalog();
      return res.status(200).json(catalog);
    } catch (err) {
      return res.status(500).json({ error: err.message || "Failed to load catalog" });
    }
  }

  if (process.env.ADMIN_PIN && req.headers["x-admin-pin"] !== process.env.ADMIN_PIN) {
    return res.status(401).json({ error: "Invalid or missing Admin PIN" });
  }

  const localFs = process.env.LOCAL_DEV_FS === "1";
  if (!localFs && !process.env.GITHUB_TOKEN) {
    return res.status(503).json({
      error: "GITHUB_TOKEN is not configured in Vercel Environment Variables. Add a GitHub Personal Access Token with repo Contents write access to publish changes live."
    });
  }

  try {
    const catalog = await loadCatalog();
    const pieces = Array.isArray(catalog.pieces) ? [...catalog.pieces] : [];

    if (req.method === "DELETE") {
      const id = req.query?.id || req.body?.id;
      if (!id) return res.status(400).json({ error: "Missing piece id" });
      const filtered = pieces.filter((p) => p.id !== id);
      const nextCatalog = { updatedAt: new Date().toISOString(), pieces: filtered };
      if (localFs) {
        await writeLocalCatalogAndImages(nextCatalog, []);
      } else {
        await ghPutFile(
          "catalog.json",
          Buffer.from(JSON.stringify(nextCatalog, null, 2) + "\n", "utf8").toString("base64"),
          `Studio: remove piece ${id}`
        );
      }
      return res.status(200).json({ ok: true, catalog: nextCatalog, mode: localFs ? "local" : "github" });
    }

    if (req.method === "POST") {
      const { piece, images = [] } = req.body || {};
      if (!piece || !piece.name) {
        return res.status(400).json({ error: "Missing piece payload" });
      }

      const id = piece.id ? slugify(piece.id) : `${slugify(piece.mount || "lamp")}-${Date.now().toString(36)}`;
      const stamp = Date.now().toString(36);
      const imageWrites = [];
      const uploadedByAngle = new Map();

      for (const item of images) {
        if (!item?.dataUrl) continue;
        const parsed = parseDataUrl(item.dataUrl);
        if (!parsed) continue;
        const angleSlug = slugify(item.angle || "view");
        const relPath = `images/studio-${id}-${angleSlug}-${stamp}.${parsed.ext}`;
        imageWrites.push({ path: relPath, base64: parsed.base64 });
        uploadedByAngle.set(item.angle || "hero", {
          angle: item.angle || "hero",
          label: item.label || angleSlug,
          src: relPath
        });
      }

      const mergedGallery = [];
      const incomingGallery = Array.isArray(piece.gallery) ? piece.gallery : [];
      for (const g of incomingGallery) {
        if (g.dataUrl && uploadedByAngle.has(g.angle)) {
          mergedGallery.push(uploadedByAngle.get(g.angle));
        } else if (g.src && !String(g.src).startsWith("data:")) {
          mergedGallery.push({ angle: g.angle || "view", label: g.label || "Studio View", src: g.src });
        }
      }
      for (const [ang, entry] of uploadedByAngle.entries()) {
        if (!mergedGallery.some((m) => m.angle === ang)) {
          mergedGallery.push(entry);
        }
      }

      let primaryImg = piece.img || "";
      if (primaryImg.startsWith("data:")) {
        primaryImg = uploadedByAngle.get("hero")?.src || mergedGallery[0]?.src || "images/branch-ceiling-s-led.jpg";
      } else if (!primaryImg && mergedGallery.length > 0) {
        primaryImg = mergedGallery[0].src;
      }

      const normalizedPiece = {
        ...piece,
        id,
        img: primaryImg,
        gallery: mergedGallery.length > 0 ? mergedGallery : [{ angle: "hero", label: "Studio Front", src: primaryImg }],
        price: Number(piece.price) || 2400,
        bulbCount: Number(piece.bulbCount) || 0,
        ledLengthCm: Number(piece.ledLengthCm) || 0,
        cordLengthCm: Number(piece.cordLengthCm) || 0
      };

      const existingIdx = pieces.findIndex((p) => p.id === id);
      if (existingIdx >= 0) {
        pieces[existingIdx] = normalizedPiece;
      } else {
        pieces.push(normalizedPiece);
      }

      const nextCatalog = { updatedAt: new Date().toISOString(), pieces };

      if (localFs) {
        await writeLocalCatalogAndImages(nextCatalog, imageWrites);
      } else {
        for (const img of imageWrites) {
          await ghPutFile(img.path, img.base64, `Studio: upload ${img.path}`);
        }
        await ghPutFile(
          "catalog.json",
          Buffer.from(JSON.stringify(nextCatalog, null, 2) + "\n", "utf8").toString("base64"),
          `Studio: save piece ${normalizedPiece.name} (${id})`
        );
      }

      return res.status(200).json({
        ok: true,
        piece: normalizedPiece,
        catalog: nextCatalog,
        uploadedImages: imageWrites.map((i) => i.path),
        mode: localFs ? "local" : "github"
      });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to save catalog" });
  }
}
