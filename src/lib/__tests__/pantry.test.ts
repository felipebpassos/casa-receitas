/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INGREDIENT_CATEGORIES, toCategory } from '../categories.ts';
import { groupByCategory, STARTER_KIT } from '../pantry.ts';

const catalog = JSON.parse(readFileSync(new URL('../../data/catalog.json', import.meta.url), 'utf8')) as {
  id: string;
  name: string;
  category: string;
}[];

test('todo ingrediente do catálogo embutido tem uma categoria conhecida', () => {
  const unknown = catalog.filter((i) => !(INGREDIENT_CATEGORIES as readonly string[]).includes(i.category));
  assert.deepEqual(unknown, []);
});

test('Básico: água, água quente, sal, açúcar e óleo', () => {
  const basics = catalog.filter((i) => i.category === 'basics').map((i) => i.name);
  assert.deepEqual(basics.sort(), ['Açúcar', 'Água', 'Água quente', 'Óleo', 'Sal'].sort());
});

test('kit inicial aponta para ingredientes do catálogo, sem repetir', () => {
  const ids = new Set(catalog.map((i) => i.id));
  assert.deepEqual(STARTER_KIT.filter((id) => !ids.has(id)), []);
  assert.equal(new Set(STARTER_KIT).size, STARTER_KIT.length);
});

test('toCategory: valor desconhecido ou ausente usa o reserva', () => {
  assert.equal(toCategory('dairy'), 'dairy');
  assert.equal(toCategory('basics'), 'basics');
  assert.equal(toCategory('queijos'), 'other');
  assert.equal(toCategory(undefined, 'produce'), 'produce');
  assert.equal(toCategory(null), 'other');
});

test('groupByCategory: ordem das seções, ordem dos itens mantida e sem seções vazias', () => {
  const shelves = groupByCategory([
    { id: 'sal', category: 'basics' as const },
    { id: 'orégano', category: 'spices' as const },
    { id: 'alface', category: 'produce' as const },
    { id: 'alho', category: 'produce' as const },
    { id: 'arroz', category: 'grains' as const },
    { id: 'leite', category: 'dairy' as const },
  ]);
  assert.deepEqual(
    shelves.map((s) => [s.category, s.items.map((i) => i.id)]),
    [
      ['produce', ['alface', 'alho']],
      ['grains', ['arroz']],
      ['dairy', ['leite']],
      ['spices', ['orégano']],
      ['basics', ['sal']],
    ],
  );
  assert.deepEqual(groupByCategory([]), []);
});
