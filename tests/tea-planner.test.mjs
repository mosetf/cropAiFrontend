import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('tea selection leads to the private planner, not Coffee', () => {
  assert.match(read('../app/predict/page.tsx'), /formData\.crop === 'tea'[\s\S]*?href="\/harvest\/tea"/);
});

test('planner wires delivery, correction, and month totals into actual controls', () => {
  const page = read('../app/harvest/tea/page.tsx');
  assert.match(page, /<ProtectedRoute>/);
  assert.match(page, /apiClient\.post\(ROOT,/);
  assert.match(page, /apiClient\.delete/);
  assert.match(page, /confirm_zero/);
  assert.match(page, /historical_median_kg/);
});
