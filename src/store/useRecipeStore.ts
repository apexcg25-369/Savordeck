import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ActiveTab, ColorPalette, MealCategory, Recipe, RecipeBook } from '../types/recipe';
import { getCategoryMeta } from '../services/autoCategorizer';
import { STARTER_BOOKS, STARTER_RECIPES } from '../data/starterData';

export interface GroceryItem {
  id: string;
  text: string;
  recipeTitle: string;
  checked: boolean;
}

interface RecipeStoreState {
  theme: 'light' | 'dark';
  palette: ColorPalette;
  isPro: boolean;
  hasCompletedSetup: boolean;
  largeTextMode: boolean;
  activeTab: ActiveTab;
  selectedBookId: string | null;
  selectedRecipeId: string | null;
  books: RecipeBook[];
  recipes: Recipe[];
  groceries: GroceryItem[];

  // UI Actions
  toggleTheme: () => void;
  setPalette: (palette: ColorPalette) => void;
  setProStatus: (isPro: boolean) => void;
  toggleLargeText: () => void;
  setActiveTab: (tab: ActiveTab) => void;
  selectBook: (bookId: string | null) => void;
  selectRecipe: (recipeId: string | null) => void;
  completeQuickSetup: (selectedCategories: MealCategory[]) => void;

  // Book CRUD
  addBook: (book: Omit<RecipeBook, 'id' | 'createdAt'>) => RecipeBook;
  deleteBook: (bookId: string) => void;
  ensureBookForCategory: (category: MealCategory) => RecipeBook;

  // Recipe CRUD
  addRecipe: (recipe: Omit<Recipe, 'id' | 'createdAt'>) => Recipe;
  updateRecipe: (id: string, patch: Partial<Recipe>) => void;
  deleteRecipe: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleRecipeInBook: (recipeId: string, bookId: string) => void;

  // Groceries
  addIngredientsToGroceries: (ingredients: string[], recipeTitle: string) => void;
  toggleGroceryItem: (id: string) => void;
  removeGroceryItem: (id: string) => void;
  clearCheckedGroceries: () => void;

  // Backup
  importBackup: (books: RecipeBook[], recipes: Recipe[]) => void;
}

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const useRecipeStore = create<RecipeStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      palette: 'blue',
      isPro: false,
      hasCompletedSetup: false,
      largeTextMode: false,
      activeTab: 'home',
      selectedBookId: null,
      selectedRecipeId: null,
      books: STARTER_BOOKS,
      recipes: STARTER_RECIPES,
      groceries: [],

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setPalette: (palette) => set({ palette }),
      setProStatus: (isPro) => set({ isPro }),
      toggleLargeText: () => set((s) => ({ largeTextMode: !s.largeTextMode })),
      setActiveTab: (activeTab) => set({ activeTab, selectedRecipeId: null }),
      selectBook: (selectedBookId) => set({ selectedBookId, activeTab: 'books', selectedRecipeId: null }),
      selectRecipe: (selectedRecipeId) => set({ selectedRecipeId }),

      completeQuickSetup: (selectedCategories) => {
        const existing = get().books;
        const nextBooks = [...existing];
        for (const cat of selectedCategories) {
          if (!nextBooks.some((b) => b.autoCategory === cat)) {
            const meta = getCategoryMeta(cat);
            nextBooks.push({
              id: uid('book'),
              name: meta.name,
              emoji: meta.emoji,
              description: meta.description,
              accent: meta.accent,
              autoCategory: cat,
              createdAt: new Date().toISOString(),
            });
          }
        }
        set({ books: nextBooks, hasCompletedSetup: true });
      },

      addBook: (input) => {
        const created: RecipeBook = {
          ...input,
          id: uid('book'),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ books: [created, ...s.books] }));
        return created;
      },

      deleteBook: (bookId) =>
        set((s) => ({
          books: s.books.filter((b) => b.id !== bookId),
          recipes: s.recipes.map((r) => ({ ...r, bookIds: r.bookIds.filter((id) => id !== bookId) })),
          selectedBookId: s.selectedBookId === bookId ? null : s.selectedBookId,
        })),

      ensureBookForCategory: (category) => {
        const existing = get().books.find((b) => b.autoCategory === category);
        if (existing) return existing;
        const meta = getCategoryMeta(category);
        return get().addBook({
          name: meta.name,
          emoji: meta.emoji,
          description: meta.description,
          accent: meta.accent,
          autoCategory: category,
        });
      },

      addRecipe: (input) => {
        const created: Recipe = {
          ...input,
          id: uid('rec'),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ recipes: [created, ...s.recipes] }));
        return created;
      },

      updateRecipe: (id, patch) =>
        set((s) => ({
          recipes: s.recipes.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),

      deleteRecipe: (id) =>
        set((s) => ({
          recipes: s.recipes.filter((r) => r.id !== id),
          selectedRecipeId: s.selectedRecipeId === id ? null : s.selectedRecipeId,
        })),

      toggleFavorite: (id) =>
        set((s) => ({
          recipes: s.recipes.map((r) => (r.id === id ? { ...r, isFavorite: !r.isFavorite } : r)),
        })),

      toggleRecipeInBook: (recipeId, bookId) =>
        set((s) => ({
          recipes: s.recipes.map((r) => {
            if (r.id !== recipeId) return r;
            const exists = r.bookIds.includes(bookId);
            return {
              ...r,
              bookIds: exists ? r.bookIds.filter((b) => b !== bookId) : [...r.bookIds, bookId],
            };
          }),
        })),

      addIngredientsToGroceries: (ingredients, recipeTitle) =>
        set((s) => {
          const existingLower = new Set(s.groceries.map((g) => g.text.toLowerCase()));
          const additions: GroceryItem[] = ingredients
            .filter((line) => line.trim() && !existingLower.has(line.trim().toLowerCase()))
            .map((line) => ({
              id: uid('groc'),
              text: line.trim(),
              recipeTitle,
              checked: false,
            }));
          return { groceries: [...additions, ...s.groceries] };
        }),

      toggleGroceryItem: (id) =>
        set((s) => ({
          groceries: s.groceries.map((g) => (g.id === id ? { ...g, checked: !g.checked } : g)),
        })),

      removeGroceryItem: (id) =>
        set((s) => ({
          groceries: s.groceries.filter((g) => g.id !== id),
        })),

      clearCheckedGroceries: () =>
        set((s) => ({
          groceries: s.groceries.filter((g) => !g.checked),
        })),

      importBackup: (books, recipes) =>
        set({
          books,
          recipes,
          hasCompletedSetup: true,
        }),
    }),
    {
      name: 'savordeck_vault_v1',
    }
  )
);
