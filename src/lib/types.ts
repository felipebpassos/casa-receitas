import type { IngredientCategory } from './categories';

/** Ingrediente do catálogo global (o mesmo para todos; ninguém cria ingrediente pelo app). */
export type Ingredient = {
  id: string;
  name: string;
  unit: string | null;
  /** Unidades aceitas na receita; null = todas. */
  allowedUnits: string[] | null;
  /** Seção da despensa (Hortifruti, Laticínios...). */
  category: IngredientCategory;
};

/** Um item é um ingrediente OU uma subreceita. */
export type RecipeItem = {
  id: string;
  ingredientId: string | null;
  subRecipeId: string | null;
  quantity: number | null;
  unit: string | null;
};

/**
 * PRIVATE: só para você. PUBLIC: qualquer pessoa vê no seu perfil.
 * Aparecer na busca do Explorar é outra coisa (Recipe.listed), decidida pela equipe.
 */
export type RecipeVisibility = 'PRIVATE' | 'PUBLIC';

/**
 * RECIPE: prato completo (lasanha, pizza); pode usar preparos como ingrediente.
 * PREP: preparo, base usada dentro de receitas (arroz, molho de tomate); só ingredientes do catálogo.
 * Escolhido ao criar; não muda depois.
 */
export type RecipeKind = 'RECIPE' | 'PREP';

export type Recipe = {
  id: string;
  kind: RecipeKind;
  name: string;
  description: string | null;
  preparation: string | null;
  /** Link do vídeo/receita original (YouTube, Instagram, TikTok...). */
  sourceUrl: string | null;
  sourcePlatform: string | null;
  visibility: RecipeVisibility;
  /** Aparece na busca do Explorar. Interno: não é mostrado ao usuário. */
  listed: boolean;
  /** Preenchidos quando é uma cópia salva da receita pública de outra pessoa. */
  originRecipeId: string | null;
  originAuthorName: string | null;
  createdAt: string;
  updatedAt: string;
  items: RecipeItem[];
};

export type MealPlan = {
  id: string;
  date: string;
  recipeId: string;
};

/**
 * Todos os dados do usuário (no celular ou na conta).
 * A lista de compras não entra aqui: fica só no celular (veja ShoppingListProvider).
 */
export type Snapshot = {
  recipes: Recipe[];
  mealPlans: MealPlan[];
};

export const emptySnapshot = (): Snapshot => ({
  recipes: [],
  mealPlans: [],
});

/** Receita pública de outra pessoa, com as subreceitas e nomes de ingredientes necessários. */
export type PublicRecipeTree = {
  root: Recipe;
  authorName: string | null;
  /** Quem criou (numa cópia pública de preparo, o autor do original). null se não der para saber. */
  authorId: string | null;
  /** Subreceitas (todos os níveis), por id. */
  subs: Record<string, Recipe>;
  /** Nome de cada ingrediente usado na árvore, por id. */
  ingredientNames: Record<string, string>;
};

export type PublicRecipeSummary = {
  id: string;
  userId: string;
  kind: RecipeKind;
  name: string;
  description: string | null;
  authorName: string | null;
  itemCount: number;
};
