import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { today, weekStartOf } from '@/lib/dates';
import { newId } from '@/lib/ids';
import { emptyWeekList, pruneWeeks, type ListExtra, type ListStore, type WeekList } from '@/lib/shopping';

const keyFor = (userId: string | null) => `receitas-de-casa:shopping:v1:${userId ?? 'local'}`;

/** Itens avulsos e tirados da lista: os riscos dos ingredientes, guardados aqui antes, agora são a despensa. */
const readStore = (raw: string | null): ListStore => {
  const parsed = raw ? (JSON.parse(raw) as Record<string, Partial<WeekList>>) : {};
  const store = Object.fromEntries(Object.entries(parsed).map(([week, list]) => [week, { extras: list?.extras ?? [], removed: list?.removed ?? [] }]));
  return pruneWeeks(store, weekStartOf(today()));
};

/**
 * Lista de compras de uma semana: itens avulsos (detergente etc.) e ingredientes tirados da lista
 * pela lixeira (só nesta semana; a receita não muda).
 * Ficam só neste celular (AsyncStorage), nunca no banco. Semanas passadas são descartadas.
 */
export function useShoppingList(weekStart: string) {
  const { userId } = useAuth();
  const storageKey = keyFor(userId);
  const [store, setStore] = useState<ListStore>({});

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(storageKey).then(
      (raw) => !cancelled && setStore(readStore(raw)),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  const update = useCallback(
    (mutate: (week: WeekList) => WeekList) =>
      setStore((s) => {
        const next = { ...s, [weekStart]: mutate(s[weekStart] ?? emptyWeekList()) };
        AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => undefined);
        return next;
      }),
    [storageKey, weekStart],
  );

  const list = store[weekStart] ?? emptyWeekList();
  const removed = useMemo(() => new Set(list.removed), [list.removed]);

  return {
    extras: list.extras,
    /** Ingredientes tirados da lista desta semana. */
    removed,
    removeItem: (ingredientId: string) => update((w) => ({ ...w, removed: [...w.removed.filter((id) => id !== ingredientId), ingredientId] })),
    restoreItem: (ingredientId: string) => update((w) => ({ ...w, removed: w.removed.filter((id) => id !== ingredientId) })),
    restoreAll: () => update((w) => ({ ...w, removed: [] })),
    /** `ingredientId`: escolhido no catálogo (null = nome livre). */
    addExtra: (name: string, quantity: number | null, unit: string | null, ingredientId: string | null = null) =>
      update((w) => ({ ...w, extras: [...w.extras, { id: newId(), name: name.trim(), quantity, unit, checked: false, ingredientId }] })),
    toggleExtra: (id: string) => update((w) => ({ ...w, extras: w.extras.map((e) => (e.id === id ? { ...e, checked: !e.checked } : e)) })),
    removeExtra: (id: string) => update((w) => ({ ...w, extras: w.extras.filter((e) => e.id !== id) })),
    /** Desfazer: devolve um item avulso apagado, como estava. */
    restoreExtra: (extra: ListExtra) => update((w) => ({ ...w, extras: [...w.extras.filter((e) => e.id !== extra.id), extra] })),
  };
}

export type ShoppingList = ReturnType<typeof useShoppingList>;
