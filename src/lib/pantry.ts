// Regras da tela da despensa — funções puras, sem dependências (testadas com node --test).
import { INGREDIENT_CATEGORIES, type IngredientCategory } from './categories.ts';

/** "Começar com o básico": o que quase toda cozinha tem, para não montar a despensa do zero. */
export const STARTER_KIT: readonly string[] = [
  '0af00cd4-f4ec-46fd-b033-9e431af611fb', // Sal
  '74a506ee-7a58-46e8-9520-d6980cbba132', // Açúcar
  'a1d5e691-d889-4942-9072-25c70db126d2', // Óleo
  '38dd0d98-6885-4d46-b43c-1b43851441b9', // Azeite
  'd25bcb49-c6ce-4978-8a5c-65a940a6caea', // Alho
  '12064aac-0060-427a-9409-9f129188b744', // Cebola
  'd1fd996e-0492-4cb1-89f4-ad7bfffdd4bc', // Arroz
  'ac880ec9-995f-40f5-9074-421d39b24879', // Feijão carioca
  '03b53493-fc90-4910-9b40-a2a48fba1faa', // Pimenta-do-reino
  'fcf17a66-50d5-4740-85f7-95c8755f28da', // Vinagre
  '8721b143-6451-4a24-8726-e721dcecd03b', // Farinha de trigo
  '822212ee-9ccf-4728-9968-06f51efc4312', // Ovos
  '5a53be89-392e-45db-8e0f-ca9515d76149', // Café
  '886539a9-58f2-4376-87d5-01d1aecf7d62', // Água
  '86848169-283e-42cb-921c-efe72c0e01d3', // Água quente
];

/** O que a IA já considera que toda casa tem (ver o prompt de import-recipe): não vai na lista da despensa. */
const ASSUMED_STAPLES: ReadonlySet<string> = new Set([
  '0af00cd4-f4ec-46fd-b033-9e431af611fb', // Sal
  'a1d5e691-d889-4942-9072-25c70db126d2', // Óleo
  '38dd0d98-6885-4d46-b43c-1b43851441b9', // Azeite
  '03b53493-fc90-4910-9b40-a2a48fba1faa', // Pimenta-do-reino
  '886539a9-58f2-4376-87d5-01d1aecf7d62', // Água
  '86848169-283e-42cb-921c-efe72c0e01d3', // Água quente
]);

/** Limites do servidor para a despensa mandada à IA. */
export const MAX_AI_PANTRY = 30;
export const MAX_AI_PREPS = 10;

/**
 * Ingredientes da despensa para o "Quero ideias": sem o que a IA já considera que tem,
 * na ordem das seções (Básico por último) e no limite do servidor.
 */
export function pantryForAi<T extends { id: string; name: string; category: IngredientCategory }>(owned: T[], max = MAX_AI_PANTRY): string[] {
  return groupByCategory(owned.filter((i) => !ASSUMED_STAPLES.has(i.id)))
    .flatMap((shelf) => shelf.items.map((i) => i.name))
    .slice(0, max);
}

/** Uma seção da despensa: a categoria e os itens dela. */
export type Shelf<T> = { category: IngredientCategory; items: T[] };

/** Agrupa na ordem das seções, mantendo a ordem dos itens. Categorias sem itens ficam de fora. */
export function groupByCategory<T extends { category: IngredientCategory }>(items: T[]): Shelf<T>[] {
  const byCategory = new Map<IngredientCategory, T[]>();
  for (const item of items) {
    const list = byCategory.get(item.category);
    if (list) list.push(item);
    else byCategory.set(item.category, [item]);
  }
  return INGREDIENT_CATEGORIES.filter((c) => byCategory.has(c)).map((category) => ({ category, items: byCategory.get(category)! }));
}
