import fs from 'node:fs';
import path from 'node:path';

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

  const prompt = `You are a recipe formatter. Given a social media recipe caption, extract and clean every field from top to bottom.
Return ONLY valid JSON with keys:
- "title": clean dish name (3-8 words, NO clickbait hooks like "WAIT UNTIL YOU TRY THIS" or hashtags)
- "summary": clean 1-2 sentence description (no hashtags)
- "prepTime": string (e.g. "10 min" or "")
- "cookTime": string (e.g. "20 min" or "")
- "servings": string (e.g. "4" or "")
- "ingredients": string[]
- "steps": string[]

CAPTION:
${String(rawText).slice(0, 8000)}`;

  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.8-flash']) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) continue;

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(text);

      return {
        usedAi: true,
        title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : undefined,
        prepTime: typeof parsed.prepTime === 'string' ? parsed.prepTime.trim() : undefined,
        cookTime: typeof parsed.cookTime === 'string' ? parsed.cookTime.trim() : undefined,
        servings: typeof parsed.servings === 'string' ? parsed.servings.trim() : undefined,
        ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients.map(String).filter(Boolean) : [],
        steps: Array.isArray(parsed.steps) ? parsed.steps.map(String).filter(Boolean) : [],
      };
    } catch {
      // try fallback model
    }
  }

  return { usedAi: false, ingredients: [], steps: [] };
}
