export type QRPermissionStatus =
  | 'granted'
  | 'denied'
  | 'blocked'
  | 'unavailable'
  | 'undetermined';

export type UseCameraPermissionResult = {
  status: QRPermissionStatus;
  request: () => Promise<QRPermissionStatus>;
  openSettings: () => Promise<void>;
  refresh: () => Promise<QRPermissionStatus>;
};
