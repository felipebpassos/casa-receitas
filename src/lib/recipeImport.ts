// Receita gerada pela IA → rascunho do formulário de cadastro.
// Puro (sem React Native), testado com node --test.
//
// A IA recebe o catálogo e deve usar os nomes exatos, mas aqui tudo é conferido de novo:
// o que não casar com o catálogo vai para `unmatched`, para a pessoa resolver no formulário.
import type { AiImportInput } from './aiImport.ts';
import { blocksToHtml, type RichSpan } from './richText.ts';
import { normalizeSearch, UNITS } from './shopping.ts';
import type { Ingredient, RecipeKind } from './types.ts';

const NO_QUANTITY = 'a gosto';

/** Resposta da Edge Function import-recipe. */
export type AiRecipe = {
  /** Receita ou preparo, escolhido pela IA quando o pedido é "AUTO" (servidores antigos não mandam). */
  kind?: RecipeKind;
  name: string;
  description: string;
  ingredients: { name: string; inCatalog: boolean; quantity: string; unit: string }[];
  steps: string[];
  sourceUrl: string | null;
  platform: string | null;
};

/** Item do rascunho: um ingrediente do catálogo OU um preparo da pessoa (subreceita). */
export type DraftItem = { ingredientId: string | null; subRecipeId: string | null; name: string; quantity: string; unit: string | null };

/** Preparo escolhido no "Quero ideias" (a IA o devolve pelo nome, como ingrediente). */
export type DraftPrep = { id: string; name: string };
export type UnmatchedItem = { rawName: string; quantity: string; unit: string | null };

/** Preparos que foram junto no pedido (despensa no "Quero ideias"), para virarem subreceitas no rascunho. */
export function requestPreps(request: AiImportInput | null | undefined, recipes: { id: string; name: string; kind: RecipeKind }[]): DraftPrep[] {
  const names = new Set(request?.idea?.preps ?? []);
  if (!names.size) return [];
  return recipes.filter((r) => r.kind === 'PREP' && names.has(r.name)).map((r) => ({ id: r.id, name: r.name }));
}

export type ImportDraft = {
  kind: RecipeKind;
  name: string;
  description: string;
  sourceUrl: string;
  /** HTML do modo de preparo (lista numerada). */
  preparation: string;
  items: DraftItem[];
  unmatched: UnmatchedItem[];
  /** Pedido que gerou o rascunho: o resumo do cadastro o usa no "Gerar novamente". */
  request?: AiImportInput;
};

// ------------------------------------------------------------ ingredientes

/** Singular simples de cada palavra ("ovos caipiras" → "ovo caipira", "limões" → "limão"). */
export function singularize(text: string): string {
  return text
    .split(' ')
    .map((w) => {
      if (w.length <= 3) return w;
      if (/oes$|aes$/.test(w)) return w.replace(/(oes|aes)$/, 'ao');
      if (/is$/.test(w) && w.length > 4) return w.replace(/is$/, 'l');
      if (/[rz]es$/.test(w)) return w.replace(/es$/, '');
      if (/s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
      return w;
    })
    .join(' ');
}

/** Tira o que não é o nome: parênteses, o que vem depois da vírgula e descrições comuns. */
function cleanName(raw: string): string {
  return normalizeSearch(raw)
    .replace(/\(.*?\)/g, ' ')
    .split(/[,;]| ou /)[0]
    .replace(/\b(picad[oa]s?|ralad[oa]s?|frescos?|frescas?|cozid[oa]s?|derretid[oa]s?|em temperatura ambiente|a gosto|bem|grandes?|medios?|medias?|pequen[oa]s?|maduros?|maduras?)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const containsWords = (haystack: string, needle: string) => ` ${haystack} `.includes(` ${needle} `);

/** Ingrediente do catálogo correspondente ao nome, ou null se não houver um só candidato claro. */
export function matchIngredient(rawName: string, catalog: Ingredient[]): Ingredient | null {
  const index = new Map<string, Ingredient>();
  for (const i of catalog) {
    const n = normalizeSearch(i.name);
    index.set(n, i);
    const s = singularize(n);
    if (!index.has(s)) index.set(s, i);
  }
  const full = normalizeSearch(rawName);
  const clean = cleanName(rawName);
  for (const q of [full, singularize(full), clean, singularize(clean)]) {
    const hit = q && index.get(q);
    if (hit) return hit;
  }
  if (!clean) return null;

  // O nome contém um item do catálogo ("farinha de trigo peneirada" → "Farinha de trigo"): o mais longo vence.
  const q = singularize(clean);
  const contained = catalog
    .map((i) => ({ i, n: singularize(normalizeSearch(i.name)) }))
    .filter(({ n }) => n.length > 2 && containsWords(q, n))
    .sort((a, b) => b.n.length - a.n.length);
  if (contained.length && (contained.length === 1 || contained[0].n.length > contained[1].n.length)) return contained[0].i;

  // O nome é o começo de um único item ("farinha" → só "Farinha de trigo" no catálogo).
  const prefixed = catalog.filter((i) => singularize(normalizeSearch(i.name)).startsWith(`${q} `));
  return prefixed.length === 1 ? prefixed[0] : null;
}

// ------------------------------------------------------------ unidades

const UNIT_BY_NORMAL = new Map<string, string>(UNITS.map((u) => [normalizeSearch(u), u]));

const UNIT_SYNONYMS: [RegExp, string][] = [
  [/^(g|gr|grs|grama|gramas)$/, 'g'],
  [/^(kg|kgs|quilo|quilos|kilo|kilos|quilograma|quilogramas)$/, 'kg'],
  [/^(ml|mls|mililitro|mililitros)$/, 'ml'],
  [/^(l|lt|lts|litro|litros)$/, 'l'],
  [/^(un|und|unid|unidade|unidades|u)$/, 'unidade'],
  [/colher.*sopa|^(cs|c sopa|csopa)$/, 'colher (sopa)'],
  [/colher.*(cha|cafe)|^(cc|c cha|ccha)$/, 'colher (chá)'],
  [/^xic|^xicara|^copo/, 'xícara'],
  [/^(pacote|pacotes|pct|pcte)$/, 'pacote'],
  [/^latas?$/, 'lata'],
  [/^caixas?|^cx$/, 'caixa'],
  [/^dentes?$/, 'dente'],
  [/^macos?$/, 'maço'],
  [/^pitadas?$/, 'pitada'],
  [/gosto/, NO_QUANTITY],
];

/** Unidade escrita de qualquer jeito → uma das UNITS (ou null). */
export function normalizeUnitName(raw: string | null | undefined): string | null {
  const n = normalizeSearch(raw ?? '').replace(/[.]/g, '').trim();
  if (!n) return null;
  const exact = UNIT_BY_NORMAL.get(n) ?? UNIT_BY_NORMAL.get(singularize(n));
  if (exact) return exact;
  return UNIT_SYNONYMS.find(([re]) => re.test(n))?.[1] ?? null;
}

// ------------------------------------------------------------ quantidades

const UNICODE_FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

/** "1,5", "1 1/2", "½", "2-3" → número (o primeiro de um intervalo). Inválido → null. */
export function parseLooseQuantity(raw: string | null | undefined): number | null {
  let t = (raw ?? '').trim();
  if (!t) return null;
  for (const [ch, v] of Object.entries(UNICODE_FRACTIONS)) t = t.replace(ch, ` ${v} `);
  t = t.split(/\s*(?:-|–|a|até)\s+|\s*[-–]\s*/)[0].trim();
  let total = 0;
  for (const part of t.split(/\s+/)) {
    const frac = part.match(/^(\d+)\/(\d+)$/);
    const n = frac ? Number(frac[1]) / Number(frac[2]) : Number(part.replace(',', '.'));
    if (!Number.isFinite(n)) return null;
    total += n;
  }
  return total > 0 ? total : null;
}

/** 1.5 → "1,5"; 0.333… → "0,33". */
export function formatQuantity(n: number): string {
  return (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')).replace('.', ',');
}

/** Unidade final do item, respeitando as unidades aceitas pelo ingrediente. */
function unitFor(ingredient: Ingredient, unit: string | null, hasQuantity: boolean): string {
  if (!hasQuantity) return NO_QUANTITY;
  const allowed = ingredient.allowedUnits;
  if (unit && unit !== NO_QUANTITY && (!allowed?.length || allowed.includes(unit))) return unit;
  return ingredient.unit ?? allowed?.find((u) => u !== NO_QUANTITY) ?? 'unidade';
}

// ------------------------------------------------------------ rascunho

/** "Refogado: Aqueça o azeite..." → título da etapa e o resto. Título: até 4 palavras, sem ponto. */
const STEP_TITLE = /^([^:.!?\n]{2,32}):\s+(\S[\s\S]*)$/;

/** Passo → trechos do editor, com o título da etapa em negrito (estilo das receitas do app). */
function stepSpans(step: string): RichSpan[] {
  const m = step.match(STEP_TITLE);
  if (m && m[1].trim().split(/\s+/).length <= 4) {
    return [
      { text: `${m[1].trim()}:`, bold: true, italic: false },
      { text: ` ${m[2].trim()}`, bold: false, italic: false },
    ];
  }
  return [{ text: step, bold: false, italic: false }];
}

/** Passos → HTML do editor (lista numerada; um passo só vira parágrafo). */
export function stepsToHtml(steps: string[]): string {
  const clean = steps.map((s) => s.replace(/^\s*(\d+[.)-]|passo \d+:?|[-•*])\s*/i, '').trim()).filter(Boolean);
  if (clean.length === 0) return '';
  const span = stepSpans;
  return blocksToHtml(clean.length === 1 ? [{ type: 'p', spans: span(clean[0]) }] : [{ type: 'ol', items: clean.map(span) }]);
}

export function toImportDraft(recipe: AiRecipe, catalog: Ingredient[], kind: RecipeKind, preps: DraftPrep[] = []): ImportDraft {
  const items: DraftItem[] = [];
  const unmatched: UnmatchedItem[] = [];
  const seen = new Set<string>();

  // Preparo não leva outro preparo dentro. Nome exato (ou no singular), antes do catálogo.
  const prepByName = new Map<string, DraftPrep>();
  if (kind === 'RECIPE') {
    for (const p of preps) {
      const n = normalizeSearch(p.name);
      prepByName.set(n, p);
      if (!prepByName.has(singularize(n))) prepByName.set(singularize(n), p);
    }
  }

  for (const ing of recipe.ingredients) {
    const n = normalizeSearch(ing.name);
    const prep = prepByName.get(n) ?? prepByName.get(singularize(n));
    if (prep) {
      if (seen.has(prep.id)) continue;
      seen.add(prep.id);
      // Quantidade de subreceita é opcional: a pessoa ajusta no formulário se quiser.
      items.push({ ingredientId: null, subRecipeId: prep.id, name: prep.name, quantity: '', unit: null });
      continue;
    }

    const qty = parseLooseQuantity(ing.quantity);
    const unit = normalizeUnitName(ing.unit);
    const hasQuantity = qty != null && unit !== NO_QUANTITY;
    const quantity = hasQuantity ? formatQuantity(qty) : '';
    const match = matchIngredient(ing.name, catalog);
    if (!match) {
      unmatched.push({ rawName: ing.name, quantity, unit: hasQuantity ? unit : NO_QUANTITY });
      continue;
    }
    // O formulário não aceita o mesmo ingrediente duas vezes de forma útil: fica o primeiro.
    if (seen.has(match.id)) continue;
    seen.add(match.id);
    items.push({ ingredientId: match.id, subRecipeId: null, name: match.name, quantity, unit: unitFor(match, unit, hasQuantity) });
  }

  return {
    kind,
    name: recipe.name.trim().slice(0, 120),
    description: recipe.description.trim().slice(0, 500),
    sourceUrl: recipe.sourceUrl ?? '',
    preparation: stepsToHtml(recipe.steps),
    items,
    unmatched,
  };
}
