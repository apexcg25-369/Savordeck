export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'youtube'
  | 'pinterest'
  | 'x'
  | 'reddit'
  | 'web';

export type MealCategory =
  | 'Quick Dinners'
  | 'Breakfast & Brunch'
  | 'Desserts & Baking'
  | 'Pasta & Comfort'
  | 'Tacos & Mexican'
  | 'Air Fryer & Grill'
  | 'Soups & Stews'
  | 'Salads & Healthy'
  | 'Snacks & Appetizers'
  | 'Drinks & Smoothies';

export interface Recipe {
  id: string;
  title: string;
  sourceUrl: string;
  platform: SocialPlatform;
  creator: string;
  creatorAvatarUrl?: string;
  sourceSite: string;
  imageUrl: string;
  description: string;
  category: MealCategory;
  bookIds: string[];
  prepTime: string;
  cookTime: string;
  totalTime: string;
  servings: string;
  ingredients: string[];
  steps: string[];
  notes: string;
  tags: string[];
  isFavorite: boolean;
  createdAt: string;
}

export interface RecipeBook {
  id: string;
  name: string;
  emoji: string;
  description: string;
  accent: 'cyan' | 'cobalt' | 'emerald' | 'amber' | 'rose' | 'violet';
  autoCategory?: MealCategory;
  createdAt: string;
}

export interface ExtractedRecipePayload {
  sourceUrl: string;
  platform: SocialPlatform;
  title: string;
  description: string;
  imageUrl: string;
  creator: string;
  creatorAvatarUrl?: string;
  sourceSite: string;
  prepTime: string;
  cookTime: string;
  totalTime: string;
  servings: string;
  ingredients: string[];
  steps: string[];
  tags: string[];
  extractionMethod: 'oembed' | 'schema-recipe' | 'opengraph' | 'apify-social' | 'fallback';
  needsCaptionPaste: boolean;
}

export type ActiveTab = 'home' | 'books' | 'groceries' | 'settings';

export type ColorPalette = 'blue' | 'pink' | 'green' | 'purple' | 'sunset' | 'gold';
