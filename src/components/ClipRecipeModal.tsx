import { useEffect, useState } from 'react';
import { BookOpen, Link2, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import type { MealCategory, SocialPlatform } from '../types/recipe';
import { MEAL_CATEGORIES, autoDetectCategory, findMatchingBookId } from '../services/autoCategorizer';
import { PLATFORM_LABELS, fetchExtractedRecipe, parseCaptionWithServerAi } from '../services/recipeParser';
import { useRecipeStore } from '../store/useRecipeStore';

interface ClipRecipeModalProps {
  initialUrl?: string;
  initialCaption?: string;
  startManual?: boolean;
  onClose: () => void;
  onSaved: (recipeId: string) => void;
}

export function ClipRecipeModal({ initialUrl = '', initialCaption = '', startManual = false, onClose, onSaved }: ClipRecipeModalProps) {
  const { books, addRecipe, ensureBookForCategory } = useRecipeStore();

  const [urlInput, setUrlInput] = useState(initialUrl);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [hasExtracted, setHasExtracted] = useState(startManual);
  const [needsCaptionHint, setNeedsCaptionHint] = useState(false);

  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<SocialPlatform>('web');
  const [creator, setCreator] = useState(startManual ? 'My Kitchen' : '');
  const [creatorAvatarUrl, setCreatorAvatarUrl] = useState('');
  const [sourceSite, setSourceSite] = useState(startManual ? 'My Recipe' : '');
  const [sourceUrl, setSourceUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState('');
  const [cookTime, setCookTime] = useState('');
  const [totalTime, setTotalTime] = useState('');
  const [servings, setServings] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [captionPaste, setCaptionPaste] = useState(initialCaption);
  const [parsingCaption, setParsingCaption] = useState(false);
  const [category, setCategory] = useState<MealCategory>('Quick Dinners');
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);
  const [autoMatchedLabel, setAutoMatchedLabel] = useState('');

  const applyAutoCategory = (nextTitle: string, nextDesc: string, nextIngs: string[], nextTags: string[] = []) => {
    const detected = autoDetectCategory({
      title: nextTitle,
      description: nextDesc,
      ingredients: nextIngs,
      tags: nextTags,
    });
    setCategory(detected);
    setAutoMatchedLabel(detected);
    const matchedBook = findMatchingBookId(detected, books);
    if (matchedBook) {
      setSelectedBookIds([matchedBook]);
    }
  };

  const handleExtract = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setError('Paste a link from Instagram, TikTok, Facebook, YouTube, or any recipe website.');
      return;
    }
    setExtracting(true);
    setError('');
    try {
      const data = await fetchExtractedRecipe(target);
      setSourceUrl(data.sourceUrl);
      setPlatform(data.platform);
      setTitle(data.title);
      setCreator(data.creator);
      setCreatorAvatarUrl(data.creatorAvatarUrl || '');
      setSourceSite(data.sourceSite);
      setImageUrl(data.imageUrl);
      setDescription(data.description);
      setPrepTime(data.prepTime);
      setCookTime(data.cookTime);
      setTotalTime(data.totalTime || data.cookTime || data.prepTime);
      setServings(data.servings);
      setIngredientsText(data.ingredients.join('\n'));
      setStepsText(data.steps.join('\n'));
      setNeedsCaptionHint(data.needsCaptionPaste);
      setHasExtracted(true);
      applyAutoCategory(data.title, data.description, data.ingredients, data.tags);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that link.');
    } finally {
      setExtracting(false);
    }
  };

  useEffect(() => {
    if (initialUrl) {
      void handleExtract(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleParseCaption = async () => {
    if (!captionPaste.trim()) return;
    setParsingCaption(true);
    try {
      const parsed = await parseCaptionWithServerAi(captionPaste);
      if (parsed.title && (!title || title.startsWith('Saved Recipe') || title.startsWith('Recipe from'))) {
        setTitle(parsed.title);
      }
      if (parsed.ingredients.length) setIngredientsText(parsed.ingredients.join('\n'));
      if (parsed.steps.length) setStepsText(parsed.steps.join('\n'));
      if (parsed.prepTime) setPrepTime(parsed.prepTime);
      if (parsed.cookTime) setCookTime(parsed.cookTime);
      if (parsed.servings) setServings(parsed.servings);
      applyAutoCategory(parsed.title || title, description, parsed.ingredients);
    } finally {
      setParsingCaption(false);
    }
  };

  const toggleBook = (id: string) => {
    setSelectedBookIds((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  };

  const handleSave = () => {
    const cleanTitle = title.trim() || 'My Saved Recipe';
    const cleanUrl = sourceUrl.trim() || urlInput.trim();
    if (!cleanUrl) {
      setError('Please paste a recipe link first.');
      return;
    }
    let finalBookIds = [...selectedBookIds];
    if (finalBookIds.length === 0) {
      const autoBook = ensureBookForCategory(category);
      finalBookIds = [autoBook.id];
    }

    const ingredients = ingredientsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const steps = stepsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const saved = addRecipe({
      title: cleanTitle,
      sourceUrl: cleanUrl,
      platform,
      creator: creator.trim() || sourceSite || 'My Kitchen',
      creatorAvatarUrl: creatorAvatarUrl.trim() || undefined,
      sourceSite: sourceSite || 'My Recipe',
      imageUrl: imageUrl.trim(),
      description: description.trim(),
      category,
      bookIds: finalBookIds,
      prepTime: prepTime.trim(),
      cookTime: cookTime.trim(),
      totalTime: totalTime.trim(),
      servings: servings.trim(),
      ingredients,
      steps,
      notes: '',
      tags: [category, PLATFORM_LABELS[platform].label],
      isFavorite: false,
    });
    onSaved(saved.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-5">
      <div className="sculpted-tray w-full max-w-2xl rounded-3xl p-5 sm:p-7 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              {startManual ? 'Create Your Own Recipe' : 'Save a Recipe Link'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {startManual
                ? 'Type your own recipe, family favorite, or paste a link below anytime'
                : 'Instagram, TikTok, Facebook, YouTube, Pinterest, or any website'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-platinum w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Giant Link Paste Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
          <div className="relative flex-1">
            <Link2 className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-sky-500" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleExtract()}
              placeholder="Paste Instagram, TikTok, Facebook, or website link..."
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <button
            type="button"
            disabled={extracting}
            onClick={() => void handleExtract()}
            className="btn-steel-shimmer px-6 py-3.5 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {extracting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
            {extracting ? 'Grabbing...' : 'Grab Recipe'}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-sm font-medium">
            {error}
          </div>
        )}

        {hasExtracted && (
          <div className="space-y-4">
            {/* Auto-Categorized Banner */}
            <div className="sculpted-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <span className={`px-2.5 py-1 rounded-full text-xs border ${PLATFORM_LABELS[platform].badgeClass}`}>
                  {PLATFORM_LABELS[platform].label}
                </span>
                <span className="text-emerald-500 inline-flex items-center gap-1">
                  <Sparkles className="w-4 h-4" />
                  Auto-sorted to {autoMatchedLabel}
                </span>
              </div>
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Original link saved permanently
              </span>
            </div>

            {/* Optional Friendly Caption Paster for Social Videos */}
            {needsCaptionHint && (
              <div className="rounded-2xl p-4 bg-sky-500/10 border border-sky-500/25 space-y-2.5">
                <div className="text-sm font-bold text-sky-500">
                  Tip for {PLATFORM_LABELS[platform].label}: Paste the post caption (optional)
                </div>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Social apps often hide ingredient lists behind login. Paste the caption below and tap Auto-Sort — or just save the link now!
                </p>
                <textarea
                  rows={3}
                  value={captionPaste}
                  onChange={(e) => setCaptionPaste(e.target.value)}
                  placeholder="Paste Instagram / TikTok / Facebook caption here..."
                  className="w-full p-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={parsingCaption || !captionPaste.trim()}
                  onClick={() => void handleParseCaption()}
                  className="btn-platinum px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {parsingCaption ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-sky-500" />}
                  Auto-Sort Ingredients &amp; Steps
                </button>
              </div>
            )}

            {/* Recipe Title & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Recipe Name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-base font-semibold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Auto Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MealCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-base font-semibold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  {MEAL_CATEGORIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.emoji} {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Choose Recipe Book(s) */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
                <BookOpen className="w-3.5 h-3.5" />
                Save Into Recipe Book(s)
              </label>
              <div className="flex flex-wrap gap-2">
                {books.map((book) => {
                  const active = selectedBookIds.includes(book.id);
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => toggleBook(book.id)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                          : 'btn-platinum border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      {book.emoji} {book.name}
                    </button>
                  );
                })}
              </div>
              {selectedBookIds.length === 0 && (
                <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Leave unselected and we&apos;ll automatically create a <strong>{category}</strong> cookbook for you.
                </p>
              )}
            </div>

            {/* Ingredients & Steps */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Ingredients (one per line)
                </label>
                <textarea
                  rows={5}
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  placeholder="2 cups flour&#10;1 cup milk..."
                  className="w-full p-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Steps (one per line)
                </label>
                <textarea
                  rows={5}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder="Preheat oven to 350°F&#10;Mix everything..."
                  className="w-full p-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="btn-steel-shimmer w-full py-4 rounded-2xl font-extrabold text-lg cursor-pointer"
            >
              Save to My Recipe Book
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
