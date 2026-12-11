import type { Recipe } from '@/lib/api';

export function recipeId(recipe: Recipe): string {
  return recipe._id || recipe.id || '';
}

function searchableText(recipe: Recipe): string {
  return [
    recipe.title,
    recipe.cuisine,
    recipe.category,
    recipe.dietGoal,
    ...(recipe.detectedItems ?? []),
    ...(recipe.ingredients ?? []).map((ingredient) => ingredient.name),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * Every word typed must appear somewhere in the recipe, so "paneer tikka"
 * matches a recipe that has both words in any order.
 */
export function searchRecipes(recipes: Recipe[], query: string): Recipe[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return recipes;
  return recipes.filter((recipe) => {
    const text = searchableText(recipe);
    return words.every((word) => text.includes(word));
  });
}
