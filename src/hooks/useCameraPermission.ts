import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { QRPermissionStatus, UseCameraPermissionResult } from '../types';

import {
  getCameraPermissionStatus,
  openAppSettings,
  requestCameraPermission,
} from '../permissions/camera';

/**
 * Camera permission hook with refresh on AppState active (e.g. return from Settings).
 */
export function useCameraPermission(): UseCameraPermissionResult {
  const [status, setStatus] = useState<QRPermissionStatus>('undetermined');

  const refresh = useCallback(async () => {
    const next = await getCameraPermissionStatus();
    setStatus(next);
    return next;
  }, []);

  const request = useCallback(async () => {
    const next = await requestCameraPermission();
    setStatus(next);
    return next;
  }, []);

  const openSettings = useCallback(async () => {
    await openAppSettings();
  }, []);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });
    return () => {
      sub.remove();
    };
  }, [refresh]);

  return { status, request, openSettings, refresh };
}
