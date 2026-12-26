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

async function fetchVideoInlinePart(videoUrl) {
  if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) return null;
  try {
    const res = await fetch(videoUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const cl = Number(res.headers.get('content-length') || 0);
    if (cl > 15 * 1024 * 1024) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 15 * 1024 * 1024) return null;
    return { inlineData: { mimeType: 'video/mp4', data: buf.toString('base64') } };
  } catch {
    return null;
  }
}

export async function parseRecipeCaptionWithGemini(rawText, videoUrl = '') {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { usedAi: false, reason: 'no-server-key' };
  }

  const prompt = `You are a recipe formatter. Watch/listen to the attached video (if present) AND read the caption/transcript below. Extract EVERY ingredient and cooking step spoken aloud, shown on screen, or written in the caption.
IMPORTANT QUANTITY RULE:
- Whenever the creator states or writes a quantity (e.g. "2 tbsp olive oil", "1.5 lb chicken"), preserve that exact quantity.
- Whenever the creator mentions an ingredient WITHOUT stating a quantity (e.g. "add garlic and paprika"), include a practical standard culinary estimate clearly tagged "(est.)", such as "2 cloves garlic, minced (est.)" or "1 tsp smoked paprika (est.)" so the recipe is immediately cookable and scalable.
Return ONLY valid JSON with keys:
- "title": clean dish name (3-8 words, NO clickbait hooks or hashtags)
- "summary": clean 1-2 sentence description (no hashtags)
- "prepTime": string (e.g. "10 min" or "")
- "cookTime": string (e.g. "20 min" or "")
- "servings": string (e.g. "4" or "")
- "ingredients": string[]
- "steps": string[]

CAPTION / TRANSCRIPT:
${String(rawText || '').slice(0, 8000)}`;

  const videoPart = await fetchVideoInlinePart(videoUrl);
  const parts = videoPart ? [videoPart, { text: prompt }] : [{ text: prompt }];

  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.8-flash']) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(videoPart ? 28000 : 12000),
        body: JSON.stringify({
          contents: [{ parts }],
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
