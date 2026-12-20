// Regras de "o que comprar" — funções puras, sem dependências (testadas com node --test).
import type { RecipeKind } from './types';

export const UNITS = [
  'g',
  'kg',
  'ml',
  'l',
  'unidade',
  'colher (sopa)',
  'colher (chá)',
  'xícara',
  'pacote',
  'lata',
  'caixa',
  'dente',
  'maço',
  'pitada',
  'a gosto',
] as const;

/** Formato mínimo de receita usado nos cálculos. */
export type RecipeLike = {
  id: string;
  name: string;
  kind?: RecipeKind;
  items: {
    ingredientId: string | null;
    subRecipeId: string | null;
    quantity: number | null;
    unit: string | null;
  }[];
};

export type NeedsContext = {
  getRecipe: (id: string) => RecipeLike | undefined;
  ingredientName: (id: string) => string;
};

/** Receita da semana e o dia em que foi planejada (null fora do plano, ex.: contagem no caderno). */
export type PlannedRecipe = { recipeId: string; date: string | null };

/** Quantidade de um ingrediente numa receita (quantidade nula: sem quantidade ou "a gosto"). */
export type Amount = { quantity: number | null; unit: string | null };

/** Receita ou preparo que leva o ingrediente. */
export type IngredientUse = {
  recipeId: string;
  name: string;
  kind: RecipeKind | null;
  /** Planejada diretamente na semana (não só como preparo de outra receita). */
  planned: boolean;
  /** Receitas que usam este preparo. */
  partOf: string[];
  /** Dias da semana em que entra, em ordem. */
  dates: string[];
  /**
   * Quanto a receita (ou o preparo inteiro) leva do ingrediente, cada vez que é feita.
   * Uma por unidade: o ingrediente repetido na receita soma quando a unidade é a mesma.
   */
  amounts: Amount[];
};

/** Soma a quantidade às da receita (mesma unidade soma; "a gosto" entra uma vez; sem nada, ignora). */
function addAmount(amounts: Amount[], quantity: number | null, unit: string | null) {
  const u = normalizeUnit(unit);
  if (quantity == null) {
    if (u === 'a gosto' && !amounts.some((a) => a.quantity == null)) amounts.push({ quantity: null, unit });
    return;
  }
  const same = amounts.find((a) => a.quantity != null && normalizeUnit(a.unit) === u);
  if (same) same.quantity = (same.quantity ?? 0) + quantity;
  else amounts.push({ quantity, unit });
}

/** "500 g + 1 pacote"; vazio se a receita não diz quanto. */
export const formatAmounts = (amounts: Amount[]) =>
  amounts
    .map((a) => formatQuantity(a.quantity, a.unit))
    .filter(Boolean)
    .join(' + ');

/** Ingrediente da lista de compras: aparece uma vez, sem quantidade total, com onde é usado (e quanto cada um leva). */
export type ShoppingItem = { ingredientId: string; name: string; uses: IngredientUse[] };

export function normalizeUnit(unit: string | null | undefined): string {
  return (unit ?? '').trim().toLowerCase();
}

/** Quantidades exibidas como fração (0,5 → "1/2"). */
const FRACTIONS: Record<number, string> = { 0.5: '1/2', 0.25: '1/4' };

/** Plural das unidades por extenso (g, kg, ml, l e "a gosto" não flexionam). */
const UNIT_PLURALS: Record<string, string> = {
  unidade: 'unidades',
  'colher (sopa)': 'colheres (sopa)',
  'colher (chá)': 'colheres (chá)',
  xícara: 'xícaras',
  pacote: 'pacotes',
  lata: 'latas',
  caixa: 'caixas',
  dente: 'dentes',
  maço: 'maços',
  pitada: 'pitadas',
};

/** Em português o plural começa em 2 ("1,5 xícara", "2 xícaras"). */
const pluralizeUnit = (unit: string, quantity: number) => (quantity >= 2 ? (UNIT_PLURALS[unit] ?? unit) : unit);

/** 1500 g → "1,5 kg"; 2000 ml → "2 l"; 0,5 → "1/2"; quantidade nula → "" (ou "a gosto"). */
export function formatQuantity(quantity: number | null, unit: string | null): string {
  const u = normalizeUnit(unit);
  if (quantity == null) return u === 'a gosto' ? 'a gosto' : '';
  let q = quantity;
  let shown = u;
  if (u === 'g' && q >= 1000) {
    q /= 1000;
    shown = 'kg';
  } else if (u === 'ml' && q >= 1000) {
    q /= 1000;
    shown = 'l';
  }
  const num = FRACTIONS[q] ?? (Number.isInteger(q) ? String(q) : q.toFixed(2).replace(/\.?0+$/, '').replace('.', ','));
  return shown ? `${num} ${pluralizeUnit(shown, q)}` : num;
}

export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Normalização para buscas: além de acentos e maiúsculas, ignora hífens e espaços
 * repetidos ("pimenta da" encontra "Pimenta-da-jamaica"). Mesma regra de public.normalize_search.
 */
export function normalizeSearch(value: string): string {
  return normalizeName(value)
    .replace(/[-‐‑–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Busca por nome para sugestões enquanto digita: primeiro o nome igual, depois os que começam com o
 * texto, depois os que têm uma palavra começando com ele e, por fim, os que só contêm; alfabético em
 * cada grupo. Texto vazio não sugere nada.
 */
export function searchByName<T extends { name: string }>(list: readonly T[], query: string, limit: number): T[] {
  const q = normalizeSearch(query);
  if (!q) return [];
  const rank = (name: string) => {
    const n = normalizeSearch(name);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(` ${q}`)) return 2;
    return n.includes(q) ? 3 : -1;
  };
  return list
    .map((item) => ({ item, rank: rank(item.name) }))
    .filter((r) => r.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, 'pt-BR'))
    .slice(0, limit)
    .map((r) => r.item);
}

/** Preparo pronto (na despensa) usado numa receita da semana: os ingredientes dele não entram na lista. */
export type ReadyPrep = { recipeId: string; name: string; /** Receitas que usam o preparo. */ partOf: string[]; dates: string[] };

/**
 * Lista de compras: cada ingrediente necessário uma vez, em ordem alfabética e sem quantidade
 * (o preparo entra inteiro mesmo quando a receita usa só uma parte, então somar enganaria).
 * Para cada ingrediente, onde ele é usado: a receita ou o preparo que o leva, e em que dias.
 * Preparo pronto (`readyPreps`) usado dentro de outra receita não traz os ingredientes dele;
 * planejado direto no dia, traz (vai ser feito). Ciclos entre receitas são ignorados com segurança.
 */
export function shoppingItems(planned: PlannedRecipe[], ctx: NeedsContext, readyPreps: ReadonlySet<string> = new Set()): ShoppingItem[] {
  const items = new Map<string, { ingredientId: string; name: string; uses: Map<string, IngredientUse> }>();
  // A receita pode ser visitada várias vezes (outro dia, outra receita que usa o preparo):
  // as quantidades são as de uma vez feita, então só a primeira visita conta.
  const counted = new Set<string>();

  const visit = (recipe: RecipeLike, parent: RecipeLike | null, date: string | null, path: Set<string>) => {
    const countAmounts = !counted.has(recipe.id);
    counted.add(recipe.id);
    for (const item of recipe.items) {
      if (item.ingredientId) {
        let entry = items.get(item.ingredientId);
        if (!entry) {
          entry = { ingredientId: item.ingredientId, name: ctx.ingredientName(item.ingredientId), uses: new Map() };
          items.set(item.ingredientId, entry);
        }
        let use = entry.uses.get(recipe.id);
        if (!use) {
          use = { recipeId: recipe.id, name: recipe.name, kind: recipe.kind ?? null, planned: false, partOf: [], dates: [], amounts: [] };
          entry.uses.set(recipe.id, use);
        }
        if (countAmounts) addAmount(use.amounts, item.quantity, item.unit);
        if (!parent) use.planned = true;
        else if (!use.partOf.includes(parent.name)) use.partOf.push(parent.name);
        if (date && !use.dates.includes(date)) use.dates.push(date);
      } else if (item.subRecipeId && !path.has(item.subRecipeId) && !readyPreps.has(item.subRecipeId)) {
        const sub = ctx.getRecipe(item.subRecipeId);
        if (sub) visit(sub, recipe, date, new Set(path).add(sub.id));
      }
    }
  };

  for (const p of planned) {
    const recipe = ctx.getRecipe(p.recipeId);
    if (recipe) visit(recipe, null, p.date, new Set([recipe.id]));
  }

  // Usos: os planejados direto primeiro, depois pelo primeiro dia.
  const firstDate = (u: IngredientUse) => u.dates[0] ?? '';
  return [...items.values()]
    .map(({ uses, ...item }) => ({
      ...item,
      uses: [...uses.values()]
        .map((u) => ({ ...u, dates: [...u.dates].sort() }))
        .sort((a, b) => Number(b.planned) - Number(a.planned) || firstDate(a).localeCompare(firstDate(b)) || a.name.localeCompare(b.name, 'pt-BR')),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Preparos prontos (na despensa) usados dentro das receitas da semana, em ordem alfabética:
 * entram na lista já riscados, no lugar dos ingredientes deles.
 */
export function readyPrepsUsed(planned: PlannedRecipe[], ctx: NeedsContext, readyPreps: ReadonlySet<string>): ReadyPrep[] {
  const used = new Map<string, ReadyPrep>();

  const visit = (recipe: RecipeLike, date: string | null, path: Set<string>) => {
    for (const item of recipe.items) {
      const subId = item.subRecipeId;
      if (!subId || path.has(subId)) continue;
      const sub = ctx.getRecipe(subId);
      if (!sub) continue;
      if (!readyPreps.has(subId)) {
        visit(sub, date, new Set(path).add(subId));
        continue;
      }
      let prep = used.get(subId);
      if (!prep) {
        prep = { recipeId: subId, name: sub.name, partOf: [], dates: [] };
        used.set(subId, prep);
      }
      if (!prep.partOf.includes(recipe.name)) prep.partOf.push(recipe.name);
      if (date && !prep.dates.includes(date)) prep.dates.push(date);
    }
  };

  for (const p of planned) {
    const recipe = ctx.getRecipe(p.recipeId);
    if (recipe) visit(recipe, p.date, new Set([recipe.id]));
  }

  return [...used.values()].map((p) => ({ ...p, dates: [...p.dates].sort() })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

// ------------------------------------------------------------ despensa e lista de compras (só no celular)

/**
 * O que a pessoa tem em casa (sem quantidade). Riscar na lista de compras é marcar aqui,
 * e vale para todas as semanas.
 */
export type Pantry = { ingredients: string[]; preps: string[] };

export const emptyPantry = (): Pantry => ({ ingredients: [], preps: [] });

/**
 * Item avulso da lista (detergente etc.). Pode ser um ingrediente do catálogo escolhido na busca
 * (`ingredientId`), fora das receitas da lista; riscá-lo também marca na despensa.
 */
export type ListExtra = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  checked: boolean;
  /** Ausente nos itens salvos antes de existir a busca no catálogo. */
  ingredientId?: string | null;
};

/**
 * Lista de compras em andamento (uma por vez): os dias cujas receitas entram nela (`start` a `end`,
 * os dois inclusive), os itens avulsos e os ingredientes tirados da lista pela lixeira (só nela; a
 * receita não muda). Os riscos dos ingredientes são a despensa. Fica até a pessoa concluir a lista
 * ou gerar outra no lugar.
 */
export type ActiveList = { start: string; end: string; extras: ListExtra[]; removed: string[] };

export const newActiveList = (start: string, end: string): ActiveList => ({ start, end, extras: [], removed: [] });

const isISODate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Lista lida do celular: sem os dias certos, não há lista; itens fora do formato são descartados. */
export function parseActiveList(value: unknown): ActiveList | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<Record<keyof ActiveList, unknown>>;
  if (!isISODate(v.start) || !isISODate(v.end) || v.end < v.start) return null;
  const extras = Array.isArray(v.extras) ? v.extras.filter((e): e is ListExtra => typeof e?.id === 'string' && typeof e?.name === 'string') : [];
  const removed = Array.isArray(v.removed) ? v.removed.filter((id): id is string => typeof id === 'string') : [];
  return { start: v.start, end: v.end, extras, removed };
}

/**
 * Quem usava as listas por semana (antes da lista em andamento): a desta semana vira a lista em
 * andamento se a pessoa tinha mexido nela (item avulso ou ingrediente tirado). As outras são descartadas.
 */
export function activeListFromLegacy(store: Record<string, { extras?: unknown; removed?: unknown } | null>, currentWeekStart: string, currentWeekEnd: string): ActiveList | null {
  const week = store[currentWeekStart];
  const list = parseActiveList({ start: currentWeekStart, end: currentWeekEnd, extras: week?.extras, removed: week?.removed });
  return list && (list.extras.length || list.removed.length) ? list : null;
}

/**
 * O que aparece na lista: os ingredientes que não foram tirados pela lixeira e os itens avulsos.
 * Avulso escolhido no catálogo que também está numa receita da lista vale a linha da receita.
 */
export function visibleListItems(items: ShoppingItem[], list: Pick<ActiveList, 'extras' | 'removed'>) {
  const removed = new Set(list.removed);
  const listed = items.filter((i) => !removed.has(i.ingredientId));
  const listedIds = new Set(listed.map((i) => i.ingredientId));
  const extras = list.extras.filter((e) => !e.ingredientId || !listedIds.has(e.ingredientId));
  return { listed, extras };
}

/**
 * Despensa inicial de quem usava a lista antes dela existir: os ingredientes riscados nas listas
 * desta semana em diante (os riscos eram guardados por semana). Riscos no formato antigo
 * (receita|ingrediente|unidade) são descartados.
 */
export function pantryFromLegacyLists(store: Record<string, { checked?: unknown; extras?: unknown }>, currentWeekStart: string): Pantry {
  const ids = new Set<string>();
  for (const [week, list] of Object.entries(store)) {
    if (week < currentWeekStart || !Array.isArray(list?.checked)) continue;
    for (const id of list.checked) if (typeof id === 'string' && !id.includes('|')) ids.add(id);
  }
  return { ingredients: [...ids], preps: [] };
}

/**
 * Texto para compartilhar (WhatsApp etc.): só o que ainda não tem em casa, ingredientes e itens
 * avulsos juntos em ordem alfabética (como na tela). Vazio se não falta nada.
 */
export function shoppingListText(title: string, items: ShoppingItem[], have: ReadonlySet<string>, extrasList: ListExtra[]): string {
  const lines = [
    ...items.filter((i) => !have.has(i.ingredientId)).map((i) => ({ name: i.name, qty: '' })),
    // Itens avulsos levam a quantidade que a pessoa digitou.
    ...extrasList.filter((e) => !e.checked).map((e) => ({ name: e.name, qty: formatQuantity(e.quantity, e.unit) })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  if (!lines.length) return '';
  return `${title}\n\n${lines.map((l) => `• ${l.name}${l.qty ? ` ${l.qty}` : ''}`).join('\n')}`;
}

/** A receita usa algum preparo como ingrediente? */
export const hasSubRecipes = (recipe: RecipeLike) => recipe.items.some((i) => i.subRecipeId);

/**
 * Preparos que podem ser usados como ingrediente de `currentId`.
 * Só preparos viram ingrediente, e preparos não usam outros preparos (um nível, sem ciclos).
 */
export function allowedSubRecipes<R extends RecipeLike & { kind: RecipeKind }>(recipes: R[], currentId: string): R[] {
  return recipes.filter((r) => r.kind === 'PREP' && r.id !== currentId && !hasSubRecipes(r));
}

/**
 * Tipo de receitas salvas antes de existir Receita/Preparo:
 * quem já é usado como ingrediente por outra (e não usa nenhuma) vira preparo.
 */
export function inferKind(recipe: RecipeLike, all: RecipeLike[]): RecipeKind {
  const usedByOthers = all.some((r) => r.id !== recipe.id && r.items.some((i) => i.subRecipeId === recipe.id));
  return usedByOthers && !hasSubRecipes(recipe) ? 'PREP' : 'RECIPE';
}

/** IDs das receitas usadas como subreceita por alguma outra receita. */
export function subRecipeIds(recipes: RecipeLike[]): Set<string> {
  const ids = new Set<string>();
  for (const r of recipes) for (const item of r.items) if (item.subRecipeId) ids.add(item.subRecipeId);
  return ids;
}

/** Receitas que usam `id` diretamente como subreceita. */
export function parentsOf<R extends RecipeLike>(recipes: R[], id: string): R[] {
  return recipes.filter((r) => r.items.some((i) => i.subRecipeId === id));
}
