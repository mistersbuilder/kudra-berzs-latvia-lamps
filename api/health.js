export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-pin");
  if (req.method === "OPTIONS") return res.status(200).end();

  const imageModel = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
  const repoOwner = process.env.GITHUB_OWNER || "mistersbuilder";
  const repoName = process.env.GITHUB_REPO || "kudra-berzs-latvia-lamps";
  const branch = process.env.GITHUB_BRANCH || "main";
  const hasGemini = Boolean(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.VITE_GEMINI_API_KEY_3 ||
      process.env.VITE_GEMINI_API_KEY_2 ||
      process.env.VITE_GEMINI_API_KEY_1
  );
  const hasSupabase = Boolean(
    (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
      (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)
  );

  return res.status(200).json({
    ok: true,
    geminiConfigured: hasGemini,
    githubConfigured: Boolean(process.env.GITHUB_TOKEN),
    supabaseConfigured: hasSupabase,
    supabaseCollection: process.env.SUPABASE_COLLECTION || "kudra-berzs",
    localFsMode: process.env.LOCAL_DEV_FS === "1",
    pinRequired: Boolean(process.env.ADMIN_PIN),
    imageModel,
    repo: `${repoOwner}/${repoName}@${branch}`
  });
}
