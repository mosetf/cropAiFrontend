import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/results/[id]/page.tsx', import.meta.url), 'utf8');

test('past-window results are labeled historical and no longer present tips or risk as current', () => {
  assert.match(source, /harvest_window_status === 'window_passed'/);
  assert.match(source, /Historical estimate/);
  assert.match(source, /!historical && prediction\.ai_recommendations/);
  assert.match(source, /!historical && \(\s*<Group title="Risk">/);
});
