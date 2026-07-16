import type { ScanOptions, ScanResult } from '../types';

export type ScannerPolicyState = {
  isActive: boolean;
  isScanning: boolean;
  lastResult: ScanResult | null;
  mode: NonNullable<ScanOptions['mode']>;
};

export type ScannerPolicyEvent =
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'reset' }
  | { type: 'detection'; result: ScanResult };

export type ScannerPolicyConfig = {
  mode?: ScanOptions['mode'];
  cooldownMs?: number;
  dedupe?: boolean;
  now?: () => number;
};

function bytesToKey(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

function resultKey(result: ScanResult): string {
  if (result.rawBytes && result.rawBytes.byteLength > 0) {
    return `${result.format}:${bytesToKey(result.rawBytes)}`;
  }
  return `${result.format}:${result.value}`;
}

/**
 * Provider-neutral scan state machine: one-shot, continuous, pause/resume, dedupe.
 * Pure TypeScript — camera adapters call `dispatch` with detections.
 */
export function createScannerPolicy(config: ScannerPolicyConfig = {}) {
  const mode = config.mode ?? 'one-shot';
  const cooldownMs = config.cooldownMs ?? 1500;
  const dedupe = config.dedupe ?? true;
  const now = config.now ?? (() => Date.now());

  let state: ScannerPolicyState = {
    isActive: false,
    isScanning: false,
    lastResult: null,
    mode,
  };

  let lastKey: string | null = null;
  let lastAcceptedAt = 0;
  const listeners = new Set<(state: ScannerPolicyState, accepted: ScanResult | null) => void>();

  function emit(accepted: ScanResult | null): void {
    const snapshot = { ...state };
    for (const listener of listeners) {
      listener(snapshot, accepted);
    }
  }

  function setState(patch: Partial<ScannerPolicyState>): void {
    state = { ...state, ...patch };
  }

  function shouldAccept(result: ScanResult): boolean {
    if (!state.isActive || !state.isScanning) {
      return false;
    }
    const key = resultKey(result);
    const t = now();
    if (dedupe && key === lastKey && t - lastAcceptedAt < cooldownMs) {
      return false;
    }
    lastKey = key;
    lastAcceptedAt = t;
    return true;
  }

  function dispatch(event: ScannerPolicyEvent): ScanResult | null {
    switch (event.type) {
      case 'start':
      case 'resume':
        setState({ isActive: true, isScanning: true });
        emit(null);
        return null;
      case 'pause':
        setState({ isScanning: false });
        emit(null);
        return null;
      case 'stop':
        setState({ isActive: false, isScanning: false });
        emit(null);
        return null;
      case 'reset':
        lastKey = null;
        lastAcceptedAt = 0;
        setState({ lastResult: null, isActive: true, isScanning: true });
        emit(null);
        return null;
      case 'detection': {
        if (!shouldAccept(event.result)) {
          return null;
        }
        setState({ lastResult: event.result });
        if (mode === 'one-shot') {
          setState({ isScanning: false });
        }
        emit(event.result);
        return event.result;
      }
      default:
        return null;
    }
  }

  return {
    getState: (): ScannerPolicyState => ({ ...state }),
    dispatch,
    subscribe(listener: (state: ScannerPolicyState, accepted: ScanResult | null) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type ScannerPolicy = ReturnType<typeof createScannerPolicy>;
