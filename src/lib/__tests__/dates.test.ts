/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, monthLabel, monthWeeks, rangeLabel, startOfMonth, weekLabel } from '../dates.ts';

test('rótulo do intervalo de dias (virando o ano)', () => {
  assert.equal(rangeLabel('2026-12-15', '2026-12-21'), '15/12 a 21/12');
  assert.equal(rangeLabel('2026-12-15', '2026-12-15'), '15/12');
  assert.equal(weekLabel('2026-12-28'), '28/12 a 03/01');
});

test('início do mês e meses seguintes/anteriores (virando o ano)', () => {
  assert.equal(startOfMonth('2026-11-27'), '2026-11-01');
  assert.equal(addMonths('2026-11-27', 1), '2026-12-01');
  assert.equal(addMonths('2026-12-01', 1), '2027-01-01');
  assert.equal(addMonths('2026-01-31', -1), '2025-12-01');
});

test('nome do mês com ano', () => {
  assert.equal(monthLabel('2026-11-27'), 'Novembro de 2026');
  assert.equal(monthLabel('2027-03-01'), 'Março de 2027');
});

test('semanas do calendário do mês começam na segunda e cobrem o mês inteiro', () => {
  // Novembro de 2026 começa num domingo e termina numa segunda: 6 linhas.
  assert.deepEqual(monthWeeks('2026-11-15'), ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
  // Fevereiro de 2027 vai de segunda a domingo: 4 linhas certinhas.
  assert.deepEqual(monthWeeks('2027-02-10'), ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22']);
});
