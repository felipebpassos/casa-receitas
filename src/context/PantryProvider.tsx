import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { today, weekStartOf } from '@/lib/dates';
import { emptyPantry, pantryFromLegacyLists, type Pantry } from '@/lib/shopping';
import { useAuth } from './AuthProvider';

const keyFor = (userId: string | null) => `receitas-de-casa:pantry:v1:${userId ?? 'local'}`;
/** Listas de compras por semana, onde os riscos ficavam antes da despensa (ver ShoppingListProvider). */
const legacyListsKey = (userId: string | null) => `receitas-de-casa:shopping:v1:${userId ?? 'local'}`;

type PantryState = {
  /** Já leu a despensa do celular. */
  loaded: boolean;
  ingredients: ReadonlySet<string>;
  preps: ReadonlySet<string>;
  setIngredient: (id: string, has: boolean) => void;
  /** Marca vários de uma vez (ex.: "Começar com o básico"), numa gravação só. */
  addIngredients: (ids: readonly string[]) => void;
  setPrep: (id: string, has: boolean) => void;
};

const PantryContext = createContext<PantryState | null>(null);

/** Na primeira vez, a despensa começa com o que estava riscado nas listas de compras. */
async function loadPantry(userId: string | null): Promise<Pantry> {
  const raw = await AsyncStorage.getItem(keyFor(userId));
  if (raw) {
    const p = JSON.parse(raw) as Partial<Pantry>;
    return { ingredients: p.ingredients ?? [], preps: p.preps ?? [] };
  }
  const lists = await AsyncStorage.getItem(legacyListsKey(userId));
  const pantry = lists ? pantryFromLegacyLists(JSON.parse(lists), weekStartOf(today())) : emptyPantry();
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(pantry));
  return pantry;
}

/**
 * O que a pessoa tem em casa: ingredientes e preparos prontos, sem quantidade.
 * Fica só neste celular (AsyncStorage), como a lista de compras, separado por conta.
 */
export function PantryProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const storageKey = keyFor(userId);
  const [pantry, setPantry] = useState<{ key: string; data: Pantry } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadPantry(userId).then(
      (data) => !cancelled && setPantry({ key: storageKey, data }),
      () => !cancelled && setPantry({ key: storageKey, data: emptyPantry() }),
    );
    return () => {
      cancelled = true;
    };
  }, [userId, storageKey]);

  // Ao trocar de conta, não mostra a despensa da outra enquanto carrega.
  const data = pantry?.key === storageKey ? pantry.data : null;

  const update = useCallback(
    (field: keyof Pantry, ids: readonly string[], has: boolean) =>
      setPantry((p) => {
        if (!p || p.key !== storageKey) return p;
        const changed = new Set(ids);
        const rest = p.data[field].filter((x) => !changed.has(x));
        const next = { ...p.data, [field]: has ? [...rest, ...changed] : rest };
        AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => undefined);
        return { key: storageKey, data: next };
      }),
    [storageKey],
  );

  const ingredients = useMemo(() => new Set(data?.ingredients ?? []), [data?.ingredients]);
  const preps = useMemo(() => new Set(data?.preps ?? []), [data?.preps]);

  const value = useMemo<PantryState>(
    () => ({
      loaded: !!data,
      ingredients,
      preps,
      setIngredient: (id, has) => update('ingredients', [id], has),
      addIngredients: (ids) => update('ingredients', ids, true),
      setPrep: (id, has) => update('preps', [id], has),
    }),
    [data, ingredients, preps, update],
  );

  return <PantryContext.Provider value={value}>{children}</PantryContext.Provider>;
}

export function usePantry() {
  const ctx = useContext(PantryContext);
  if (!ctx) throw new Error('usePantry deve ser usado dentro de PantryProvider');
  return ctx;
}
