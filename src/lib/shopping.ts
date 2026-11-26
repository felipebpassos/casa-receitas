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
};

/** Ingrediente da lista de compras: aparece uma vez, sem quantidade, com onde é usado. */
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
 * Lista de compras: cada ingrediente necessário uma vez, em ordem alfabética e sem quantidade
 * (o preparo entra inteiro mesmo quando a receita usa só uma parte, então somar enganaria).
 * Para cada ingrediente, onde ele é usado: a receita ou o preparo que o leva, e em que dias.
 * Ciclos entre receitas são ignorados com segurança.
 */
export function shoppingItems(planned: PlannedRecipe[], ctx: NeedsContext): ShoppingItem[] {
  const items = new Map<string, { ingredientId: string; name: string; uses: Map<string, IngredientUse> }>();

  const visit = (recipe: RecipeLike, parent: RecipeLike | null, date: string | null, path: Set<string>) => {
    for (const item of recipe.items) {
      if (item.ingredientId) {
        let entry = items.get(item.ingredientId);
        if (!entry) {
          entry = { ingredientId: item.ingredientId, name: ctx.ingredientName(item.ingredientId), uses: new Map() };
          items.set(item.ingredientId, entry);
        }
        let use = entry.uses.get(recipe.id);
        if (!use) {
          use = { recipeId: recipe.id, name: recipe.name, kind: recipe.kind ?? null, planned: false, partOf: [], dates: [] };
          entry.uses.set(recipe.id, use);
        }
        if (!parent) use.planned = true;
        else if (!use.partOf.includes(parent.name)) use.partOf.push(parent.name);
        if (date && !use.dates.includes(date)) use.dates.push(date);
      } else if (item.subRecipeId && !path.has(item.subRecipeId)) {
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

// ------------------------------------------------------------ lista de compras (só no celular)

/** Item avulso da lista (detergente etc.). */
export type ListExtra = { id: string; name: string; quantity: number | null; unit: string | null; checked: boolean };

/** Estado da lista de uma semana. Riscos: ids dos ingredientes. */
export type WeekList = { checked: string[]; extras: ListExtra[] };

/** Listas salvas no celular, por início da semana. */
export type ListStore = Record<string, WeekList>;

export const emptyWeekList = (): WeekList => ({ checked: [], extras: [] });

/** Descarta as listas de semanas que já passaram. */
export function pruneWeeks(store: ListStore, currentWeekStart: string): ListStore {
  return Object.fromEntries(Object.entries(store).filter(([week]) => week >= currentWeekStart));
}

/** Texto para compartilhar (WhatsApp etc.): só o que ainda não foi riscado. Vazio se não falta nada. */
export function shoppingListText(title: string, items: ShoppingItem[], list: WeekList): string {
  const checked = new Set(list.checked);
  const sections: string[] = [];

  const pending = items.filter((i) => !checked.has(i.ingredientId));
  if (pending.length) sections.push(pending.map((i) => `• ${i.name}`).join('\n'));

  // Itens avulsos levam a quantidade que a pessoa digitou.
  const extras = list.extras.filter((e) => !e.checked);
  if (extras.length) {
    const line = (e: ListExtra) => {
      const qty = formatQuantity(e.quantity, e.unit);
      return `• ${e.name}${qty ? ` ${qty}` : ''}`;
    };
    sections.push(['Outros itens', ...extras.map(line)].join('\n'));
  }

  return sections.length ? [title, ...sections].join('\n\n') : '';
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
