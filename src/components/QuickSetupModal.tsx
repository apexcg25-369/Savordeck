import { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { MEAL_CATEGORIES } from '../services/autoCategorizer';
import type { MealCategory } from '../types/recipe';

interface QuickSetupModalProps {
  onComplete: (categories: MealCategory[]) => void;
}

export function QuickSetupModal({ onComplete }: QuickSetupModalProps) {
  const [selected, setSelected] = useState<MealCategory[]>([
    'Quick Dinners',
    'Tacos & Mexican',
    'Pasta & Comfort',
    'Desserts & Baking',
    'Breakfast & Brunch',
  ]);

  const toggle = (cat: MealCategory) => {
    setSelected((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4">
      <div className="sculpted-tray w-full max-w-2xl rounded-3xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/15 text-sky-500 text-xs font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            10-Second Quick Setup
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome to SavorDeck!
          </h1>
          <p className="mt-2 text-base" style={{ color: 'var(--text-secondary)' }}>
            Tap the kinds of food you like to save. We&apos;ll build your recipe books and
            <strong> auto-sort</strong> every link you share from Instagram, TikTok, Facebook, or the web.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-7">
          {MEAL_CATEGORIES.map((cat) => {
            const isPicked = selected.includes(cat.name);
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => toggle(cat.name)}
                className={`sculpted-card relative rounded-2xl p-3.5 text-left cursor-pointer border-2 transition ${
                  isPicked
                    ? 'border-sky-500 ring-2 ring-sky-500/25'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-2xl">{cat.emoji}</span>
                  {isPicked && (
                    <span className="w-6 h-6 rounded-full bg-sky-500 text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="font-bold text-sm leading-snug">{cat.name}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => onComplete(selected)}
            className="btn-steel-shimmer flex-1 py-4 px-6 rounded-2xl font-bold text-base cursor-pointer"
          >
            Build My {selected.length || 4} Recipe Books &rarr;
          </button>
          <button
            type="button"
            onClick={() => onComplete([])}
            className="btn-platinum py-4 px-5 rounded-2xl font-semibold text-sm cursor-pointer"
          >
            Skip for Now
          </button>
        </div>
      </div>
    </div>
  );
}
