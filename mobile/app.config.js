module.exports = ({ config }) => {
  const mapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

  return {
    ...config,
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
    },
  };
};
