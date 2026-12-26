import { useState } from 'react';
import { Clock, ExternalLink, Heart, Users } from 'lucide-react';
import type { Recipe } from '../types/recipe';
import { PLATFORM_LABELS, resolveDisplayImageUrl } from '../services/recipeParser';
import { getCategoryMeta } from '../services/autoCategorizer';

interface RecipeCardProps {
  recipe: Recipe;
  onOpen: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

export function RecipeCard({ recipe, onOpen, onToggleFavorite }: RecipeCardProps) {
  const plat = PLATFORM_LABELS[recipe.platform];
  const catMeta = getCategoryMeta(recipe.category);
  const [imgFailed, setImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const displayImg = !imgFailed ? resolveDisplayImageUrl(recipe.imageUrl) : undefined;
  const displayAvatar = !avatarFailed ? resolveDisplayImageUrl(recipe.creatorAvatarUrl) : undefined;
  const creatorLabel = recipe.creator || recipe.sourceSite || 'My Recipe';
  const creatorInitial = creatorLabel.replace(/^@/, '').charAt(0).toUpperCase() || 'R';

  return (
    <article
      onClick={() => onOpen(recipe.id)}
      className="sculpted-card rounded-3xl overflow-hidden cursor-pointer flex flex-col group"
    >
      <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-slate-800/30">
        {displayImg ? (
          <img
            src={displayImg}
            alt={recipe.title}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-sky-900 to-slate-900 text-white">
            <span className="text-5xl mb-1">{catMeta.emoji}</span>
            <span className="text-xs font-semibold opacity-75">{plat.label}</span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold backdrop-blur-md border ${plat.badgeClass} bg-slate-950/65`}
          >
            {plat.label}
          </span>
        </div>

        <button
          type="button"
          aria-label="Favorite recipe"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(recipe.id);
          }}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-950/55 backdrop-blur-md flex items-center justify-center text-white hover:scale-110 transition cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center gap-1.5 text-xs font-semibold mb-1.5" style={{ color: 'var(--accent-primary)' }}>
          <span>{catMeta.emoji}</span>
          <span>{recipe.category}</span>
        </div>

        <h3 className="font-bold text-base sm:text-lg leading-snug line-clamp-2 mb-1.5">
          {recipe.title}
        </h3>

        <div className="flex items-center gap-2 mb-3">
          {displayAvatar ? (
            <img
              src={displayAvatar}
              alt={creatorLabel}
              onError={() => setAvatarFailed(true)}
              className="w-6 h-6 rounded-full object-cover border border-sky-500/30 shrink-0"
              loading="lazy"
            />
          ) : (
            <span className="w-6 h-6 rounded-full bg-sky-500/15 text-sky-500 text-[11px] font-extrabold flex items-center justify-center shrink-0">
              {creatorInitial}
            </span>
          )}
          <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
            {creatorLabel}
          </p>
        </div>

        <div className="mt-auto pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-3 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            {recipe.totalTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {recipe.totalTime}
              </span>
            )}
            {recipe.servings && (
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {recipe.servings}
              </span>
            )}
          </div>

          <a
            href={recipe.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-sky-500/12 text-sky-500 hover:bg-sky-500/20 transition"
          >
            Original
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </article>
  );
}
