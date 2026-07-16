import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createScannerPolicy } from '../src/scan/policy';
import type { ScanResult } from '../src/types';

function result(value: string, timestamp = 1): ScanResult {
  return {
    value,
    format: 'qr',
    timestamp,
    provider: 'vision-camera',
  };
}

describe('createScannerPolicy', () => {
  it('one-shot accepts once then pauses scanning', () => {
    const policy = createScannerPolicy({ mode: 'one-shot', dedupe: true, cooldownMs: 1000 });
    policy.dispatch({ type: 'start' });
    const first = policy.dispatch({ type: 'detection', result: result('A', 10) });
    assert.equal(first?.value, 'A');
    assert.equal(policy.getState().isScanning, false);
    const second = policy.dispatch({ type: 'detection', result: result('B', 20) });
    assert.equal(second, null);
    policy.dispatch({ type: 'reset' });
    const third = policy.dispatch({ type: 'detection', result: result('B', 30) });
    assert.equal(third?.value, 'B');
  });

  it('continuous dedupes within cooldown', () => {
    let t = 1000;
    const policy = createScannerPolicy({
      mode: 'continuous',
      cooldownMs: 500,
      dedupe: true,
      now: () => t,
    });
    policy.dispatch({ type: 'start' });
    assert.equal(policy.dispatch({ type: 'detection', result: result('X') })?.value, 'X');
    t += 100;
    assert.equal(policy.dispatch({ type: 'detection', result: result('X') }), null);
    t += 500;
    assert.equal(policy.dispatch({ type: 'detection', result: result('X') })?.value, 'X');
  });

  it('pause blocks detections until resume', () => {
    const policy = createScannerPolicy({ mode: 'continuous' });
    policy.dispatch({ type: 'start' });
    policy.dispatch({ type: 'pause' });
    assert.equal(policy.dispatch({ type: 'detection', result: result('Z') }), null);
    policy.dispatch({ type: 'resume' });
    assert.equal(policy.dispatch({ type: 'detection', result: result('Z') })?.value, 'Z');
  });
});
