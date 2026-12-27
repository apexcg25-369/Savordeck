import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  Check,
  ChefHat,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { Recipe } from '../types/recipe';
import { PLATFORM_LABELS, parseCaptionWithServerAi, resolveDisplayImageUrl, scaleIngredientLine } from '../services/recipeParser';
import { downloadRecipeIcs, openRecipeInGoogleCalendar } from '../services/calendarExport';
import { autoDetectCategory, getCategoryMeta } from '../services/autoCategorizer';
import { useRecipeStore } from '../store/useRecipeStore';

interface RecipeDetailViewProps {
  recipe: Recipe;
  onBack: () => void;
}

const SCALES = [0.5, 1, 2, 3];

export function RecipeDetailView({ recipe, onBack }: RecipeDetailViewProps) {
  const {
    books,
    toggleFavorite,
    toggleRecipeInBook,
    deleteRecipe,
    addIngredientsToGroceries,
    updateRecipe,
  } = useRecipeStore();

  const [scale, setScale] = useState(1);
  const [cookMode, setCookMode] = useState(false);
  const [checkedIngs, setCheckedIngs] = useState<Record<number, boolean>>({});
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [addedToCart, setAddedToCart] = useState(false);
  const [notes, setNotes] = useState(recipe.notes || '');
  const [polishing, setPolishing] = useState(false);
  const [polishMsg, setPolishMsg] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const displayImg = !imgFailed ? resolveDisplayImageUrl(recipe.imageUrl) : undefined;

  const handlePolishWithAi = async () => {
    const sourceText = [recipe.title, recipe.description].filter(Boolean).join('\n\n');
    if (!sourceText.trim()) return;
    setPolishing(true);
    setPolishMsg('');
    try {
      const result = await parseCaptionWithServerAi(sourceText, recipe.imageUrl ? [recipe.imageUrl] : []);
      if (result.usedAi) {
        const nextTitle = result.title || recipe.title;
        const nextDesc = result.summary || recipe.description;
        const nextIngs = result.ingredients.length ? result.ingredients : recipe.ingredients;
        const nextSteps = result.steps.length ? result.steps : recipe.steps;
        updateRecipe(recipe.id, {
          title: nextTitle,
          description: nextDesc,
          prepTime: result.prepTime || recipe.prepTime,
          cookTime: result.cookTime || recipe.cookTime,
          servings: result.servings || recipe.servings,
          ingredients: nextIngs,
          steps: nextSteps,
          category: autoDetectCategory({
            title: nextTitle,
            description: nextDesc,
            ingredients: nextIngs,
          }),
        });
        setPolishMsg('Polished!');
      } else {
        setPolishMsg('AI unavailable');
      }
    } finally {
      setPolishing(false);
      setTimeout(() => setPolishMsg(''), 2500);
    }
  };

  const plat = PLATFORM_LABELS[recipe.platform];
  const catMeta = getCategoryMeta(recipe.category);

  const handleAddGroceries = () => {
    const scaled = recipe.ingredients.map((line) => scaleIngredientLine(line, scale));
    addIngredientsToGroceries(scaled, recipe.title);
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2200);
  };

  const handleDelete = () => {
    deleteRecipe(recipe.id);
    onBack();
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="btn-platinum px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openRecipeInGoogleCalendar(recipe)}
            className="btn-platinum px-3.5 py-2.5 rounded-2xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            title="Schedule this meal in Google Calendar"
          >
            <CalendarPlus className="w-4 h-4 text-sky-500" />
            Google Cal
          </button>
          <button
            type="button"
            onClick={() => downloadRecipeIcs(recipe)}
            className="btn-platinum px-3.5 py-2.5 rounded-2xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            title="Download .ics for iPhone, Apple Calendar, or Outlook"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            iPhone / .ics
          </button>
          <button
            type="button"
            onClick={handlePolishWithAi}
            disabled={polishing}
            className="btn-steel-shimmer px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {polishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {polishing ? 'Polishing...' : polishMsg || 'Polish With AI'}
          </button>

          <button
            type="button"
            onClick={() => setCookMode((v) => !v)}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition ${
              cookMode ? 'btn-steel-shimmer' : 'btn-platinum'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            {cookMode ? 'Big Cook Mode: ON' : 'Big Cook Mode'}
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(recipe.id)}
            aria-label="Favorite"
            className="btn-platinum w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <Heart className={`w-5 h-5 ${recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleDelete}
            aria-label="Delete recipe"
            className="btn-platinum w-11 h-11 rounded-2xl flex items-center justify-center text-rose-500 cursor-pointer"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Hero Card with Permanent Link Back */}
      <section className="sculpted-tray rounded-3xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-5">
          <div className="md:col-span-2 h-56 md:h-auto min-h-[220px] bg-slate-900 relative">
            {displayImg ? (
              <img
                src={displayImg}
                alt={recipe.title}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-sky-900 to-slate-950 text-white">
                <span className="text-6xl mb-2">{catMeta.emoji}</span>
                <span className="text-sm font-bold opacity-80">{plat.label}</span>
              </div>
            )}
          </div>

          <div className="md:col-span-3 p-5 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${plat.badgeClass}`}>
                  {plat.label}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-500/12 text-sky-500">
                  {catMeta.emoji} {recipe.category}
                </span>
              </div>

              <h1 className={`font-extrabold tracking-tight ${cookMode ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
                {recipe.title}
              </h1>

              <p className="mt-1.5 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                By <strong>{recipe.creator || recipe.sourceSite}</strong>
              </p>

              {recipe.description && (
                <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {recipe.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 mt-4 text-sm font-semibold">
                {recipe.totalTime && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-sky-500" />
                    {recipe.totalTime}
                  </span>
                )}
                {recipe.servings && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-500" />
                    Serves {recipe.servings}
                  </span>
                )}
              </div>
            </div>

            {/* Prominent Permanent Link Back to Original Post */}
            <div className="pt-3 border-t flex flex-wrap gap-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-steel-shimmer flex-1 min-w-[200px] py-3.5 px-5 rounded-2xl font-bold text-base inline-flex items-center justify-center gap-2"
              >
                Open Original {plat.label} Recipe
                <ExternalLink className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={handleAddGroceries}
                disabled={recipe.ingredients.length === 0}
                className="btn-platinum py-3.5 px-5 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {addedToCart ? <Check className="w-4 h-4 text-emerald-500" /> : <ShoppingCart className="w-4 h-4 text-sky-500" />}
                {addedToCart ? 'Added to Groceries!' : 'Add to Groceries'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Cookbook Assignment Bar */}
      <section className="sculpted-tray rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-secondary)' }}>
          <BookOpen className="w-4 h-4 text-sky-500" />
          In Your Recipe Books (tap to add or remove)
        </div>
        <div className="flex flex-wrap gap-2">
          {books.map((book) => {
            const active = recipe.bookIds.includes(book.id);
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => toggleRecipeInBook(recipe.id, book.id)}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                  active ? 'bg-sky-500 text-white border-sky-500' : 'btn-platinum border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                {book.emoji} {book.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Ingredients & Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Ingredients */}
        <section className="lg:col-span-2 sculpted-tray rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className={`font-extrabold ${cookMode ? 'text-2xl' : 'text-xl'}`}>Ingredients</h2>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-500/10">
              {SCALES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                    scale === s ? 'bg-sky-500 text-white' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          {recipe.ingredients.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              No ingredient lines saved yet — tap <strong>Open Original {plat.label} Recipe</strong> above to view the full video or post.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {recipe.ingredients.map((item, idx) => {
                const done = !!checkedIngs[idx];
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => setCheckedIngs((p) => ({ ...p, [idx]: !p[idx] }))}
                      className={`w-full text-left flex items-start gap-3 p-3 rounded-2xl transition cursor-pointer ${
                        done ? 'opacity-50 line-through' : 'sculpted-card'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                          done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-sky-500/50'
                        }`}
                      >
                        {done && <Check className="w-4 h-4 stroke-[3]" />}
                      </span>
                      <span className={cookMode ? 'text-lg font-medium' : 'text-base'}>
                        {scaleIngredientLine(item, scale)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Directions */}
        <section className="lg:col-span-3 sculpted-tray rounded-3xl p-5 sm:p-6">
          <h2 className={`font-extrabold mb-4 ${cookMode ? 'text-2xl' : 'text-xl'}`}>Directions</h2>
          {recipe.steps.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Tap <strong>Open Original {plat.label} Recipe</strong> above to watch the step-by-step video or read the post.
            </p>
          ) : (
            <ol className="space-y-3">
              {recipe.steps.map((step, idx) => {
                const done = !!checkedSteps[idx];
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => setCheckedSteps((p) => ({ ...p, [idx]: !p[idx] }))}
                      className={`w-full text-left flex items-start gap-3.5 p-4 rounded-2xl transition cursor-pointer ${
                        done ? 'opacity-50 line-through' : 'sculpted-card'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl font-extrabold text-sm flex items-center justify-center shrink-0 ${
                          done ? 'bg-emerald-500 text-white' : 'bg-sky-500/15 text-sky-500'
                        }`}
                      >
                        {done ? <Check className="w-4 h-4" /> : idx + 1}
                      </span>
                      <span className={`leading-relaxed ${cookMode ? 'text-xl font-medium' : 'text-base'}`}>
                        {step}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Personal Kitchen Notes */}
          <div className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
              My Family Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                updateRecipe(recipe.id, { notes: e.target.value });
              }}
              placeholder="Add your tweaks (e.g. 'Use half the salt', 'Kids loved this!')..."
              className="w-full p-3.5 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
