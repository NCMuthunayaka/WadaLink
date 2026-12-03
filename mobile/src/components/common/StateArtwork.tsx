import React from 'react';
import { Image } from 'react-native';

const artwork = {
  bookings: require('../../../assets/states/no-bookings.png'),
  messages: require('../../../assets/states/no-messages.png'),
  results: require('../../../assets/states/no-results.png'),
  submitted: require('../../../assets/states/request-submitted.png'),
  error: require('../../../assets/states/error.png'),
} as const;

/** Decorative artwork; the adjacent heading provides the accessible meaning. */
export default function StateArtwork({ kind, size = 128 }: { kind: keyof typeof artwork; size?: number }) {
  return <Image source={artwork[kind]} resizeMode="contain" accessible={false} style={{ width: size, height: size, maxWidth: '100%', alignSelf: 'center' }} />;
}
