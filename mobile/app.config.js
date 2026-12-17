module.exports = ({ config }) => {
  const mapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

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
