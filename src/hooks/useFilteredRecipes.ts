import { useMemo } from 'react';
import type { RecipeFilters } from '@/components/RecipeFilters';
import { useData } from '@/context/DataProvider';
import { normalizeSearch } from '@/lib/shopping';

/**
 * Caderno inteiro (próprias e salvas) com busca e filtros aplicados: receitas antes dos preparos,
 * cada grupo em ordem alfabética. A busca olha o nome, os ingredientes e os preparos usados.
 * Usado na aba Receitas e na escolha de receita da semana.
 */
export function useFilteredRecipes(query: string, { kind, origin }: RecipeFilters) {
  const { recipes, ingredientName, getRecipe } = useData();
  return useMemo(() => {
    const q = normalizeSearch(query);
    const filtered = recipes.filter(
      (r) =>
        (kind === 'ALL' || r.kind === kind) &&
        (origin === 'ALL' || !!r.originRecipeId === (origin === 'SAVED')) &&
        (!q ||
          normalizeSearch(r.name).includes(q) ||
          r.items.some((i) => {
            const name = i.ingredientId ? ingredientName(i.ingredientId) : i.subRecipeId ? (getRecipe(i.subRecipeId)?.name ?? '') : '';
            return normalizeSearch(name).includes(q);
          })),
    );
    // Sort estável: mantém a ordem alfabética que já vem de `recipes` dentro de cada tipo.
    return filtered.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'RECIPE' ? -1 : 1));
  }, [recipes, query, kind, origin, ingredientName, getRecipe]);
}
