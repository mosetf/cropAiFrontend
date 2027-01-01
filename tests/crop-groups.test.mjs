import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
test('non-estimate options bypass submission and display the selected county evidence', () => {
  const page = read('../app/predict/page.tsx');
  assert.match(page, /if \(!canEstimate\) return;/);
  assert.match(page, /!canEstimate &&/);
  assert.match(page, /County evidence/);
  assert.match(page, /canEstimate && \(/);
});
test('legacy non-seasonal records do not show a misleading planting-derived window', () => {
  const page = read('../app/results/[id]/page.tsx');
  assert.match(page, /harvest_window_status === 'not_applicable'/);
  assert.match(page, /Earlier prototype record/);
});
