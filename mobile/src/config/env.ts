import Constants from 'expo-constants';

// Expo inlines EXPO_PUBLIC_* variables at build time, so each one must be read
// as a literal `process.env.EXPO_PUBLIC_X` (no dynamic lookups).
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
const developmentHost = Constants.expoConfig?.hostUri
  ?.replace(/^https?:\/\//, '')
  .replace(/:\d+$/, '');
const localApiUrl = /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.0\.2\.2)(?=[:/]|$)/i;
const shouldUseDevelopmentHost =
  !configuredApiUrl ||
  configuredApiUrl.includes('YOUR_LAN_IP') ||
  (Boolean(developmentHost) && localApiUrl.test(configuredApiUrl));

export const env = {
  apiUrl: shouldUseDevelopmentHost
    ? `http://${developmentHost ?? 'localhost'}:8000/api/v1`
    : configuredApiUrl,
  /** Real API by default; mock mode must be explicitly enabled for demos. */
  useMock: process.env.EXPO_PUBLIC_USE_MOCK === 'true',
};
