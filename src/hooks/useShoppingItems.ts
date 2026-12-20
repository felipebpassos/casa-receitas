import { useMemo } from 'react';
import { useData } from '@/context/DataProvider';
import { usePantry } from '@/context/PantryProvider';
import { readyPrepsUsed, shoppingItems } from '@/lib/shopping';

/**
 * Ingredientes e preparos prontos das receitas planejadas de `start` a `end` (null: nenhum dia):
 * a conta da lista de compras. Segue o plano: receita adicionada ou tirada desses dias muda a lista.
 */
export function useShoppingItems(range: { start: string; end: string } | null) {
  const { mealPlans, needsContext } = useData();
  const { preps } = usePantry();
  const start = range?.start ?? null;
  const end = range?.end ?? null;

  return useMemo(() => {
    if (!start || !end) return { items: [], readyPreps: [] };
    const planned = mealPlans.filter((p) => p.date >= start && p.date <= end).map((p) => ({ recipeId: p.recipeId, date: p.date }));
    return { items: shoppingItems(planned, needsContext, preps), readyPreps: readyPrepsUsed(planned, needsContext, preps) };
  }, [mealPlans, needsContext, preps, start, end]);
}
