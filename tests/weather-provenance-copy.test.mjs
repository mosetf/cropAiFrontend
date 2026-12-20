import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const page = readFileSync(new URL('../app/results/[id]/page.tsx', import.meta.url), 'utf8');

test('forecast fallback copy warns before weather-dependent decisions', () => {
  assert.match(page, /prediction\.fallback_used\s*\?\s*'This estimate used fallback weather data or rule-based advice\. Check your local forecast/);
});

test('non-fallback copy does not promise live measurements', () => {
  assert.match(page, /:\s*'Weather figures are estimates, not on-farm measurements\./);
  assert.doesNotMatch(page, /Weather and advice came from live sources/);
});
