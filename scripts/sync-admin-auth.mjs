import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const envPath = path.join(ROOT, ".env");
const outPath = path.join(ROOT, "admin101", "auth-config.json");

function parseEnv(raw) {
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

if (!fs.existsSync(envPath)) {
  console.error("Missing .env file. Copy .env.example to .env and set ADMIN_USERNAME & ADMIN_PASSWORD.");
  process.exit(1);
}

const env = parseEnv(fs.readFileSync(envPath, "utf8"));
const username = (env.ADMIN_USERNAME || "").trim().toLowerCase();
const password = env.ADMIN_PASSWORD || "";
const salt = (env.ADMIN_SALT || "").trim() || crypto.randomBytes(16).toString("hex");
const iterations = 100000;

if (!username || !password) {
  console.error("ADMIN_USERNAME and ADMIN_PASSWORD must be non-empty in .env");
  process.exit(1);
}

const digest = crypto
  .pbkdf2Sync(`${username}:${password}`, salt, iterations, 32, "sha256")
  .toString("hex");

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(
  outPath,
  JSON.stringify(
    {
      algorithm: "PBKDF2-SHA256",
      iterations,
      salt,
      digest,
      updatedAt: new Date().toISOString()
    },
    null,
    2
  ) + "\n",
  "utf8"
);

console.log("Synced salted PBKDF2-SHA256 auth verifier to admin101/auth-config.json (zero plaintext stored).");
