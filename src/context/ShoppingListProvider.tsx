import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addDays, today, weekStartOf } from '@/lib/dates';
import { newId } from '@/lib/ids';
import { activeListFromLegacy, newActiveList, parseActiveList, type ActiveList, type ListExtra } from '@/lib/shopping';
import { useAuth } from './AuthProvider';

const keyFor = (userId: string | null) => `receitas-de-casa:shopping-list:v2:${userId ?? 'local'}`;
/** Listas por semana, antes da lista em andamento. A despensa também lê esta chave (ver PantryProvider). */
const legacyKeyFor = (userId: string | null) => `receitas-de-casa:shopping:v1:${userId ?? 'local'}`;

/** Na primeira vez, a lista desta semana do formato antigo (se tinha algo) vira a lista em andamento. */
async function loadList(userId: string | null): Promise<ActiveList | null> {
  const raw = await AsyncStorage.getItem(keyFor(userId));
  if (raw !== null) return parseActiveList(JSON.parse(raw));
  const legacy = await AsyncStorage.getItem(legacyKeyFor(userId));
  const week = weekStartOf(today());
  const list = legacy ? activeListFromLegacy(JSON.parse(legacy), week, addDays(week, 6)) : null;
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(list));
  return list;
}

type ShoppingListState = {
  /** Já leu a lista do celular. */
  loaded: boolean;
  /** A lista em andamento (null: nenhuma). */
  list: ActiveList | null;
  /** Começa uma lista nova com as receitas desses dias; a que estava em andamento é descartada. */
  start: (start: string, end: string) => void;
  /** Conclui a lista em andamento. O que foi riscado continua na despensa. */
  finish: () => void;
  /** Tira o ingrediente só desta lista (a receita não muda). */
  removeItem: (ingredientId: string) => void;
  restoreItem: (ingredientId: string) => void;
  restoreAll: () => void;
  /** `ingredientId`: escolhido no catálogo (null = nome livre). */
  addExtra: (name: string, quantity: number | null, unit: string | null, ingredientId?: string | null) => void;
  toggleExtra: (id: string) => void;
  removeExtra: (id: string) => void;
  /** Desfazer: devolve um item avulso apagado, como estava. */
  restoreExtra: (extra: ListExtra) => void;
};

const ShoppingListContext = createContext<ShoppingListState | null>(null);

/**
 * Lista de compras em andamento: os dias escolhidos, os itens avulsos (detergente etc.) e os
 * ingredientes tirados da lista. Fica só neste celular (AsyncStorage), nunca no banco, separada por conta.
 */
export function ShoppingListProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const storageKey = keyFor(userId);
  const [state, setState] = useState<{ key: string; list: ActiveList | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadList(userId).then(
      (list) => !cancelled && setState({ key: storageKey, list }),
      () => !cancelled && setState({ key: storageKey, list: null }),
    );
    return () => {
      cancelled = true;
    };
  }, [userId, storageKey]);

  // Ao trocar de conta, não mostra a lista da outra enquanto carrega.
  const current = state?.key === storageKey ? state : null;

  const save = useCallback(
    (next: (list: ActiveList | null) => ActiveList | null) =>
      setState((s) => {
        if (!s || s.key !== storageKey) return s;
        const list = next(s.list);
        AsyncStorage.setItem(storageKey, JSON.stringify(list)).catch(() => undefined);
        return { key: storageKey, list };
      }),
    [storageKey],
  );

  const value = useMemo<ShoppingListState>(() => {
    // Mudanças nos itens só valem com uma lista em andamento.
    const update = (mutate: (list: ActiveList) => ActiveList) => save((list) => (list ? mutate(list) : list));
    return {
      loaded: !!current,
      list: current?.list ?? null,
      start: (start, end) => save(() => newActiveList(start, end)),
      finish: () => save(() => null),
      removeItem: (id) => update((l) => ({ ...l, removed: [...l.removed.filter((x) => x !== id), id] })),
      restoreItem: (id) => update((l) => ({ ...l, removed: l.removed.filter((x) => x !== id) })),
      restoreAll: () => update((l) => ({ ...l, removed: [] })),
      addExtra: (name, quantity, unit, ingredientId = null) =>
        update((l) => ({ ...l, extras: [...l.extras, { id: newId(), name: name.trim(), quantity, unit, checked: false, ingredientId }] })),
      toggleExtra: (id) => update((l) => ({ ...l, extras: l.extras.map((e) => (e.id === id ? { ...e, checked: !e.checked } : e)) })),
      removeExtra: (id) => update((l) => ({ ...l, extras: l.extras.filter((e) => e.id !== id) })),
      restoreExtra: (extra) => update((l) => ({ ...l, extras: [...l.extras.filter((e) => e.id !== extra.id), extra] })),
    };
  }, [current, save]);

  return <ShoppingListContext.Provider value={value}>{children}</ShoppingListContext.Provider>;
}

export function useShoppingList() {
  const ctx = useContext(ShoppingListContext);
  if (!ctx) throw new Error('useShoppingList deve ser usado dentro de ShoppingListProvider');
  return ctx;
}
