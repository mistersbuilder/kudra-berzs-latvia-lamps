import http from "node:http";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

// Load .env locally without external dependencies (never overwrites existing env)
try {
  const envFile = path.join(ROOT, ".env");
  if (fsSync.existsSync(envFile)) {
    const raw = fsSync.readFileSync(envFile, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!(k in process.env)) process.env[k] = v;
    }
  }
} catch {}

process.env.LOCAL_DEV_FS = process.env.LOCAL_DEV_FS || "1";

const PORT = Number(process.env.PORT || 4173);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

function wrapRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    if (!res.headersSent) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname.startsWith("/api/")) {
    const name = pathname.slice(5).replace(/[^a-zA-Z0-9_-]/g, "");
    const modPath = path.join(ROOT, "api", `${name}.js`);
    try {
      const mod = await import(`${pathToFileURL(modPath).href}?t=${Date.now()}`);
      req.body = req.method === "GET" || req.method === "HEAD" ? {} : await readBody(req);
      req.query = Object.fromEntries(url.searchParams.entries());
      await mod.default(req, wrapRes(res));
    } catch (err) {
      res.statusCode = err.code === "ERR_MODULE_NOT_FOUND" ? 404 : 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname === "/admin101") {
    res.statusCode = 302;
    res.setHeader("Location", "/admin101/" + (url.search || ""));
    res.end();
    return;
  }

  let rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  if (rel === "admin101/") {
    rel = "admin101/index.html";
  }
  let fullPath = path.join(ROOT, rel);
  try {
    let stat = await fs.stat(fullPath).catch(() => null);
    if (stat && stat.isDirectory()) {
      fullPath = path.join(fullPath, "index.html");
      stat = await fs.stat(fullPath).catch(() => null);
    } else if (!stat && !path.extname(fullPath)) {
      if (rel.startsWith("admin101/")) {
        fullPath = path.join(ROOT, "admin101", "index.html");
      } else {
        fullPath += ".html";
      }
      stat = await fs.stat(fullPath).catch(() => null);
    }
    if (!stat || stat.isDirectory()) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
    const data = await fs.readFile(fullPath);
    res.end(data);
  } catch (err) {
    res.statusCode = 500;
    res.end(err.message);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`KŪDRA & BĒRZS Studio running at http://127.0.0.1:${PORT}`);
  console.log(`  Storefront: http://127.0.0.1:${PORT}/`);
  console.log(`  Admin Panel: http://127.0.0.1:${PORT}/admin101`);
});
