import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createEstimateSubmission, estimateFailure } from '../lib/estimate-submit.ts';

test('a second submit while the first is pending does not issue another POST', async () => {
  let release;
  let calls = 0;
  const pending = new Promise(resolve => { release = resolve; });
  const submit = createEstimateSubmission({
    send: () => { calls++; return pending; },
    onState: () => {},
    onSuccess: () => {},
  });
  const first = submit({ location: 'Nakuru' });
  const duplicate = submit({ location: 'Nakuru' });
  release(17);
  await Promise.all([first, duplicate]);
  assert.equal(calls, 1);
});

test('a retryable failure keeps inputs and allows one explicit retry', async () => {
  const states = [];
  const payloads = [];
  const results = [];
  const input = { location: 'Nakuru', soil_ph: 6.4 };
  const submit = createEstimateSubmission({
    send: async values => {
      payloads.push(values);
      if (payloads.length === 1) throw { response: { status: 503 } };
      return 29;
    },
    onState: state => states.push(state),
    onSuccess: id => results.push(id),
  });
  await submit(input);
  assert.equal(states.at(-1)?.phase, 'retry');
  assert.equal(payloads.length, 1, 'failure should not auto-retry');
  await submit(input);
  assert.deepEqual(payloads, [input, input]);
  assert.deepEqual(results, [29]);
  assert.deepEqual(states.map(s => s.phase), ['submitting', 'retry', 'submitting']);
});

test('validation keeps error details but is not offered as a network retry', () => {
  const error = estimateFailure({ response: { status: 400, data: { soil_ph: ['Invalid pH'] } } });
  assert.equal(error.phase, 'error');
  assert.match(error.message, /Invalid pH/);
});

test('a dropped connection warns the estimate might already be saved', () => {
  assert.match(estimateFailure(new Error('network')).message, /may already be saved/i);
});

test('form wires the submission guard and live retry states into existing controls', () => {
  const page = readFileSync(new URL('../app/predict/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /createEstimateSubmission\(/);
  assert.match(page, /aria-busy=\{isLoading\}/);
  assert.match(page, /Try again/);
  assert.match(page, /aria-live="polite"/);
});
