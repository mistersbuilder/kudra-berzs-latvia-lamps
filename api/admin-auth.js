import crypto from "node:crypto";

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(username, secret) {
  const payload = Buffer.from(
    JSON.stringify({ u: username, iat: Date.now(), exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();

  const expectedUser = (process.env.ADMIN_USERNAME || "").trim().toLowerCase();
  const expectedPass = process.env.ADMIN_PASSWORD || "";
  const secret = process.env.ADMIN_AUTH_SECRET || "kudra-local-dev-secret";

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      serverAuthConfigured: Boolean(expectedUser && expectedPass)
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!expectedUser || !expectedPass) {
    return res.status(503).json({
      error: "Server ADMIN_USERNAME / ADMIN_PASSWORD not configured in environment."
    });
  }

  const body = req.body || {};
  const inputUser = String(body.username || "").trim().toLowerCase();
  const inputPass = String(body.password || "");

  if (!safeEqual(inputUser, expectedUser) || !safeEqual(inputPass, expectedPass)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = signToken(expectedUser, secret);
  return res.status(200).json({
    ok: true,
    user: {
      email: expectedUser,
      name: "Atelier",
      surname: "Director",
      role: "Super Admin"
    },
    token
  });
}
