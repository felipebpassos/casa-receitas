/**
 * Categorias do catálogo de ingredientes: as seções da despensa, nesta ordem.
 * Mesma lista do check em supabase/migrations/20261203180700_ingredient_category_basics.sql e de scripts/build-catalog.mjs.
 */
export const INGREDIENT_CATEGORIES = ['produce', 'proteins', 'grains', 'dairy', 'sauces', 'sweets', 'nuts', 'spices', 'drinks', 'other', 'basics'] as const;

export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export const CATEGORY_META: Record<IngredientCategory, { label: string; emoji: string }> = {
  produce: { label: 'Hortifruti', emoji: '🥬' },
  proteins: { label: 'Carnes, peixes e ovos', emoji: '🥩' },
  grains: { label: 'Grãos e massas', emoji: '🌾' },
  dairy: { label: 'Laticínios', emoji: '🧀' },
  sauces: { label: 'Óleos, molhos e conservas', emoji: '🥫' },
  sweets: { label: 'Doces e confeitaria', emoji: '🍫' },
  nuts: { label: 'Castanhas, sementes e frutas secas', emoji: '🥜' },
  spices: { label: 'Temperos e especiarias', emoji: '🧂' },
  drinks: { label: 'Bebidas', emoji: '🍷' },
  other: { label: 'Outros', emoji: '📦' },
  /** O que quase toda casa tem sempre: água, sal, açúcar, óleo. */
  basics: { label: 'Básico', emoji: '🏠' },
};

const known = new Set<string>(INGREDIENT_CATEGORIES);

/** Categoria vinda do banco, do cache ou do JSON embutido. Desconhecida ou ausente vira `fallback`. */
export function toCategory(value: unknown, fallback: IngredientCategory = 'other'): IngredientCategory {
  return typeof value === 'string' && known.has(value) ? (value as IngredientCategory) : fallback;
}
