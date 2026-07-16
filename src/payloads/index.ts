/**
 * Payload serializers (`react-native-tbs-qr/payloads`).
 * Serialize only — never auto-act on Wi-Fi, payments, or OTP secrets.
 */
export { text, bytes } from './text';
export { url, email, tel, sms, geo } from './contact';
export type { EmailPayload, SmsPayload, GeoPayload } from './contact';
export { wifi } from './wifi';
export type { WifiPayload, WifiSecurity } from './wifi';
export { vcard } from './vcard';
export type { VCardInput } from './vcard';
export { otpauth } from './otpauth';
export type { OtpAuthPayload } from './otpauth';
