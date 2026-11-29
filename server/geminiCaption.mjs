import fs from 'node:fs';
import path from 'node:path';

/**
 * Loads local .env.local into process.env (server-side ONLY — never exposed to browser).
 */
export function loadLocalEnv(baseDir) {
  for (const fname of ['.env.local', '.env']) {
    const full = path.join(baseDir, fname);
    if (!fs.existsSync(full)) continue;
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

export async function parseRecipeCaptionWithGemini(rawText) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { usedAi: false, reason: 'no-server-key' };
  }

  const prompt = `Extract a clean structured recipe from this social media caption. Return ONLY valid JSON with keys: title (string), prepTime (string), cookTime (string), servings (string), ingredients (string[]), steps (string[]). No markdown code fences.\n\nCAPTION:\n${String(rawText).slice(0, 8000)}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 140)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(text);

  return {
    usedAi: true,
    title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
    prepTime: typeof parsed.prepTime === 'string' ? parsed.prepTime.trim() : undefined,
    cookTime: typeof parsed.cookTime === 'string' ? parsed.cookTime.trim() : undefined,
    servings: typeof parsed.servings === 'string' ? parsed.servings.trim() : undefined,
    ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients.map(String).filter(Boolean) : [],
    steps: Array.isArray(parsed.steps) ? parsed.steps.map(String).filter(Boolean) : [],
  };
}
