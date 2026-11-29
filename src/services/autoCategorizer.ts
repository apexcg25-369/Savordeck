import type { MealCategory, RecipeBook } from '../types/recipe';

export interface CategoryMeta {
  name: MealCategory;
  emoji: string;
  accent: RecipeBook['accent'];
  description: string;
  keywords: string[];
}

export const MEAL_CATEGORIES: CategoryMeta[] = [
  {
    name: 'Breakfast & Brunch',
    emoji: '🥞',
    accent: 'amber',
    description: 'Eggs, pancakes, waffles, oats, and morning favorites',
    keywords: [
      'breakfast', 'brunch', 'pancake', 'waffle', 'omelette', 'omelet', 'egg', 'bacon',
      'french toast', 'oatmeal', 'overnight oats', 'granola', 'bagel', 'muffin', 'hashbrown',
      'frittata', 'quiche', 'scone', 'crepe', 'cinnamon roll', 'shakshuka', 'chia pudding',
    ],
  },
  {
    name: 'Desserts & Baking',
    emoji: '🍰',
    accent: 'rose',
    description: 'Cookies, cakes, brownies, pies, and sweet treats',
    keywords: [
      'dessert', 'cake', 'cookie', 'brownie', 'pie', 'tart', 'cheesecake', 'cupcake',
      'ice cream', 'pudding', 'tiramisu', 'fudge', 'macaron', 'pastry', 'donut', 'doughnut',
      'chocolate', 'caramel', 'frosting', 'bake', 'baking', 'cobbler', 'crumble', 'truffle',
      'banana bread', 'sweet', 'churro', 'flan', 'tres leches',
    ],
  },
  {
    name: 'Tacos & Mexican',
    emoji: '🌮',
    accent: 'amber',
    description: 'Tacos, birria, enchiladas, salsas, and bowls',
    keywords: [
      'taco', 'burrito', 'enchilada', 'quesadilla', 'birria', 'carnitas', 'carne asada',
      'salsa', 'guacamole', 'elote', 'tamale', 'pozole', 'chilaquiles', 'fajita', 'mexican',
      'ceviche', 'tostada', 'aguachile', 'chile verde', 'mole', 'nachos', 'esquites',
    ],
  },
  {
    name: 'Pasta & Comfort',
    emoji: '🍝',
    accent: 'cobalt',
    description: 'Creamy pastas, mac & cheese, ramen, and cozy classics',
    keywords: [
      'pasta', 'spaghetti', 'alfredo', 'lasagna', 'ravioli', 'gnocchi', 'mac and cheese',
      'mac & cheese', 'fettuccine', 'penne', 'rigatoni', 'carbonara', 'bolognese', 'pesto',
      'noodle', 'ramen', 'udon', 'pad thai', 'lo mein', 'risotto', 'casserole', 'pot pie',
    ],
  },
  {
    name: 'Air Fryer & Grill',
    emoji: '🔥',
    accent: 'rose',
    description: 'Crispy air fryer hits, BBQ, smoked meats, and wings',
    keywords: [
      'air fryer', 'air-fryer', 'airfryer', 'grill', 'grilled', 'bbq', 'barbecue', 'smoked',
      'brisket', 'ribs', 'wings', 'crispy', 'steak', 'burger', 'kebab', 'skewer', 'tri-tip',
      'pork belly', 'kabob',
    ],
  },
  {
    name: 'Soups & Stews',
    emoji: '🍲',
    accent: 'cyan',
    description: 'Warm soups, chili, curry, and slow-cooker stews',
    keywords: [
      'soup', 'stew', 'chili', 'chowder', 'bisque', 'broth', 'pho', 'gumbo', 'curry',
      'minestrone', 'crockpot', 'slow cooker', 'braised', 'pot roast', 'congee', 'goulash',
    ],
  },
  {
    name: 'Salads & Healthy',
    emoji: '🥗',
    accent: 'emerald',
    description: 'Fresh salads, protein bowls, and light meal prep',
    keywords: [
      'salad', 'healthy', 'bowl', 'quinoa', 'avocado', 'mediterranean', 'keto', 'low carb',
      'high protein', 'vegan', 'vegetarian', 'meal prep', 'roasted veggies', 'cauliflower',
      'lettuce wrap', 'poke', 'grain bowl', 'cucumber',
    ],
  },
  {
    name: 'Drinks & Smoothies',
    emoji: '🥤',
    accent: 'violet',
    description: 'Iced coffees, smoothies, mocktails, and aguas frescas',
    keywords: [
      'smoothie', 'latte', 'coffee', 'matcha', 'tea', 'cocktail', 'mocktail', 'margarita',
      'lemonade', 'agua fresca', 'horchata', 'shake', 'milkshake', 'boba', 'juice', 'drink',
      'espresso', 'sangria', 'mojito',
    ],
  },
  {
    name: 'Snacks & Appetizers',
    emoji: '🥨',
    accent: 'cyan',
    description: 'Dips, sliders, finger foods, and party bites',
    keywords: [
      'snack', 'appetizer', 'dip', 'hummus', 'bruschetta', 'slider', 'poppers', 'queso',
      'charcuterie', 'meatball', 'spring roll', 'dumpling', 'gyoza', 'empanada', 'crostini',
      'party', 'finger food', 'bite', 'deviled egg',
    ],
  },
  {
    name: 'Quick Dinners',
    emoji: '🍳',
    accent: 'emerald',
    description: 'Fast 20-minute weeknight meals and one-pan winners',
    keywords: [
      'dinner', 'weeknight', 'one pan', 'one-pan', 'sheet pan', 'stir fry', 'stir-fry',
      'chicken', 'salmon', 'shrimp', 'beef', 'pork', 'skillet', 'garlic butter', 'honey garlic',
      'teriyaki', '15 minute', '20 minute', '30 minute', 'easy',
    ],
  },
];

export function autoDetectCategory(input: {
  title?: string;
  description?: string;
  ingredients?: string[];
  tags?: string[];
}): MealCategory {
  const haystack = [
    input.title || '',
    input.title || '', // double-weight title
    input.description || '',
    ...(input.tags || []),
    ...(input.ingredients || []).slice(0, 10),
  ]
    .join(' ')
    .toLowerCase();

  let bestCategory: MealCategory = 'Quick Dinners';
  let bestScore = 0;

  for (const cat of MEAL_CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (haystack.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat.name;
    }
  }

  return bestCategory;
}

export function getCategoryMeta(category: MealCategory): CategoryMeta {
  return MEAL_CATEGORIES.find((c) => c.name === category) || MEAL_CATEGORIES[MEAL_CATEGORIES.length - 1];
}

export function findMatchingBookId(category: MealCategory, books: RecipeBook[]): string | undefined {
  const exact = books.find((b) => b.autoCategory === category);
  if (exact) return exact.id;
  const fuzzy = books.find((b) => b.name.toLowerCase().includes(category.split(' ')[0].toLowerCase()));
  return fuzzy?.id;
}
