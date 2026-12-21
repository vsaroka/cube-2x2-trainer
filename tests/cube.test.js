import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CubeState, parse, invert } from '../js/cube.js';

const solvedAfter = (moves) => { const c = new CubeState(); c.run(moves); return c.isSolved(); };

test('одиночный ход разбирает кубик', () => {
  for (const f of ['R', 'U', 'F', 'D']) assert.equal(solvedAfter(parse(f)), false, f);
});

test('четыре одинаковых хода возвращают кубик', () => {
  for (const f of ['R', 'U', 'F', 'D', "R'", 'L', 'B']) assert.ok(solvedAfter(parse(f, 4)), f);
});

test('пиф-паф 6 раз = собранный кубик, меньше — нет', () => {
  assert.ok(solvedAfter(parse("R U R' U'", 6)));
  for (let n = 1; n < 6; n++) assert.equal(solvedAfter(parse("(R U R' U')×" + n)), false, String(n));
});

test('T-perm дважды = собранный кубик', () => {
  const t = "R U R' U' R' F R2 U' R' U' R U R' F'";
  assert.equal(solvedAfter(parse(t)), false);
  assert.ok(solvedAfter(parse(t, 2)));
});

test('формула + обратная = собранный кубик', () => {
  const m = parse("(R U R' U')×2 D (R U R' U')×4 F2 R'");
  assert.ok(solvedAfter([...m, ...invert(m)]));
});

test('все формулы в stages.json разбираются', () => {
  const data = JSON.parse(readFileSync(new URL('../data/stages.json', import.meta.url)));
  for (const s of data.stages) {
    for (const a of [...(s.cases || []), ...(s.algorithms || [])]) parse(a.moves || '', a.repeat ?? 1);
  }
});
