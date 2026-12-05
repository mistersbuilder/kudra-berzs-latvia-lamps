export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-pin");
  if (req.method === "OPTIONS") return res.status(200).end();

  const imageModel = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
  const repoOwner = process.env.GITHUB_OWNER || "mistersbuilder";
  const repoName = process.env.GITHUB_REPO || "kudra-berzs-latvia-lamps";
  const branch = process.env.GITHUB_BRANCH || "main";

  return res.status(200).json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    githubConfigured: Boolean(process.env.GITHUB_TOKEN),
    localFsMode: process.env.LOCAL_DEV_FS === "1",
    pinRequired: Boolean(process.env.ADMIN_PIN),
    imageModel,
    repo: `${repoOwner}/${repoName}@${branch}`
  });
}
