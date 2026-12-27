import type { ExtractedRecipePayload, SocialPlatform } from '../types/recipe';
import { getAccessToken } from './supabaseSync';

async function authJsonHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export const PLATFORM_LABELS: Record<SocialPlatform, { label: string; badgeClass: string; short: string }> = {
  instagram: { label: 'Instagram', short: 'IG', badgeClass: 'bg-pink-500/15 text-pink-500 border-pink-500/30' },
  tiktok: { label: 'TikTok', short: 'TT', badgeClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' },
  facebook: { label: 'Facebook', short: 'FB', badgeClass: 'bg-blue-500/15 text-blue-500 border-blue-500/30' },
  youtube: { label: 'YouTube', short: 'YT', badgeClass: 'bg-red-500/15 text-red-500 border-red-500/30' },
  pinterest: { label: 'Pinterest', short: 'PIN', badgeClass: 'bg-rose-500/15 text-rose-500 border-rose-500/30' },
  x: { label: 'X / Twitter', short: 'X', badgeClass: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
  reddit: { label: 'Reddit', short: 'RD', badgeClass: 'bg-orange-500/15 text-orange-500 border-orange-500/30' },
  web: { label: 'Website', short: 'WEB', badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
};

const CLOUD_API_ORIGIN = import.meta.env.VITE_API_BASE_URL || 'https://savordeck-app.netlify.app';

function apiUrl(path: string): string {
  const host = window.location.hostname;
  const isLocalDev = (host === 'localhost' || host === '127.0.0.1') && window.location.port !== '';
  const isRemoteWeb = host !== 'localhost' && host !== '127.0.0.1' && window.location.protocol.startsWith('http');
  return isLocalDev || isRemoteWeb ? path : `${CLOUD_API_ORIGIN}${path}`;
}

const PROXY_CDN_RE = /^https?:\/\/[^/]*(fbcdn\.net|cdninstagram\.com|tiktokcdn\.com|muscdn\.com)/i;

export function resolveDisplayImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (PROXY_CDN_RE.test(url)) {
    return apiUrl(`/api/image-proxy?url=${encodeURIComponent(url)}`);
  }
  return url;
}

export async function fetchExtractedRecipe(rawUrl: string): Promise<ExtractedRecipePayload> {
  const res = await fetch(apiUrl('/api/extract'), {
    method: 'POST',
    headers: await authJsonHeaders(),
    body: JSON.stringify({ url: rawUrl }),
  });
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Extractor server returned an unexpected response. Please try again in a moment.');
  }
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Could not read that link. Double-check the URL and try again.');
  }
  const initial = json.data as ExtractedRecipePayload & { pendingRunId?: string };
  if (!initial.pendingRunId) return initial;

  const runId = initial.pendingRunId;
  for (let i = 0; i < 16; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(apiUrl('/api/extract-status'), {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify({ runId, baseResult: initial }),
    });
    if (pollRes.ok) {
      const pollJson = await pollRes.json();
      if (pollJson.done && pollJson.data) {
        return pollJson.data as ExtractedRecipePayload;
      }
    }
  }
  return initial;
}

export interface ParsedCaptionResult {
  title?: string;
  summary?: string;
  ingredients: string[];
  steps: string[];
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  usedAi: boolean;
}

const MEASUREMENT_RE =
  /^(\d+|½|¼|¾|⅓|⅔|⅛|[-•*▪︎▫︎▪️])\s*|(\b(cup|cups|tbsp|tsp|tablespoon|teaspoon|oz|ounce|lb|lbs|pound|gram|grams|g|kg|ml|liter|clove|cloves|pinch|dash|can|cans|package|slice|slices|bunch|handful)\b)/i;

/**
 * Deterministic zero-API caption parser — works offline for Instagram/TikTok/Facebook captions.
 */
export function parseCaptionOffline(rawText: string): ParsedCaptionResult {
  const normalized = rawText
    .replace(/\s+(Ingredients?|Directions?|Instructions?|Steps?|Method)\s*:/gi, '\n$1:\n')
    .replace(/\s+[*•▪︎▫︎▪️]\s+/g, '\n* ');
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const ingredients: string[] = [];
  const steps: string[] = [];
  let mode: 'auto' | 'ingredients' | 'steps' = 'auto';
  let title: string | undefined;

  for (const rawLine of lines) {
    const clean = rawLine.replace(/^[-•*▪︎▫︎▪️]+\s*/, '').trim();
    const lower = clean.toLowerCase();

    if (/^(ingredients|what you need|you['’]?ll need)[:\s]*$/i.test(lower)) {
      mode = 'ingredients';
      continue;
    }
    if (/^(instructions|directions|steps|method|how to make|preparation)[:\s]*$/i.test(lower)) {
      mode = 'steps';
      continue;
    }

    if (!title && clean.length > 3 && clean.length < 80 && !MEASUREMENT_RE.test(clean) && !/^\d+[.)]/.test(clean)) {
      title = clean.replace(/[:🔥✨🍽️😋]+$/g, '').trim();
      continue;
    }

    if (mode === 'ingredients') {
      ingredients.push(clean);
    } else if (mode === 'steps') {
      steps.push(clean.replace(/^\d+[.)]\s*/, ''));
    } else if (/^\d+[.)]\s+/.test(clean) || clean.length > 85) {
      steps.push(clean.replace(/^\d+[.)]\s*/, ''));
    } else if (MEASUREMENT_RE.test(clean) || clean.length <= 55) {
      ingredients.push(clean);
    } else {
      steps.push(clean);
    }
  }

  return { title, ingredients, steps, usedAi: false };
}

/**
 * Calls our secure server-side /api/parse-caption endpoint (uses server GEMINI_API_KEY — never exposed to browser),
 * with automatic instant offline fallback.
 */
export async function parseCaptionWithServerAi(rawText: string, photos: string[] = []): Promise<ParsedCaptionResult> {
  try {
    const res = await fetch(apiUrl('/api/parse-caption'), {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify({ text: rawText, photos }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.ok && json.data?.usedAi && (json.data.ingredients?.length || json.data.steps?.length)) {
        return json.data as ParsedCaptionResult;
      }
    }
  } catch {
    // Graceful fallback to offline parser
  }
  return parseCaptionOffline(rawText);
}

/**
 * Scales leading numbers/fractions inside an ingredient string (e.g. "2 cups flour" x 2 -> "4 cups flour").
 */
export function scaleIngredientLine(line: string, multiplier: number): string {
  if (multiplier === 1) return line;
  const fractionMap: Record<string, number> = {
    '½': 0.5,
    '¼': 0.25,
    '¾': 0.75,
    '⅓': 1 / 3,
    '⅔': 2 / 3,
    '⅛': 0.125,
  };
  return line.replace(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛])/, (match) => {
    let val = 0;
    if (fractionMap[match]) {
      val = fractionMap[match];
    } else if (match.includes(' ')) {
      const [whole, frac] = match.split(/\s+/);
      const [n, d] = frac.split('/').map(Number);
      val = Number(whole) + (d ? n / d : 0);
    } else if (match.includes('/')) {
      const [n, d] = match.split('/').map(Number);
      val = d ? n / d : 0;
    } else {
      val = Number(match);
    }
    if (!val || Number.isNaN(val)) return match;
    const scaled = val * multiplier;
    const rounded = Math.round(scaled * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
  });
}
