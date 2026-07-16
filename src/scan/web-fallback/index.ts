/**
 * Optional web decoder fallback injection contract.
 * v1 does not ship a bundled WASM/JS decoder — inject your own.
 */
import type { ScanResult } from '../../types';
import { createQRError } from '../../types';

export type WebFallbackDecoder = {
  detect: (imageData: unknown) => Promise<Array<{ rawValue: string }>>;
};

let injected: WebFallbackDecoder | null = null;

export function setWebFallbackDecoder(decoder: WebFallbackDecoder | null): void {
  injected = decoder;
}

export function getWebFallbackDecoder(): WebFallbackDecoder | null {
  return injected;
}

export async function detectWithFallback(imageData: unknown): Promise<ScanResult[]> {
  if (!injected) {
    throw createQRError(
      'unsupported-provider',
      'No web fallback decoder injected. Call setWebFallbackDecoder(...) first.',
      { provider: 'web', recoverable: true },
    );
  }
  const codes = await injected.detect(imageData);
  return codes.map((code) => ({
    value: code.rawValue,
    format: 'qr' as const,
    timestamp: Date.now(),
    provider: 'web' as const,
  }));
}

export type { ScanResult };
