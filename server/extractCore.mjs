/**
 * SavorDeck Live Recipe & Social Link Extractor
 * Zero external npm dependencies — runs on Node 20+ (local server & Netlify Functions).
 */
import { checkApifySocialRun, startApifySocialRun } from './apifySocial.mjs';
import { parseRecipeCaptionWithGemini } from './geminiCaption.mjs';

const FETCH_TIMEOUT_MS = 4500;

export function extractUrlFromInput(rawInput = '') {
  const trimmed = String(rawInput).trim();
  const match = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (match) {
    return match[0].replace(/[.,!?;:)\]]+$/, '');
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
}

export function detectPlatform(urlStr) {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('instagram.com') || host === 'instagr.am') return 'instagram';
    if (host.includes('tiktok.com')) return 'tiktok';
    if (host.includes('facebook.com') || host === 'fb.watch' || host === 'fb.com') return 'facebook';
    if (host.includes('youtube.com') || host === 'youtu.be') return 'youtube';
    if (host.includes('pinterest.com') || host === 'pin.it') return 'pinterest';
    if (host.includes('twitter.com') || host === 'x.com') return 'x';
    if (host.includes('reddit.com') || host === 'redd.it') return 'reddit';
    return 'web';
  } catch {
    return 'web';
  }
}

export function extractCreatorFromUrl(urlStr, platform) {
  try {
    const u = new URL(urlStr);
    const parts = u.pathname.split('/').filter(Boolean);
    if (platform === 'tiktok') {
      const handle = parts.find((p) => p.startsWith('@'));
      if (handle) return handle;
    }
    if (platform === 'instagram' && parts[0] && !['p', 'reel', 'reels', 'tv', 'stories', 'explore'].includes(parts[0])) {
      return `@${parts[0]}`;
    }
    if (platform === 'facebook' && parts[0] && !['reel', 'watch', 'share', 'photo', 'video', 'groups'].includes(parts[0])) {
      return parts[0];
    }
    if (platform === 'youtube' && parts[0]?.startsWith('@')) {
      return parts[0];
    }
    return u.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

function formatIsoDuration(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return iso;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  if (h && m) return `${h} hr ${m} min`;
  if (h) return `${h} hr`;
  if (m) return `${m} min`;
  return '';
}

function normalizeImage(img) {
  if (!img) return '';
  if (typeof img === 'string') return img;
  if (Array.isArray(img)) return normalizeImage(img[0]);
  if (typeof img === 'object') return img.url || img.contentUrl || '';
  return '';
}

function normalizeAuthor(author) {
  if (!author) return '';
  if (typeof author === 'string') return decodeHtmlEntities(author);
  if (Array.isArray(author)) return normalizeAuthor(author[0]);
  if (typeof author === 'object') return decodeHtmlEntities(author.name || '');
  return '';
}

function normalizeInstructions(instructions) {
  if (!instructions) return [];
  if (typeof instructions === 'string') {
    return instructions
      .split(/\r?\n+/)
      .map((s) => decodeHtmlEntities(s.replace(/^\d+[.)]\s*/, '')))
      .filter((s) => s.length > 3);
  }
  if (!Array.isArray(instructions)) return [];
  const steps = [];
  for (const item of instructions) {
    if (typeof item === 'string') {
      const clean = decodeHtmlEntities(item);
      if (clean) steps.push(clean);
    } else if (item && typeof item === 'object') {
      if (Array.isArray(item.itemListElement)) {
        for (const sub of item.itemListElement) {
          const text = decodeHtmlEntities(typeof sub === 'string' ? sub : sub?.text || sub?.name || '');
          if (text) steps.push(text);
        }
      } else {
        const text = decodeHtmlEntities(item.text || item.name || '');
        if (text) steps.push(text);
      }
    }
  }
  return steps;
}

function findRecipeNode(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  const type = node['@type'];
  const isRecipe =
    type === 'Recipe' ||
    (Array.isArray(type) && type.some((t) => String(t).toLowerCase() === 'recipe'));
  if (isRecipe) return node;
  if (Array.isArray(node['@graph'])) {
    return findRecipeNode(node['@graph']);
  }
  return null;
}

function extractJsonLdRecipe(html) {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const cleaned = match[1].trim().replace(/^\uFEFF/, '');
      const parsed = JSON.parse(cleaned);
      const recipe = findRecipeNode(parsed);
      if (recipe) return recipe;
    } catch {
      // Ignore malformed JSON-LD blocks and continue scanning
    }
  }
  return null;
}

function getMetaContent(html, attrName, attrValue) {
  const pattern = new RegExp(
    `<meta[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']+)["'][^>]*>|<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    'i'
  );
  const match = html.match(pattern);
  return decodeHtmlEntities(match?.[1] || match?.[2] || '');
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function tryOEmbed(urlStr, platform) {
  let endpoint = '';
  if (platform === 'tiktok') {
    endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(urlStr)}`;
  } else if (platform === 'youtube') {
    endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(urlStr)}&format=json`;
  }
  if (!endpoint) return null;
  try {
    const res = await fetchWithTimeout(endpoint, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: decodeHtmlEntities(data.title || ''),
      creator: decodeHtmlEntities(data.author_name || ''),
      imageUrl: data.thumbnail_url || '',
      sourceSite: data.provider_name || platform,
    };
  } catch {
    return null;
  }
}

export async function extractRecipeFromUrl(rawInput) {
  const sourceUrl = extractUrlFromInput(rawInput);
  if (!sourceUrl) {
    throw new Error('Please paste a valid recipe link from Instagram, TikTok, Facebook, YouTube, or a website.');
  }

  const platform = detectPlatform(sourceUrl);
  const fallbackCreator = extractCreatorFromUrl(sourceUrl, platform);
  const urlHost = new URL(sourceUrl).hostname.replace(/^www\./, '');

  const result = {
    sourceUrl,
    platform,
    title: '',
    description: '',
    imageUrl: '',
    creator: fallbackCreator,
    creatorAvatarUrl: '',
    sourceSite: urlHost,
    prepTime: '',
    cookTime: '',
    totalTime: '',
    servings: '',
    ingredients: [],
    steps: [],
    tags: [],
    extractionMethod: 'fallback',
    needsCaptionPaste: false,
  };

  // 1. Official oEmbed first for TikTok & YouTube (seeds metadata; falls through to Apify if configured)
  if (platform === 'tiktok' || platform === 'youtube') {
    const oembed = await tryOEmbed(sourceUrl, platform);
    if (oembed) {
      result.title = oembed.title || result.title;
      result.creator = oembed.creator || result.creator;
      result.imageUrl = oembed.imageUrl || result.imageUrl;
      result.sourceSite = oembed.sourceSite || result.sourceSite;
      result.extractionMethod = 'oembed';
      result.needsCaptionPaste = true;
      if (!process.env.APIFY_API_TOKEN) {
        return result;
      }
    }
  }

  // 1b. For Instagram/Facebook/TikTok/YouTube, launch Apify async run (~300ms) to pull full caption + ASR transcript
  const isSocialWall =
    platform === 'instagram' || platform === 'facebook' || platform === 'tiktok' || platform === 'youtube';
  if (isSocialWall && process.env.APIFY_API_TOKEN) {
    try {
      const runId = await startApifySocialRun(platform, sourceUrl);
      if (runId) {
        return {
          ...result,
          pendingRunId: runId,
          extractionMethod: 'apify-social',
          needsCaptionPaste: true,
        };
      }
    } catch {
      // Fall through to standard metadata fetch
    }
  }

  // 2. Fetch page HTML for Schema.org JSON-LD Recipe + OpenGraph metadata
  try {
    const response = await fetchWithTimeout(sourceUrl);
    if (response.ok) {
      const html = await response.text();
      const recipe = extractJsonLdRecipe(html);

      if (recipe) {
        result.title = decodeHtmlEntities(recipe.name || '');
        result.description = decodeHtmlEntities(recipe.description || '');
        result.imageUrl = normalizeImage(recipe.image);
        result.creator = normalizeAuthor(recipe.author) || result.creator;
        result.prepTime = formatIsoDuration(recipe.prepTime);
        result.cookTime = formatIsoDuration(recipe.cookTime);
        result.totalTime = formatIsoDuration(recipe.totalTime);
        result.servings = Array.isArray(recipe.recipeYield)
          ? String(recipe.recipeYield[0] || '')
          : String(recipe.recipeYield || '');
        result.ingredients = Array.isArray(recipe.recipeIngredient)
          ? recipe.recipeIngredient.map((i) => decodeHtmlEntities(i)).filter(Boolean)
          : [];
        result.steps = normalizeInstructions(recipe.recipeInstructions);

        const rawTags = []
          .concat(recipe.recipeCategory || [])
          .concat(recipe.recipeCuisine || [])
          .concat(typeof recipe.keywords === 'string' ? recipe.keywords.split(',') : recipe.keywords || []);
        result.tags = [...new Set(rawTags.map((t) => decodeHtmlEntities(t)).filter(Boolean))].slice(0, 8);
        result.extractionMethod = 'schema-recipe';
      }

      // Fill any missing metadata from OpenGraph / HTML <title>
      const ogTitle = getMetaContent(html, 'property', 'og:title') || getMetaContent(html, 'name', 'twitter:title');
      const ogDesc = getMetaContent(html, 'property', 'og:description') || getMetaContent(html, 'name', 'description');
      const ogImg = getMetaContent(html, 'property', 'og:image') || getMetaContent(html, 'name', 'twitter:image');
      const ogSite = getMetaContent(html, 'property', 'og:site_name');
      const titleTag = decodeHtmlEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');

      if (!result.title) result.title = ogTitle || titleTag;
      if (!result.description) result.description = ogDesc;
      if (!result.imageUrl) result.imageUrl = ogImg;
      if (ogSite) result.sourceSite = ogSite;

      if (result.extractionMethod !== 'schema-recipe' && (result.title || result.imageUrl)) {
        result.extractionMethod = 'opengraph';
      }
    }
  } catch {
    // Graceful fallback below — social platforms often block direct server fetches
  }

  // Clean generic login-wall titles from Instagram/Facebook
  if (/^(instagram|log in|login|facebook|tiktok)$/i.test(result.title.trim())) {
    result.title = '';
  }

  if (!result.title) {
    const label = platform === 'web' ? urlHost : platform.charAt(0).toUpperCase() + platform.slice(1);
    result.title = result.creator && result.creator !== urlHost
      ? `Recipe from ${result.creator} (${label})`
      : `Saved Recipe from ${label}`;
  }

  if (result.ingredients.length === 0 && result.steps.length === 0) {
    result.needsCaptionPaste = true;
  }

  return result;
}

function fallbackParseRecipeCaption(caption = '') {
  const normalized = String(caption)
    .replace(/\s+(Ingredients?|Directions?|Instructions?|Steps?|Method|Glaze|Marinade|Sauce)\s*:/gi, '\n$1:\n')
    .replace(/\s+[*•▪︎▫︎▪️]\s+/g, '\n* ');
  const lines = normalized.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const ingredients = [];
  const steps = [];
  let mode = 'auto';
  for (const raw of lines) {
    const clean = raw.replace(/^[*•\-▪︎▫︎▪️]+\s*/, '').trim();
    if (!clean) continue;
    if (/^(ingredients?|what you need|glaze|marinade|sauce)[:\s]*$/i.test(clean)) {
      mode = 'ingredients';
      continue;
    }
    if (/^(directions?|instructions?|steps?|method|how to make|preparation)[:\s]*$/i.test(clean)) {
      mode = 'steps';
      continue;
    }
    if (mode === 'ingredients') ingredients.push(clean);
    else if (mode === 'steps') steps.push(clean.replace(/^\d+[.)]\s*/, ''));
    else if (/^\d+[.)]\s+/.test(clean)) steps.push(clean.replace(/^\d+[.)]\s*/, ''));
  }
  return { ingredients, steps };
}

export async function finalizeRecipeApifyRun(runId, baseResult) {
  const status = await checkApifySocialRun(runId);
  if (!status.done) return { done: false };
  const apifyData = status.item;
  const result = {
    ...baseResult,
    ingredients: Array.isArray(baseResult?.ingredients) ? baseResult.ingredients : [],
    steps: Array.isArray(baseResult?.steps) ? baseResult.steps : [],
  };
  if (apifyData) {
    result.creator = apifyData.creator || result.creator;
    result.creatorAvatarUrl = apifyData.creatorAvatarUrl || result.creatorAvatarUrl || '';
    result.imageUrl = apifyData.imageUrl || result.imageUrl;
    if (apifyData.title) result.title = apifyData.title;
    if (apifyData.caption || apifyData.videoUrl || (apifyData.photos && apifyData.photos.length > 0)) {
      result.description = (apifyData.caption || '').slice(0, 4000);
      result.extractionMethod = 'apify-social';
      try {
        const videoForAi = apifyData.hasTranscript ? '' : apifyData.videoUrl || '';
        const aiParsed = await parseRecipeCaptionWithGemini(
          apifyData.caption || '',
          videoForAi,
          apifyData.photos || []
        );
        if (aiParsed.usedAi) {
          if (aiParsed.title) result.title = aiParsed.title;
          if (aiParsed.summary) result.description = aiParsed.summary;
          if (aiParsed.prepTime) result.prepTime = aiParsed.prepTime;
          if (aiParsed.cookTime) result.cookTime = aiParsed.cookTime;
          if (aiParsed.servings) result.servings = aiParsed.servings;
          if (Array.isArray(aiParsed.ingredients)) result.ingredients = aiParsed.ingredients;
          if (Array.isArray(aiParsed.steps)) result.steps = aiParsed.steps;
        }
      } catch {
        // Caption preserved in description
      }
      if (result.ingredients.length === 0 && result.steps.length === 0 && apifyData.caption) {
        const fb = fallbackParseRecipeCaption(apifyData.caption);
        if (fb.ingredients?.length) result.ingredients = fb.ingredients;
        if (fb.steps?.length) result.steps = fb.steps;
      }
    }
  }
  result.needsCaptionPaste = result.ingredients.length === 0 && result.steps.length === 0;
  delete result.pendingRunId;
  return { done: true, data: result };
}
