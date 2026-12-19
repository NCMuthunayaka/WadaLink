module.exports = ({ config }) => {
  const mapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const buildProfile = process.env.EAS_BUILD_PROFILE;

  // Public APKs must not bake in a development computer/emulator address.
  // EXPO_PUBLIC_* values are compiled into the JS bundle at build time.
  if (buildProfile && buildProfile !== 'development') {
    if (!apiUrl) {
      throw new Error(
        `EXPO_PUBLIC_API_URL is required for the EAS "${buildProfile}" build. ` +
          'Set it to the deployed HTTPS API URL ending in /api/v1.',
      );
    }

    let parsedApiUrl;
    try {
      parsedApiUrl = new URL(apiUrl);
    } catch {
      throw new Error('EXPO_PUBLIC_API_URL must be a valid absolute HTTPS URL for release builds.');
    }

    const host = parsedApiUrl.hostname.toLowerCase();
    const isLocalHost =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '10.0.2.2' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);

    if (parsedApiUrl.protocol !== 'https:' || isLocalHost) {
      throw new Error(
        `EXPO_PUBLIC_API_URL="${apiUrl}" is only suitable for local development. ` +
          'Release APKs need a publicly reachable HTTPS API URL ending in /api/v1.',
      );
    }

    if (!parsedApiUrl.pathname.replace(/\/$/, '').endsWith('/api/v1')) {
      throw new Error('EXPO_PUBLIC_API_URL must end in /api/v1 for release builds.');
    }
  }

  return {
    ...config,
    plugins: [
      ...(config.plugins || []).filter(
        plugin => plugin !== 'expo-notifications' && plugin !== 'expo-web-browser',
      ),
      'expo-notifications',
      'expo-web-browser',
    ],
    ios: {
      ...config.ios,
      ...(mapsApiKey
        ? {
            config: {
              ...config.ios?.config,
              googleMapsApiKey: mapsApiKey,
            },
          }
        : {}),
    },
    android: {
      ...config.android,
      softwareKeyboardLayoutMode: 'resize',
      ...(mapsApiKey
        ? {
            config: {
              ...config.android?.config,
              googleMaps: {
                ...config.android?.config?.googleMaps,
                apiKey: mapsApiKey,
              },
            },
          }
        : {}),
    },
    extra: {
      ...config.extra,
      googleMapsConfigured: Boolean(mapsApiKey),
      ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID ? { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } } : {}),
    },
  };
};
