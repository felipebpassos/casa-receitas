import { useMemo } from 'react';
import { PantryView } from '@/components/PantryView';
import { useData } from '@/context/DataProvider';
import { usePantry } from '@/context/PantryProvider';
import { addDays, today, weekStartOf } from '@/lib/dates';
import { shoppingItems } from '@/lib/shopping';

/** Aba Despensa: o que tem em casa. Recebe os ingredientes das receitas desta semana para o aviso de Desfazer. */
export default function PantryScreen() {
  const data = useData();
  const pantry = usePantry();
  const weekStart = weekStartOf(today());

  // Mesma conta da lista de compras da semana (preparos prontos não trazem os ingredientes deles).
  const items = useMemo(() => {
    const weekEnd = addDays(weekStart, 6);
    const planned = data.mealPlans.filter((p) => p.date >= weekStart && p.date <= weekEnd).map((p) => ({ recipeId: p.recipeId, date: p.date }));
    return shoppingItems(planned, data.needsContext, pantry.preps);
  }, [data.mealPlans, data.needsContext, pantry.preps, weekStart]);

  return <PantryView items={items} />;
}
