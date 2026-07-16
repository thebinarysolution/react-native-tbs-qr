import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useQRScanner } from '../../hooks/useQRScanner';
import type { QRScannerProps, ScanResult } from '../../types';
import { createQRError } from '../../types';

/**
 * Web BarcodeDetector adapter for react-native-web / browser builds.
 * Requires `navigator.mediaDevices` and `BarcodeDetector`.
 */
export type WebQRScannerProps = QRScannerProps & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  videoConstraints?: Record<string, unknown>;
};

type DetectedCode = {
  rawValue?: string;
  boundingBox?: { x: number; y: number; width: number; height: number };
  cornerPoints?: Array<{ x: number; y: number }>;
};

type BarcodeDetectorLike = {
  detect: (source: unknown) => Promise<DetectedCode[]>;
};

type MediaStreamLike = {
  getTracks: () => Array<{ stop: () => void }>;
};

export function WebQRScanner(props: WebQRScannerProps) {
  const {
    onScan,
    onError,
    paused,
    mode = 'one-shot',
    cooldownMs,
    dedupe,
    isActive: isActiveProp,
    style,
    children,
    videoConstraints,
  } = props;

  const videoRef = useRef<{ play: () => Promise<void>; srcObject: unknown } | null>(null);
  const { isScanning, ingest } = useQRScanner({
    mode,
    cooldownMs,
    dedupe,
    isActive: isActiveProp ?? !paused,
    onScan,
  });

  useEffect(() => {
    const active = (isActiveProp ?? !paused) && isScanning;
    if (!active) {
      return;
    }

    const g = globalThis as typeof globalThis & {
      document?: {
        createElement: (tag: string) => {
          setAttribute: (name: string, value: string) => void;
          muted: boolean;
          srcObject: unknown;
          play: () => Promise<void>;
        };
      };
      navigator?: {
        mediaDevices?: {
          getUserMedia: (constraints: unknown) => Promise<MediaStreamLike>;
        };
      };
      BarcodeDetector?: new (options: { formats: string[] }) => BarcodeDetectorLike;
      requestAnimationFrame?: (cb: () => void) => number;
      cancelAnimationFrame?: (id: number) => void;
    };

    if (!g.document || !g.navigator?.mediaDevices?.getUserMedia) {
      onError?.(
        createQRError('unsupported-provider', 'Web QR scanner requires a browser DOM environment', {
          provider: 'web',
        }),
      );
      return;
    }

    if (!g.BarcodeDetector) {
      onError?.(
        createQRError(
          'unsupported-provider',
          'BarcodeDetector is unavailable. Use scan/web-fallback or a supported browser.',
          { provider: 'web', recoverable: true },
        ),
      );
      return;
    }

    let cancelled = false;
    let stream: MediaStreamLike | null = null;
    let raf = 0;
    const detector = new g.BarcodeDetector({ formats: ['qr_code'] });
    const requestFrame = g.requestAnimationFrame ?? ((cb: () => void) => setTimeout(cb, 32) as unknown as number);
    const cancelFrame = g.cancelAnimationFrame ?? clearTimeout;

    async function start() {
      try {
        stream = await g.navigator!.mediaDevices!.getUserMedia({
          video: videoConstraints ?? { facingMode: 'environment' },
          audio: false,
        });
        const video = g.document!.createElement('video');
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        video.srcObject = stream;
        videoRef.current = video;
        await video.play();

        const tick = async () => {
          if (cancelled || !videoRef.current) {
            return;
          }
          try {
            const codes = await detector.detect(videoRef.current);
            for (const code of codes) {
              if (!code.rawValue) {
                continue;
              }
              const result: ScanResult = {
                value: code.rawValue,
                format: 'qr',
                bounds: code.boundingBox,
                cornerPoints:
                  code.cornerPoints && code.cornerPoints.length >= 4
                    ? [
                        code.cornerPoints[0]!,
                        code.cornerPoints[1]!,
                        code.cornerPoints[2]!,
                        code.cornerPoints[3]!,
                      ]
                    : undefined,
                coordinateSpace: 'view',
                timestamp: Date.now(),
                provider: 'web',
              };
              ingest(result);
            }
          } catch {
            // ignore transient detect errors
          }
          raf = requestFrame(() => {
            void tick();
          });
        };
        raf = requestFrame(() => {
          void tick();
        });
      } catch (cause) {
        onError?.(
          createQRError('camera-in-use', 'Unable to open web camera stream', {
            provider: 'web',
            cause,
          }),
        );
      }
    }

    void start();

    return () => {
      cancelled = true;
      cancelFrame(raf as never);
      stream?.getTracks().forEach((track) => track.stop());
      videoRef.current = null;
    };
  }, [isActiveProp, paused, isScanning, ingest, onError, videoConstraints]);

  return <View style={[styles.fill, style]}>{children}</View>;
}

export const QRScanner = WebQRScanner;

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
});
