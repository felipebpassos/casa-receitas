/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatQuantity,
  matchIngredient,
  normalizeUnitName,
  parseLooseQuantity,
  requestPreps,
  stepsToHtml,
  toImportDraft,
  type AiRecipe,
} from '../recipeImport.ts';
import type { Ingredient } from '../types.ts';

const ing = (id: string, name: string, unit: string | null = 'g', allowedUnits: string[] | null = null): Ingredient => ({
  id,
  name,
  unit,
  allowedUnits,
  category: 'other',
});

const catalog: Ingredient[] = [
  ing('farinha', 'Farinha de trigo'),
  ing('mandioca', 'Farinha de mandioca'),
  ing('ovo', 'Ovo', 'unidade', ['unidade']),
  ing('acucar', 'Açúcar'),
  ing('leite', 'Leite', 'ml'),
  ing('sal', 'Sal'),
  ing('limao', 'Limão', 'unidade'),
  ing('pimenta', 'Pimenta-do-reino'),
  ing('fermento', 'Fermento químico em pó'),
];

test('matchIngredient: exato, acentos, maiúsculas e hífen', () => {
  assert.equal(matchIngredient('farinha de trigo', catalog)?.id, 'farinha');
  assert.equal(matchIngredient('ACUCAR', catalog)?.id, 'acucar');
  assert.equal(matchIngredient('pimenta do reino', catalog)?.id, 'pimenta');
});

test('matchIngredient: plural e descrições', () => {
  assert.equal(matchIngredient('Ovos', catalog)?.id, 'ovo');
  assert.equal(matchIngredient('limões', catalog)?.id, 'limao');
  assert.equal(matchIngredient('ovos grandes', catalog)?.id, 'ovo');
  assert.equal(matchIngredient('Farinha de trigo peneirada', catalog)?.id, 'farinha');
  assert.equal(matchIngredient('leite (morno)', catalog)?.id, 'leite');
  assert.equal(matchIngredient('sal, a gosto', catalog)?.id, 'sal');
});

test('matchIngredient: ambíguo ou ausente → null', () => {
  assert.equal(matchIngredient('farinha', catalog), null); // trigo ou mandioca
  assert.equal(matchIngredient('tahine', catalog), null);
  assert.equal(matchIngredient('', catalog), null);
});

test('matchIngredient: prefixo único', () => {
  assert.equal(matchIngredient('fermento', catalog)?.id, 'fermento');
});

test('normalizeUnitName', () => {
  assert.equal(normalizeUnitName('gramas'), 'g');
  assert.equal(normalizeUnitName('colher de sopa'), 'colher (sopa)');
  assert.equal(normalizeUnitName('colheres (chá)'), 'colher (chá)');
  assert.equal(normalizeUnitName('Xícaras'), 'xícara');
  assert.equal(normalizeUnitName('xícara (chá)'), 'xícara');
  assert.equal(normalizeUnitName('a gosto'), 'a gosto');
  assert.equal(normalizeUnitName('unidades'), 'unidade');
  assert.equal(normalizeUnitName(''), null);
  assert.equal(normalizeUnitName('punhado'), null);
});

test('parseLooseQuantity e formatQuantity', () => {
  assert.equal(parseLooseQuantity('1,5'), 1.5);
  assert.equal(parseLooseQuantity('1 1/2'), 1.5);
  assert.equal(parseLooseQuantity('½'), 0.5);
  assert.equal(parseLooseQuantity('2-3'), 2);
  assert.equal(parseLooseQuantity('2 a 3'), 2);
  assert.equal(parseLooseQuantity(''), null);
  assert.equal(parseLooseQuantity('abc'), null);
  assert.equal(parseLooseQuantity('0'), null);
  assert.equal(formatQuantity(1.5), '1,5');
  assert.equal(formatQuantity(2), '2');
  assert.equal(formatQuantity(1 / 3), '0,33');
});

test('stepsToHtml: lista numerada, sem numeração duplicada', () => {
  assert.equal(stepsToHtml(['1. Misture tudo', '2) Asse por 40 min']), '<ol><li>Misture tudo</li><li>Asse por 40 min</li></ol>');
  assert.equal(stepsToHtml(['Misture tudo']), '<p>Misture tudo</p>');
  assert.equal(stepsToHtml([]), '');
  assert.equal(stepsToHtml(['  ', '']), '');
});

test('stepsToHtml: título da etapa em negrito (estilo do app)', () => {
  assert.equal(
    stepsToHtml(['Refogado: Aqueça o azeite e doure a cebola.', '2. Finalização: Ajuste o sal.']),
    '<ol><li><b>Refogado:</b> Aqueça o azeite e doure a cebola.</li><li><b>Finalização:</b> Ajuste o sal.</li></ol>',
  );
  assert.equal(stepsToHtml(['Dourar as carnes: Aqueça bem a panela.']), '<p><b>Dourar as carnes:</b> Aqueça bem a panela.</p>');
  // Frase comum com dois-pontos não vira título (muitas palavras, ou ponto antes).
  assert.equal(
    stepsToHtml(['Misture bem todos os ingredientes secos: farinha e açúcar.']),
    '<p>Misture bem todos os ingredientes secos: farinha e açúcar.</p>',
  );
  assert.equal(stepsToHtml(['Asse por 40 min. Dica: sirva quente.']), '<p>Asse por 40 min. Dica: sirva quente.</p>');
});

const recipe = (ingredients: AiRecipe['ingredients'], steps: string[] = ['Misture', 'Asse']): AiRecipe => ({
  name: ' Bolo simples ',
  description: 'Fofinho',
  ingredients,
  steps,
  sourceUrl: 'https://www.youtube.com/watch?v=abc',
  platform: 'youtube',
});

test('toImportDraft: casa, separa não encontrados e acerta unidades', () => {
  const draft = toImportDraft(
    recipe([
      { name: 'Farinha de trigo', inCatalog: true, quantity: '2', unit: 'xícaras' },
      { name: 'Ovos', inCatalog: true, quantity: '3', unit: 'colher (sopa)' }, // unidade não aceita pelo ovo
      { name: 'Sal', inCatalog: true, quantity: '', unit: 'a gosto' },
      { name: 'Leite', inCatalog: true, quantity: '1/2', unit: 'punhado' }, // unidade desconhecida → padrão
      { name: 'Tahine', inCatalog: false, quantity: '2', unit: 'colheres de sopa' },
      { name: 'farinha de trigo', inCatalog: true, quantity: '1', unit: 'xícara' }, // repetido
    ]),
    catalog,
    'RECIPE',
  );
  assert.equal(draft.name, 'Bolo simples');
  assert.equal(draft.kind, 'RECIPE');
  assert.equal(draft.sourceUrl, 'https://www.youtube.com/watch?v=abc');
  assert.equal(draft.preparation, '<ol><li>Misture</li><li>Asse</li></ol>');
  assert.deepEqual(draft.items, [
    { ingredientId: 'farinha', subRecipeId: null, name: 'Farinha de trigo', quantity: '2', unit: 'xícara' },
    { ingredientId: 'ovo', subRecipeId: null, name: 'Ovo', quantity: '3', unit: 'unidade' },
    { ingredientId: 'sal', subRecipeId: null, name: 'Sal', quantity: '', unit: 'a gosto' },
    { ingredientId: 'leite', subRecipeId: null, name: 'Leite', quantity: '0,5', unit: 'ml' },
  ]);
  assert.deepEqual(draft.unmatched, [{ rawName: 'Tahine', quantity: '2', unit: 'colher (sopa)' }]);
});

test('toImportDraft: preparo escolhido vira subreceita (só em receitas)', () => {
  const preps = [{ id: 'p1', name: 'Molho de tomate' }];
  const ai = recipe([
    { name: 'Molho de Tomate', inCatalog: false, quantity: '', unit: '' },
    { name: 'Sal', inCatalog: true, quantity: '', unit: 'a gosto' },
    { name: 'molho de tomate', inCatalog: false, quantity: '', unit: '' }, // repetido
  ]);
  const draft = toImportDraft(ai, catalog, 'RECIPE', preps);
  assert.deepEqual(draft.items, [
    { ingredientId: null, subRecipeId: 'p1', name: 'Molho de tomate', quantity: '', unit: null },
    { ingredientId: 'sal', subRecipeId: null, name: 'Sal', quantity: '', unit: 'a gosto' },
  ]);
  assert.deepEqual(draft.unmatched, []);

  const prepDraft = toImportDraft(ai, catalog, 'PREP', preps);
  assert.equal(prepDraft.items.some((i) => i.subRecipeId), false);
  assert.equal(prepDraft.unmatched[0]?.rawName, 'Molho de Tomate');
});

test('toImportDraft: sem quantidade vira "a gosto"', () => {
  const draft = toImportDraft(recipe([{ name: 'Açúcar', inCatalog: true, quantity: '', unit: 'g' }], []), catalog, 'PREP');
  assert.deepEqual(draft.items, [{ ingredientId: 'acucar', subRecipeId: null, name: 'Açúcar', quantity: '', unit: 'a gosto' }]);
  assert.equal(draft.preparation, '');
  assert.equal(draft.kind, 'PREP');
});

test('requestPreps: só os preparos que foram no pedido, e só os do tipo Preparo', () => {
  const recipes = [
    { id: 'p1', name: 'Molho de tomate', kind: 'PREP' as const },
    { id: 'p2', name: 'Arroz branco', kind: 'PREP' as const },
    { id: 'r1', name: 'Molho de tomate', kind: 'RECIPE' as const },
  ];
  const idea = { goal: 'suggest' as const, dish: '', pantry: [], notes: '', time: null, difficulty: 'medium' as const, budget: 'normal' as const, diets: [], extras: [] };
  assert.deepEqual(requestPreps({ mode: 'idea', kind: 'RECIPE', idea: { ...idea, preps: ['Molho de tomate'] } }, recipes), [{ id: 'p1', name: 'Molho de tomate' }]);
  assert.deepEqual(requestPreps({ mode: 'idea', kind: 'RECIPE', idea: { ...idea, preps: [] } }, recipes), []);
  assert.deepEqual(requestPreps({ mode: 'social', kind: 'RECIPE', url: 'x' }, recipes), []);
  assert.deepEqual(requestPreps(null, recipes), []);
});
