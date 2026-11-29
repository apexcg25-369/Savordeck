import { useState } from 'react';
import { ArrowLeft, Download, Plus, Trash2 } from 'lucide-react';
import type { RecipeBook } from '../types/recipe';
import { useRecipeStore } from '../store/useRecipeStore';
import { exportCookbookToHtml } from '../services/cookbookExporter';
import { RecipeCard } from './RecipeCard';

interface BookshelfViewProps {
  onOpenClipper: () => void;
}

const EMOJI_CHOICES = ['📖', '🍳', '🌮', '🍝', '🍰', '🥗', '🔥', '🍲', '🥞', '🥤', '❤️', '👨‍👩‍👧‍👦'];
const ACCENT_GRADIENTS: Record<RecipeBook['accent'], string> = {
  cyan: 'from-cyan-600 to-sky-700',
  cobalt: 'from-blue-600 to-indigo-700',
  emerald: 'from-emerald-600 to-teal-700',
  amber: 'from-amber-500 to-orange-600',
  rose: 'from-rose-500 to-pink-600',
  violet: 'from-violet-600 to-purple-700',
};

export function BookshelfView({ onOpenClipper }: BookshelfViewProps) {
  const {
    books,
    recipes,
    selectedBookId,
    selectBook,
    selectRecipe,
    toggleFavorite,
    addBook,
    deleteBook,
  } = useRecipeStore();

  const [showNewForm, setShowNewForm] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('📖');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState<RecipeBook['accent']>('cobalt');

  const activeBook = books.find((b) => b.id === selectedBookId) || null;

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addBook({
      name: name.trim(),
      emoji,
      description: description.trim() || 'My custom recipe collection',
      accent,
    });
    setName('');
    setDescription('');
    setShowNewForm(false);
  };

  if (activeBook) {
    const bookRecipes = recipes.filter((r) => r.bookIds.includes(activeBook.id));
    return (
      <div className="space-y-6 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => selectBook(null)}
            className="btn-platinum px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            All Recipe Books
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportCookbookToHtml(activeBook, bookRecipes)}
              className="btn-steel-shimmer px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Printable Book
            </button>
            <button
              type="button"
              onClick={() => deleteBook(activeBook.id)}
              className="btn-platinum px-3.5 py-2.5 rounded-2xl text-rose-500 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete Book
            </button>
          </div>
        </div>

        <div className={`rounded-3xl p-6 sm:p-8 text-white bg-gradient-to-br ${ACCENT_GRADIENTS[activeBook.accent]} shadow-xl`}>
          <div className="text-4xl mb-2">{activeBook.emoji}</div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{activeBook.name}</h1>
          <p className="mt-1 opacity-90">{activeBook.description}</p>
          <div className="mt-3 text-xs font-bold uppercase tracking-wider opacity-85">
            {bookRecipes.length} {bookRecipes.length === 1 ? 'Recipe' : 'Recipes'} &middot; Every card links back to its original post
          </div>
        </div>

        {bookRecipes.length === 0 ? (
          <div className="sculpted-tray rounded-3xl p-10 text-center">
            <p className="text-lg font-bold mb-2">This recipe book is empty</p>
            <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
              Paste a link from Instagram, TikTok, Facebook, or any website to add your first recipe.
            </p>
            <button
              type="button"
              onClick={onOpenClipper}
              className="btn-steel-shimmer px-6 py-3.5 rounded-2xl font-bold text-base cursor-pointer"
            >
              + Save a Recipe Link
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {bookRecipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                onOpen={selectRecipe}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">My Recipe Books</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Auto-organized cookbooks you can share, print, or cook from anytime
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="btn-steel-shimmer px-5 py-3 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Recipe Book
        </button>
      </div>

      {showNewForm && (
        <form onSubmit={handleCreateBook} className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-extrabold text-lg">Create a New Recipe Book</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Book name (e.g. Grandma's Classics)"
              className="px-4 py-3 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description (optional)"
              className="px-4 py-3 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {EMOJI_CHOICES.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center cursor-pointer transition ${
                  emoji === e ? 'bg-sky-500/25 ring-2 ring-sky-500' : 'btn-platinum'
                }`}
              >
                {e}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(ACCENT_GRADIENTS) as RecipeBook['accent'][]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setAccent(key)}
                className={`w-9 h-9 rounded-full bg-gradient-to-br ${ACCENT_GRADIENTS[key]} cursor-pointer ${
                  accent === key ? 'ring-4 ring-sky-400/60 scale-110' : 'opacity-75'
                }`}
                aria-label={key}
              />
            ))}
          </div>

          <div className="flex gap-2.5">
            <button type="submit" className="btn-steel-shimmer px-6 py-3 rounded-2xl font-bold text-sm cursor-pointer">
              Create Book
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="btn-platinum px-5 py-3 rounded-2xl font-bold text-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {books.map((book) => {
          const count = recipes.filter((r) => r.bookIds.includes(book.id)).length;
          return (
            <button
              key={book.id}
              type="button"
              onClick={() => selectBook(book.id)}
              className="sculpted-card rounded-3xl overflow-hidden text-left cursor-pointer group flex flex-col"
            >
              <div className={`p-5 text-white bg-gradient-to-br ${ACCENT_GRADIENTS[book.accent]} flex items-center justify-between`}>
                <span className="text-4xl">{book.emoji}</span>
                <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold">
                  {count} {count === 1 ? 'Recipe' : 'Recipes'}
                </span>
              </div>
              <div className="p-5 flex-1">
                <h3 className="font-extrabold text-lg group-hover:text-sky-500 transition">{book.name}</h3>
                <p className="text-sm mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                  {book.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
