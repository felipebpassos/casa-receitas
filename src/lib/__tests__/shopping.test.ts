/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeListFromLegacy,
  allowedSubRecipes,
  formatAmounts,
  formatQuantity,
  inferKind,
  normalizeSearch,
  pantryFromLegacyLists,
  parseActiveList,
  readyPrepsUsed,
  searchByName,
  shoppingItems,
  shoppingListText,
  visibleListItems,
  type NeedsContext,
  type RecipeLike,
  type ShoppingItem,
} from '../shopping.ts';

const ing = (ingredientId: string, quantity: number | null, unit: string | null) => ({ ingredientId, subRecipeId: null, quantity, unit });
const sub = (subRecipeId: string) => ({ ingredientId: null, subRecipeId, quantity: null, unit: null });

const molho: RecipeLike = {
  id: 'molho',
  name: 'Molho bolonhesa',
  kind: 'PREP',
  items: [ing('carne', 500, 'g'), ing('tomate', 4, 'unidade'), ing('cebola', 1, 'unidade')],
};
const lasanha: RecipeLike = {
  id: 'lasanha',
  name: 'Lasanha',
  kind: 'RECIPE',
  items: [ing('massa', 1, 'pacote'), ing('mussarela', 300, 'g'), sub('molho')],
};
const macarrao: RecipeLike = {
  id: 'macarrao',
  name: 'Macarrão à bolonhesa',
  kind: 'RECIPE',
  items: [ing('macarrao', 500, 'g'), sub('molho'), ing('mussarela', 200, 'g')],
};

const NAMES: Record<string, string> = {
  carne: 'Carne moída',
  tomate: 'Tomate',
  cebola: 'Cebola',
  massa: 'Massa de lasanha',
  mussarela: 'Mussarela',
  macarrao: 'Macarrão',
  arroz: 'Arroz',
  bife: 'Bife',
  oleo: 'Óleo',
  ovo: 'Ovo',
};

function ctx(recipes: RecipeLike[]): NeedsContext {
  return {
    getRecipe: (id) => recipes.find((r) => r.id === id),
    ingredientName: (id) => NAMES[id] ?? id,
  };
}

const all = [molho, lasanha, macarrao];
const item = (items: ShoppingItem[], ingredientId: string) => items.find((i) => i.ingredientId === ingredientId)!;
const SEG = '2026-11-23';
const QUA = '2026-11-25';
const SEX = '2026-11-27';

test('cada ingrediente aparece uma vez, com a receita e o preparo que o usam', () => {
  const arroz: RecipeLike = { id: 'arroz', name: 'Arroz', kind: 'PREP', items: [ing('arroz', 200, 'g'), ing('cebola', 1, 'unidade')] };
  const bife: RecipeLike = { id: 'bife', name: 'Bife acebolado', kind: 'RECIPE', items: [ing('bife', 500, 'g'), ing('cebola', 1, 'unidade'), sub('arroz')] };
  const items = shoppingItems([{ recipeId: 'bife', date: QUA }], ctx([arroz, bife]));
  assert.deepEqual(items.map((i) => i.name), ['Arroz', 'Bife', 'Cebola']);
  assert.deepEqual(item(items, 'cebola').uses, [
    { recipeId: 'bife', name: 'Bife acebolado', kind: 'RECIPE', planned: true, partOf: [], dates: [QUA], amounts: [{ quantity: 1, unit: 'unidade' }] },
    { recipeId: 'arroz', name: 'Arroz', kind: 'PREP', planned: false, partOf: ['Bife acebolado'], dates: [QUA], amounts: [{ quantity: 1, unit: 'unidade' }] },
  ]);
});

test('preparo usado por duas receitas: um uso só, com as duas receitas e os dois dias', () => {
  const items = shoppingItems(
    [
      { recipeId: 'macarrao', date: SEX },
      { recipeId: 'lasanha', date: QUA },
    ],
    ctx(all),
  );
  const [carne, ...rest] = item(items, 'carne').uses;
  assert.equal(rest.length, 0);
  assert.deepEqual(carne.partOf, ['Macarrão à bolonhesa', 'Lasanha']);
  assert.deepEqual(carne.dates, [QUA, SEX]);
  // Quantidade do preparo feito uma vez (não soma a cada receita que o usa).
  assert.deepEqual(carne.amounts, [{ quantity: 500, unit: 'g' }]);
  // Mussarela vai nas duas receitas: dois usos, pela ordem dos dias.
  assert.deepEqual(item(items, 'mussarela').uses.map((u) => u.recipeId), ['lasanha', 'macarrao']);
});

test('receita planejada duas vezes: um uso, com os dois dias', () => {
  const items = shoppingItems(
    [
      { recipeId: 'lasanha', date: SEX },
      { recipeId: 'lasanha', date: SEG },
    ],
    ctx(all),
  );
  assert.deepEqual(item(items, 'massa').uses.map((u) => u.dates), [[SEG, SEX]]);
  assert.deepEqual(item(items, 'tomate').uses.map((u) => u.dates), [[SEG, SEX]]);
  // Quantidade de uma vez feita, não somada pelos dois dias.
  assert.deepEqual(item(items, 'massa').uses.map((u) => u.amounts), [[{ quantity: 1, unit: 'pacote' }]]);
});

test('preparo planejado direto e também usado numa receita', () => {
  const items = shoppingItems(
    [
      { recipeId: 'molho', date: SEG },
      { recipeId: 'lasanha', date: QUA },
    ],
    ctx(all),
  );
  const [use, ...rest] = item(items, 'carne').uses;
  assert.equal(rest.length, 0);
  assert.equal(use.planned, true);
  assert.deepEqual(use.partOf, ['Lasanha']);
  assert.deepEqual(use.dates, [SEG, QUA]);
});

test('ordem alfabética em português; ingrediente repetido na receita é um uso, com as quantidades somadas por unidade', () => {
  const r: RecipeLike = {
    id: 'r',
    name: 'R',
    items: [
      ing('tomate', 1, 'unidade'),
      ing('ovo', 2, 'unidade'),
      ing('carne', 1, 'kg'),
      ing('oleo', null, 'a gosto'),
      ing('carne', 1, 'pacote'),
      ing('ovo', 1, 'unidade'),
    ],
  };
  const items = shoppingItems([{ recipeId: 'r', date: null }], ctx([r]));
  assert.deepEqual(items.map((i) => i.name), ['Carne moída', 'Óleo', 'Ovo', 'Tomate']);
  assert.deepEqual(item(items, 'carne'), {
    ingredientId: 'carne',
    name: 'Carne moída',
    uses: [
      { recipeId: 'r', name: 'R', kind: null, planned: true, partOf: [], dates: [], amounts: [{ quantity: 1, unit: 'kg' }, { quantity: 1, unit: 'pacote' }] },
    ],
  });
  assert.deepEqual(item(items, 'ovo').uses[0].amounts, [{ quantity: 3, unit: 'unidade' }]);
  assert.equal(formatAmounts(item(items, 'carne').uses[0].amounts), '1 kg + 1 pacote');
  assert.equal(formatAmounts(item(items, 'oleo').uses[0].amounts), 'a gosto');
  assert.equal(formatAmounts([{ quantity: null, unit: null }]), '');
});

test('receita só com preparo não gera item vazio; ciclo e receita apagada não travam', () => {
  const combo: RecipeLike = { id: 'combo', name: 'Combo', items: [sub('molho')] };
  const comboItems = shoppingItems([{ recipeId: 'combo', date: null }], ctx([...all, combo]));
  assert.deepEqual(comboItems.map((i) => i.ingredientId), ['carne', 'cebola', 'tomate']);
  assert.deepEqual(item(comboItems, 'carne').uses[0].partOf, ['Combo']);

  const a: RecipeLike = { id: 'a', name: 'A', items: [ing('carne', 1, 'g'), sub('b')] };
  const b: RecipeLike = { id: 'b', name: 'B', items: [ing('tomate', 1, 'unidade'), sub('a')] };
  assert.deepEqual(shoppingItems([{ recipeId: 'a', date: null }], ctx([a, b])).map((i) => i.ingredientId), ['carne', 'tomate']);

  assert.deepEqual(shoppingItems([{ recipeId: 'sumiu', date: null }], ctx(all)), []);
});

test('preparo pronto usado numa receita: os ingredientes dele saem da lista, os da receita ficam', () => {
  const ready = new Set(['molho']);
  const planned = [
    { recipeId: 'lasanha', date: QUA },
    { recipeId: 'macarrao', date: SEX },
  ];
  const items = shoppingItems(planned, ctx(all), ready);
  assert.deepEqual(items.map((i) => i.ingredientId), ['macarrao', 'massa', 'mussarela']);
  assert.deepEqual(readyPrepsUsed(planned, ctx(all), ready), [
    { recipeId: 'molho', name: 'Molho bolonhesa', partOf: ['Lasanha', 'Macarrão à bolonhesa'], dates: [QUA, SEX] },
  ]);
  // Sem o preparo na despensa, nada muda.
  assert.deepEqual(readyPrepsUsed(planned, ctx(all), new Set()), []);
  assert.ok(shoppingItems(planned, ctx(all)).some((i) => i.ingredientId === 'carne'));
});

test('preparo pronto: ingrediente que também é da receita continua na lista, só sem o uso do preparo', () => {
  const arroz: RecipeLike = { id: 'arroz', name: 'Arroz', kind: 'PREP', items: [ing('arroz', 200, 'g'), ing('cebola', 1, 'unidade')] };
  const bife: RecipeLike = { id: 'bife', name: 'Bife acebolado', kind: 'RECIPE', items: [ing('bife', 500, 'g'), ing('cebola', 1, 'unidade'), sub('arroz')] };
  const items = shoppingItems([{ recipeId: 'bife', date: QUA }], ctx([arroz, bife]), new Set(['arroz']));
  assert.deepEqual(items.map((i) => i.ingredientId), ['bife', 'cebola']);
  assert.deepEqual(item(items, 'cebola').uses.map((u) => u.recipeId), ['bife']);
});

test('preparo pronto planejado direto no dia: os ingredientes entram (ele vai ser feito)', () => {
  const ready = new Set(['molho']);
  const planned = [{ recipeId: 'molho', date: SEG }];
  assert.deepEqual(shoppingItems(planned, ctx(all), ready).map((i) => i.ingredientId), ['carne', 'cebola', 'tomate']);
  assert.deepEqual(readyPrepsUsed(planned, ctx(all), ready), []);
});

test('texto para compartilhar: só o que não tem em casa, avulsos misturados em ordem alfabética', () => {
  const items = shoppingItems([{ recipeId: 'lasanha', date: null }], ctx(all));
  const extras = [
    { id: 'e1', name: 'Detergente', quantity: 2, unit: 'unidade', checked: false },
    { id: 'e2', name: 'Esponja', quantity: null, unit: null, checked: true },
  ];
  const text = shoppingListText('Lista', items, new Set(['mussarela', 'carne']), extras);
  assert.equal(text, 'Lista\n\n• Cebola\n• Detergente 2 unidades\n• Massa de lasanha\n• Tomate');
  assert.equal(shoppingListText('Lista', items, new Set(items.map((i) => i.ingredientId)), []), '');
  assert.equal(shoppingListText('Lista', [], new Set(), []), '');
});

test('despensa inicial: riscos das listas desta semana em diante, sem o formato antigo', () => {
  const store = {
    '2026-11-02': { checked: ['velho'], extras: [] },
    '2026-11-09': { checked: ['alho', 'lasanha|massa|pacote'], extras: [] },
    '2026-11-16': { checked: ['alho', 'sal'], extras: [] },
    '2026-11-23': { extras: [] },
  };
  assert.deepEqual(pantryFromLegacyLists(store, '2026-11-09'), { ingredients: ['alho', 'sal'], preps: [] });
  assert.deepEqual(pantryFromLegacyLists({}, '2026-11-09'), { ingredients: [], preps: [] });
});

test('normalizeSearch ignora acentos, maiúsculas, hífens e espaços repetidos', () => {
  assert.ok(normalizeSearch('Pimenta-da-jamaica').includes(normalizeSearch('pimenta da')));
  assert.ok(normalizeSearch('Páprica doce').includes(normalizeSearch('PAPRICA')));
  assert.ok(normalizeSearch('Grão-de-bico').includes(normalizeSearch('grao  de')));
  assert.equal(normalizeSearch('  -Pimenta–rosa- '), 'pimenta rosa');
});

test('formatQuantity mostra 0,5 e 0,25 como fração', () => {
  assert.equal(formatQuantity(0.5, 'unidade'), '1/2 unidade');
  assert.equal(formatQuantity(0.25, 'xícara'), '1/4 xícara');
  assert.equal(formatQuantity(0.5, null), '1/2');
  assert.equal(formatQuantity(1.5, 'unidade'), '1,5 unidade');
  assert.equal(formatQuantity(0.75, 'unidade'), '0,75 unidade');
});

test('formatQuantity flexiona a unidade no plural a partir de 2 e mostra kg e l', () => {
  assert.equal(formatQuantity(1, 'dente'), '1 dente');
  assert.equal(formatQuantity(2, 'dente'), '2 dentes');
  assert.equal(formatQuantity(3, 'colher (sopa)'), '3 colheres (sopa)');
  assert.equal(formatQuantity(2.5, 'xícara'), '2,5 xícaras');
  assert.equal(formatQuantity(500, 'g'), '500 g');
  assert.equal(formatQuantity(1000, 'g'), '1 kg');
  assert.equal(formatQuantity(2000, 'ml'), '2 l');
});

test('lista salva no celular: sem os dias certos não há lista; itens estranhos são descartados', () => {
  const extra = { id: 'e1', name: 'Detergente', quantity: null, unit: null, checked: false };
  assert.deepEqual(parseActiveList({ start: SEG, end: SEX, extras: [extra, { name: 'sem id' }], removed: ['alho', 3] }), {
    start: SEG,
    end: SEX,
    extras: [extra],
    removed: ['alho'],
  });
  assert.deepEqual(parseActiveList({ start: SEG, end: SEG }), { start: SEG, end: SEG, extras: [], removed: [] });
  assert.equal(parseActiveList(null), null);
  assert.equal(parseActiveList({ start: SEX, end: SEG }), null);
  assert.equal(parseActiveList({ start: '23/11', end: SEX }), null);
});

test('listas por semana antigas: a desta semana vira a lista em andamento, se tinha algo mexido', () => {
  const extra = { id: 'e1', name: 'Detergente', quantity: null, unit: null, checked: true };
  const store = {
    '2026-11-16': { extras: [extra], removed: [] },
    '2026-11-23': { extras: [], removed: ['alho'] },
    '2026-11-30': { extras: [extra], removed: [] },
  };
  assert.deepEqual(activeListFromLegacy(store, '2026-11-23', '2026-11-29'), { start: '2026-11-23', end: '2026-11-29', extras: [], removed: ['alho'] });
  assert.equal(activeListFromLegacy({ '2026-11-23': { extras: [], removed: [] } }, '2026-11-23', '2026-11-29'), null);
  assert.equal(activeListFromLegacy({}, '2026-11-23', '2026-11-29'), null);
});

test('itens da lista: tirados não aparecem, avulso igual a ingrediente da lista vale uma vez', () => {
  const items = shoppingItems([{ recipeId: 'lasanha', date: QUA }], ctx(all));
  const extras = [
    { id: 'e1', name: 'Detergente', quantity: null, unit: null, checked: false },
    { id: 'e2', name: 'Mussarela', quantity: null, unit: null, checked: false, ingredientId: 'mussarela' },
    { id: 'e3', name: 'Ovo', quantity: null, unit: null, checked: true, ingredientId: 'ovo' },
  ];
  const list = { extras, removed: ['cebola'] };
  const { listed, extras: shown } = visibleListItems(items, list);
  assert.deepEqual(listed.map((i) => i.ingredientId), ['carne', 'massa', 'mussarela', 'tomate']);
  assert.deepEqual(shown.map((e) => e.id), ['e1', 'e3']);
});

test('só preparos (sem outros preparos dentro) podem virar ingrediente, e nunca de si mesmos', () => {
  const typed = all.map((r) => ({ ...r, kind: r.kind! }));
  assert.deepEqual(allowedSubRecipes(typed, 'lasanha').map((r) => r.id), ['molho']);
  assert.deepEqual(allowedSubRecipes(typed, 'molho').map((r) => r.id), []);
  // preparo antigo que usa outro preparo não é oferecido
  const legacy = { id: 'x', name: 'X', kind: 'PREP' as const, items: [sub('molho')] };
  assert.deepEqual(allowedSubRecipes([...typed, legacy], 'nova').map((r) => r.id), ['molho']);
});

test('dados antigos: quem é usado como ingrediente (e não usa nenhum) vira preparo', () => {
  assert.equal(inferKind(molho, all), 'PREP');
  assert.equal(inferKind(lasanha, all), 'RECIPE');
  assert.equal(inferKind(macarrao, all), 'RECIPE');
});

test('busca para sugestões: igual, começa com, palavra que começa, contém; com limite', () => {
  const list = ['Pimenta-do-reino', 'Arroz integral', 'Farinha de arroz', 'Arroz', 'Carroça', 'Feijão'].map((name) => ({ name }));
  assert.deepEqual(
    searchByName(list, 'arroz', 10).map((i) => i.name),
    ['Arroz', 'Arroz integral', 'Farinha de arroz'],
  );
  assert.deepEqual(searchByName(list, 'arr', 10).map((i) => i.name), ['Arroz', 'Arroz integral', 'Farinha de arroz', 'Carroça']);
  assert.deepEqual(searchByName(list, 'arr', 2).map((i) => i.name), ['Arroz', 'Arroz integral']);
  // Sem acento, maiúsculas ou hífen.
  assert.deepEqual(searchByName(list, 'FEIJAO', 10).map((i) => i.name), ['Feijão']);
  assert.deepEqual(searchByName(list, 'do reino', 10).map((i) => i.name), ['Pimenta-do-reino']);
  assert.deepEqual(searchByName(list, '  ', 10), []);
});
