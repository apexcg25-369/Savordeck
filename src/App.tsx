import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Heart,
  Home,
  Link2,
  Moon,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useRecipeStore } from './store/useRecipeStore';
import { fetchServerEntitlement, getCurrentUser, getSupabaseClient, isMasterAdminEmail, pullVaultFromCloud, pushVaultToCloud } from './services/supabaseSync';
import { MEAL_CATEGORIES } from './services/autoCategorizer';
import { PLATFORM_LABELS } from './services/recipeParser';
import type { ActiveTab, MealCategory, SocialPlatform } from './types/recipe';
import { QuickSetupModal } from './components/QuickSetupModal';
import { ClipRecipeModal } from './components/ClipRecipeModal';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { PLAN_CONFIG } from './config/plans';
import { RecipeCard } from './components/RecipeCard';
import { RecipeDetailView } from './components/RecipeDetailView';
import { BookshelfView } from './components/BookshelfView';
import { GroceryListView } from './components/GroceryListView';
import { SettingsView } from './components/SettingsView';

export function App() {
  const {
    theme,
    palette,
    isPro,
    largeTextMode,
    hasCompletedSetup,
    activeTab,
    selectedRecipeId,
    books,
    recipes,
    groceries,
    toggleTheme,
    setProStatus,
    setActiveTab,
    selectRecipe,
    toggleFavorite,
    completeQuickSetup,
  } = useRecipeStore();

  const [quickLink, setQuickLink] = useState('');
  const [clipperOpen, setClipperOpen] = useState(false);
  const [clipperManual, setClipperManual] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | null>(null);
  const [clipperInitialUrl, setClipperInitialUrl] = useState('');
  const [clipperInitialCaption, setClipperInitialCaption] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MealCategory | 'ALL' | 'FAVORITES'>('ALL');
  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | 'ALL'>('ALL');
  const [creatorFilter, setCreatorFilter] = useState<string>('ALL');
  const [accountLabel, setAccountLabel] = useState<string>('Sign In');
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [passwordRecoveryPending, setPasswordRecoveryPending] = useState<boolean>(() => {
    const h = window.location.hash || '';
    const q = window.location.search || '';
    return h.includes('type=recovery') || q.includes('type=recovery');
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, selectedRecipeId]);

  useEffect(() => {
    const mergeAndHydrateCloud = async (userId: string) => {
      try {
        const data = await pullVaultFromCloud();
        if (data && data.recipes.length > 0) {
          const state = useRecipeStore.getState();
          const localCustom = state.recipes.filter((r) => !r.id.startsWith('recipe-sample-'));
          if (localCustom.length === 0) {
            state.importBackup(data.books, data.recipes);
          } else {
            const byId = new Map(data.recipes.map((r) => [r.id, r]));
            for (const lr of localCustom) {
              if (!byId.has(lr.id)) byId.set(lr.id, lr);
            }
            const booksById = new Map(data.books.map((b) => [b.id, b]));
            for (const lb of state.books) {
              if (!booksById.has(lb.id)) booksById.set(lb.id, lb);
            }
            state.importBackup(Array.from(booksById.values()), Array.from(byId.values()));
          }
          if (data.palette) state.setPalette(data.palette);
        }
      } catch (err) {
        console.warn('[SavorDeck] Initial cloud pull failed:', err);
      } finally {
        setHydratedUserId(userId);
      }
    };

    const syncAccount = async () => {
      const user = await getCurrentUser();
      setSignedInUserId(user?.id ?? null);
      if (!user) {
        setHydratedUserId(null);
        setAccountLabel('Sign In');
        return;
      }
      if (isMasterAdminEmail(user.email)) {
        setProStatus(true);
        setAccountLabel('Admin');
      } else {
        const ent = await fetchServerEntitlement('/api/entitlement');
        if (ent?.enforced) {
          setProStatus(ent.isPro);
          if (ent.accessTier === 'admin') setAccountLabel('Admin');
          else if (ent.accessTier === 'vip') setAccountLabel('VIP');
          else if (ent.isPro) setAccountLabel('Pro');
          else setAccountLabel(user.email?.split('@')[0] || 'Account');
        } else {
          setAccountLabel(user.email?.split('@')[0] || 'Account');
        }
      }
      await mergeAndHydrateCloud(user.id);
    };
    if (passwordRecoveryPending) {
      setActiveTab('settings');
    }
    void syncAccount();
    const sb = getSupabaseClient();
    const sub = sb?.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryPending(true);
        setActiveTab('settings');
      }
      if (ev === 'SIGNED_IN' && session?.user) {
        setSignedInUserId(session.user.id);
        void mergeAndHydrateCloud(session.user.id);
      }
      if (ev === 'SIGNED_OUT') {
        setSignedInUserId(null);
        setHydratedUserId(null);
      }
      void syncAccount();
    });
    return () => {
      sub?.data.subscription.unsubscribe();
    };
  }, [setProStatus, setActiveTab, passwordRecoveryPending]);

  // Automatic debounced Cloud Sync whenever signed in AND after initial cloud pull completes
  useEffect(() => {
    if (!signedInUserId || hydratedUserId !== signedInUserId) return;
    const timer = window.setTimeout(() => {
      void pushVaultToCloud({ books, recipes, groceries, palette, isPro }).catch((err) => {
        console.warn('[SavorDeck] Auto-sync push failed:', err);
      });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [signedInUserId, hydratedUserId, books, recipes, groceries, palette, isPro]);

  // Sync theme, palette & large text classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('large-text-mode', largeTextMode);
    root.dataset.palette = palette || 'blue';
  }, [theme, palette, largeTextMode]);

  // Handle PWA Web Share Target (/share?url=...&text=...&title=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('url') || '';
    const sharedText = params.get('text') || '';
    if (sharedUrl || sharedText) {
      const urlMatch = (sharedUrl || sharedText).match(/https?:\/\/[^\s]+/i);
      setClipperInitialUrl(urlMatch ? urlMatch[0] : sharedUrl || sharedText);
      setClipperInitialCaption(sharedText);
      setClipperOpen(true);
      window.history.replaceState({}, '', '/');
    }
  }, []);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || null,
    [recipes, selectedRecipeId]
  );

  const creatorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of recipes) {
      const c = (r.creator || r.sourceSite || '').trim();
      if (c) set.add(c);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes.filter((r) => {
      if (categoryFilter === 'FAVORITES' && !r.isFavorite) return false;
      if (categoryFilter !== 'ALL' && categoryFilter !== 'FAVORITES' && r.category !== categoryFilter) return false;
      if (platformFilter !== 'ALL' && r.platform !== platformFilter) return false;
      if (creatorFilter !== 'ALL' && (r.creator || r.sourceSite || '').trim() !== creatorFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.creator.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [recipes, searchQuery, categoryFilter, platformFilter, creatorFilter]);

  const openClipperWithUrl = (url = '', manual = false) => {
    if (!isPro && recipes.length >= PLAN_CONFIG.freeRecipeLimit) {
      setPaywallReason(`You reached the ${PLAN_CONFIG.freeRecipeLimit}-recipe Free limit. Upgrade to Pro for unlimited recipes!`);
      return;
    }
    setClipperManual(manual);
    setClipperInitialUrl(url);
    setClipperInitialCaption('');
    setClipperOpen(true);
  };

  const handleQuickGrab = (e: React.FormEvent) => {
    e.preventDefault();
    openClipperWithUrl(quickLink.trim());
    setQuickLink('');
  };

  const navItems: { id: ActiveTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: 'home', label: 'Recipes', icon: Home, badge: recipes.length },
    { id: 'books', label: 'Books', icon: BookOpen, badge: books.length },
    { id: 'groceries', label: 'Groceries', icon: ShoppingCart, badge: groceries.filter((g) => !g.checked).length || undefined },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className="max-w-6xl mx-auto sculpted-tray rounded-3xl px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              selectRecipe(null);
            }}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img src="/icon.svg" alt="SavorDeck" className="w-9 h-9 rounded-xl shadow-md" />
            <div className="text-left">
              <div className="font-extrabold text-lg leading-none tracking-tight">SavorDeck</div>
              <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Recipe Books From Anywhere
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && !selectedRecipe;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-4 py-2 rounded-2xl text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                    active ? 'btn-steel-shimmer' : 'hover:bg-sky-500/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                  {item.badge !== undefined && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${active ? 'bg-white/25' : 'bg-sky-500/15 text-sky-500'}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                selectRecipe(null);
                setActiveTab('settings');
              }}
              className="btn-platinum px-3 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title="Sign in or manage your account"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{accountLabel}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark theme"
              className="btn-platinum w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            <button
              type="button"
              onClick={() => openClipperWithUrl('', true)}
              className="btn-platinum px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              title="Create your own recipe from scratch"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">My Recipe</span>
            </button>
            <button
              type="button"
              onClick={() => openClipperWithUrl('', false)}
              className="btn-steel-shimmer px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span className="hidden sm:inline">Save Link</span>
              <span className="sm:hidden">Save</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 pt-5 pb-24">
        {selectedRecipe ? (
          <RecipeDetailView recipe={selectedRecipe} onBack={() => selectRecipe(null)} />
        ) : activeTab === 'books' ? (
          <BookshelfView onOpenClipper={() => openClipperWithUrl('')} />
        ) : activeTab === 'groceries' ? (
          <GroceryListView />
        ) : activeTab === 'settings' ? (
          <SettingsView
            forcePasswordReset={passwordRecoveryPending}
            onPasswordResetComplete={() => setPasswordRecoveryPending(false)}
          />
        ) : (
          <div className="space-y-6">
            {/* Hero 1-Tap Paste Bar — Grandma & Kid Friendly */}
            <section className="sculpted-tray rounded-3xl p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    Paste Any Recipe Link — We Organize It Automatically
                  </h1>
                  <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Works with Instagram Reels, TikTok, Facebook, YouTube, Pinterest &amp; any food website — always linked back.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto-Category ON
                </span>
              </div>

              <form onSubmit={handleQuickGrab} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Link2 className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-sky-500" />
                  <input
                    type="text"
                    value={quickLink}
                    onChange={(e) => setQuickLink(e.target.value)}
                    placeholder="Paste link from Instagram, TikTok, Facebook, or website..."
                    className="w-full pl-12 pr-4 py-4 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <button
                  type="submit"
                  className="btn-steel-shimmer px-7 py-4 rounded-2xl font-extrabold text-base cursor-pointer shrink-0"
                >
                  Grab Recipe &rarr;
                </button>
              </form>
            </section>

            {/* Search & Simple Filter Pills */}
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 opacity-60" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by recipe name, ingredient, or creator..."
                    className="w-full pl-11 pr-4 py-3 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>

                <select
                  value={creatorFilter}
                  onChange={(e) => setCreatorFilter(e.target.value)}
                  aria-label="Filter by creator"
                  className="px-4 py-3 rounded-2xl border text-sm font-bold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="ALL">All Creators ({creatorOptions.length})</option>
                  {creatorOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value as SocialPlatform | 'ALL')}
                  aria-label="Filter by source platform"
                  className="px-4 py-3 rounded-2xl border text-sm font-bold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="ALL">All Platforms</option>
                  {(Object.keys(PLATFORM_LABELS) as SocialPlatform[]).map((p) => (
                    <option key={p} value={p}>
                      {PLATFORM_LABELS[p].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 cursor-pointer ${
                    categoryFilter === 'ALL' ? 'btn-steel-shimmer' : 'btn-platinum'
                  }`}
                >
                  All ({recipes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('FAVORITES')}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer ${
                    categoryFilter === 'FAVORITES' ? 'btn-steel-shimmer' : 'btn-platinum'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                  Favorites
                </button>
                {MEAL_CATEGORIES.map((c) => {
                  const count = recipes.filter((r) => r.category === c.name).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setCategoryFilter(c.name)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 cursor-pointer ${
                        categoryFilter === c.name ? 'btn-steel-shimmer' : 'btn-platinum'
                      }`}
                    >
                      {c.emoji} {c.name} ({count})
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recipe Grid */}
            {filteredRecipes.length === 0 ? (
              <div className="sculpted-tray rounded-3xl p-10 text-center">
                <p className="text-lg font-bold mb-2">No matching recipes yet</p>
                <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                  Paste a link above or clear your search filter to see all saved recipes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('ALL');
                    setPlatformFilter('ALL');
                  }}
                  className="btn-platinum px-5 py-3 rounded-2xl font-bold text-sm cursor-pointer"
                >
                  Show All Recipes
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredRecipes.map((recipe) => (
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
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-3 left-3 right-3 z-30 sculpted-tray rounded-3xl px-2 py-2 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id && !selectedRecipe;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl text-xs font-bold cursor-pointer ${
                active ? 'text-sky-500 bg-sky-500/12' : 'opacity-75'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {!hasCompletedSetup && <QuickSetupModal onComplete={completeQuickSetup} />}
      {clipperOpen && (
        <ClipRecipeModal
          initialUrl={clipperInitialUrl}
          initialCaption={clipperInitialCaption}
          startManual={clipperManual}
          onClose={() => setClipperOpen(false)}
          onSaved={(id) => {
            setClipperOpen(false);
            selectRecipe(id);
          }}
        />
      )}
      {paywallReason && (
        <ProUpgradeModal
          reason={paywallReason}
          onClose={() => setPaywallReason(null)}
          onUnlockPreview={() => {
            setProStatus(true);
            setPaywallReason(null);
          }}
        />
      )}
    </div>
  );
}

export default App;
