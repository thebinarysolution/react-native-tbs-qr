import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getCameraPermissionDriver,
  setCameraPermissionDriver,
} from '../src/permissions/driver';
import type { QRPermissionStatus } from '../src/types';

describe('permission driver registry', () => {
  it('stores and clears a custom driver', async () => {
    const previous = getCameraPermissionDriver();
    let status: QRPermissionStatus = 'denied';
    setCameraPermissionDriver({
      getStatus: async () => status,
      request: async () => {
        status = 'granted';
        return status;
      },
    });
    assert.equal(await getCameraPermissionDriver()!.getStatus(), 'denied');
    assert.equal(await getCameraPermissionDriver()!.request(), 'granted');
    setCameraPermissionDriver(previous);
    assert.equal(getCameraPermissionDriver(), previous);
  });
});
