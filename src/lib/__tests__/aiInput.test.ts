/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyDishInput, MAX_ADJUSTMENT, SHORT_REQUEST_MAX, withAdjustments } from '../aiInput.ts';

const LABEL = 'AJUSTES PEDIDOS (todos valem; se um contradizer outro, vale o último):';

test('ajustes: vão no fim do pedido, somados na ordem', () => {
  assert.equal(withAdjustments('algo leve', ['  sem   carne '], 300), `algo leve\n\n${LABEL} sem carne`);
  assert.equal(withAdjustments('', ['com manga', 'é camarão, não peixe'], 300), `${LABEL} com manga; é camarão, não peixe`);
});

test('sem ajustes: o pedido fica como está', () => {
  assert.equal(withAdjustments(' algo leve ', ['   '], 300), 'algo leve');
  assert.equal(withAdjustments('algo leve', [], 300), 'algo leve');
});

test('ajustes: cabem no limite cortando o pedido e depois os ajustes mais antigos', () => {
  const out = withAdjustments('x'.repeat(300), ['com manga'], 300);
  assert.equal(out.length <= 300, true);
  assert.equal(out.endsWith(`${LABEL} com manga`), true);
  const many = withAdjustments('', ['a'.repeat(150), 'b'.repeat(100), 'sem coentro'], 300);
  assert.equal(many.length <= 300, true);
  assert.equal(many, `${LABEL} ${'b'.repeat(100)}; sem coentro`);
  assert.equal(withAdjustments('algo', ['a'.repeat(400)], 8000).endsWith('a'.repeat(MAX_ADJUSTMENT)), true);
});

test('pedido curto: a IA cria a receita', () => {
  assert.deepEqual(classifyDishInput('  lasanha de berinjela bem cremosa '), { mode: 'request', text: 'lasanha de berinjela bem cremosa' });
  assert.deepEqual(classifyDishInput('bolo de cenoura\ncom cobertura'), { mode: 'request', text: 'bolo de cenoura\ncom cobertura' });
});

test('receita colada: texto longo ou com várias linhas', () => {
  const long = 'Misture '.repeat(40);
  assert.equal(long.trim().length > SHORT_REQUEST_MAX, true);
  assert.equal(classifyDishInput(long).mode, 'paste');
  assert.equal(classifyDishInput('Bolo\n2 ovos\n1 xícara de farinha').mode, 'paste');
});

test('link: separa o endereço do texto colado junto', () => {
  assert.deepEqual(classifyDishInput('https://youtu.be/abc123'), { mode: 'link', url: 'https://youtu.be/abc123', text: '' });
  assert.deepEqual(classifyDishInput('Olha essa: https://www.tiktok.com/@ana/video/1. Muito boa!'), {
    mode: 'link',
    url: 'https://www.tiktok.com/@ana/video/1',
    text: 'Olha essa: . Muito boa!',
  });
  assert.deepEqual(classifyDishInput('www.tudogostoso.com.br/receita/123\nIngredientes: 2 ovos'), {
    mode: 'link',
    url: 'www.tudogostoso.com.br/receita/123',
    text: 'Ingredientes: 2 ovos',
  });
});

test('link ganha de texto longo (o texto vai junto com ele)', () => {
  const caption = 'Ingredientes: '.repeat(30);
  const input = classifyDishInput(`https://www.instagram.com/p/xyz/\n${caption}`);
  assert.equal(input.mode, 'link');
  assert.equal(input.mode === 'link' && input.text, caption.trim());
});
