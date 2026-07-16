import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ScanResult, UseQRScannerOptions, UseQRScannerResult } from '../types';

import { createScannerPolicy, type ScannerPolicy } from '../scan/policy';
import type { ScannerPolicyState } from '../scan/policy';

/**
 * Provider-neutral scanner hook. Adapters feed detections via the returned `ingest` helper
 * (also available for tests). Camera preview is supplied by provider subpaths.
 */
export function useQRScanner(options: UseQRScannerOptions = {}): UseQRScannerResult & {
  ingest: (result: ScanResult) => void;
} {
  const {
    mode = 'one-shot',
    cooldownMs = 1500,
    dedupe = true,
    onScan,
    isActive: isActiveOption = true,
  } = options;

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const policyRef = useRef<ScannerPolicy | null>(null);
  if (policyRef.current === null) {
    policyRef.current = createScannerPolicy({ mode, cooldownMs, dedupe });
  }

  const [snapshot, setSnapshot] = useState(() => policyRef.current!.getState());

  useEffect(() => {
    const policy = policyRef.current!;
    return policy.subscribe((next: ScannerPolicyState, accepted: ScanResult | null) => {
      setSnapshot(next);
      if (accepted) {
        onScanRef.current?.(accepted);
      }
    });
  }, []);

  useEffect(() => {
    const policy = policyRef.current!;
    if (isActiveOption) {
      policy.dispatch({ type: 'start' });
    } else {
      policy.dispatch({ type: 'pause' });
    }
  }, [isActiveOption]);

  const start = useCallback(() => {
    policyRef.current!.dispatch({ type: 'start' });
  }, []);
  const stop = useCallback(() => {
    policyRef.current!.dispatch({ type: 'stop' });
  }, []);
  const pause = useCallback(() => {
    policyRef.current!.dispatch({ type: 'pause' });
  }, []);
  const resume = useCallback(() => {
    policyRef.current!.dispatch({ type: 'resume' });
  }, []);
  const ingest = useCallback((result: ScanResult) => {
    policyRef.current!.dispatch({ type: 'detection', result });
  }, []);

  return useMemo(
    () => ({
      lastResult: snapshot.lastResult,
      isScanning: snapshot.isScanning,
      isActive: snapshot.isActive,
      start,
      stop,
      pause,
      resume,
      ingest,
    }),
    [snapshot, start, stop, pause, resume, ingest],
  );
}
