import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const load = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('first delivery opens directly, with history and receipt details secondary', () => {
  const page = load('../app/harvest/tea/page.tsx');
  assert.doesNotMatch(page, /Open log/);
  assert.match(page, /Record a delivery/);
  assert.match(page, /<details[\s\S]*?Receipt reference/);
  assert.match(page, /deliveryScope\(plot, date\)/);
  assert.match(page, /View delivery history/);
});

test('home names separate estimate and tea actions; crop picker groups tools', () => {
  const home = load('../app/dashboard/page.tsx');
  assert.match(home, /href="\/predict"[\s\S]*?New estimate/);
  assert.match(home, /href="\/harvest\/tea"[\s\S]*?Record tea delivery/);
  const crop = load('../app/predict/page.tsx');
  assert.match(crop, /<optgroup label="Seasonal estimates"/);
  assert.match(crop, /<optgroup label="Harvest tools and crop information"/);
  assert.match(crop, /Back to seasonal estimates/);
});

test('a first delivery uses its own date and normalized plot, without an open history scope', async () => {
  const { deliveryScope } = await import('../lib/tea-delivery-scope.ts');
  assert.deepEqual(deliveryScope('  North  ', '2026-12-20'), { plot: 'North', month: '2026-12' });
  assert.equal(deliveryScope('  ', '2026-12-20'), null);
  assert.equal(deliveryScope('North', '2026-02-30'), null);
});
