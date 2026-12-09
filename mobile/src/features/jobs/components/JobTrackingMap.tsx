import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';

export interface TrackingPoint {
  latitude: number;
  longitude: number;
}

export interface JobTracking {
  requestId: number;
  status: string;
  serviceLocation: TrackingPoint & { address: string };
  providerLocation: (TrackingPoint & {
    etaMinutes?: number | null;
    message?: string | null;
    createdAt: string;
  }) | null;
  events: { id: number; type: string; message?: string | null; createdAt: string }[];
}

function mapRegion(service: TrackingPoint | null, provider: TrackingPoint | null): Region {
  const points = [service, provider].filter((point): point is TrackingPoint => point !== null);
  if (!points.length) {
    return { latitude: 6.9271, longitude: 79.8612, latitudeDelta: 0.06, longitudeDelta: 0.06 };
  }
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  return {
    latitude: (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
    longitude: (Math.min(...longitudes) + Math.max(...longitudes)) / 2,
    latitudeDelta: Math.max(Math.abs(Math.max(...latitudes) - Math.min(...latitudes)) * 1.8, 0.015),
    longitudeDelta: Math.max(Math.abs(Math.max(...longitudes) - Math.min(...longitudes)) * 1.8, 0.015),
  };
}

export default function JobTrackingMap({ tracking }: { tracking?: JobTracking }) {
  const map = useRef<MapView>(null);
  const service = tracking?.serviceLocation.latitude != null && tracking.serviceLocation.longitude != null
    ? { latitude: tracking.serviceLocation.latitude, longitude: tracking.serviceLocation.longitude }
    : null;
  const provider = tracking?.providerLocation
    ? { latitude: tracking.providerLocation.latitude, longitude: tracking.providerLocation.longitude }
    : null;
  const region = mapRegion(service, provider);
  const mapsConfigured = Constants.expoConfig?.extra?.googleMapsConfigured === true;

  useEffect(() => {
    if (service || provider) map.current?.animateToRegion(region);
  }, [tracking?.providerLocation?.createdAt, tracking?.serviceLocation.latitude, tracking?.serviceLocation.longitude]);

  if (!service && !provider) {
    return (
      <Card style={styles.card}>
        <Text variant="labelLg">Job location</Text>
        <Text color={colors.textSecondary}>A map pin has not been selected for this request.</Text>
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <Text variant="headlineSm">Job tracking</Text>
      <MapView
        ref={map}
        provider={mapsConfigured ? PROVIDER_GOOGLE : undefined}
        style={styles.map}
        initialRegion={region}
        accessibilityLabel="Map showing the service and provider locations"
      >
        {service ? <Marker coordinate={service} title="Service location" pinColor={colors.primary} /> : null}
        {provider ? <Marker coordinate={provider} title="Provider's last shared location" pinColor={colors.secondary} /> : null}
      </MapView>
      <View style={styles.legend}>
        {service ? <Text variant="bodySm" color={colors.textSecondary}>Service: {tracking?.serviceLocation.address}</Text> : null}
        {tracking?.providerLocation ? (
          <Text variant="bodySm" color={colors.textSecondary}>
            Last shared {new Date(tracking.providerLocation.createdAt).toLocaleString()}
            {tracking.providerLocation.etaMinutes != null ? ` · provider-estimated ${tracking.providerLocation.etaMinutes} min` : ''}
          </Text>
        ) : (
          <Text variant="bodySm" color={colors.textSecondary}>Waiting for the provider to share a location.</Text>
        )}
        <Text variant="bodySm" color={colors.textMuted}>Route directions and traffic ETA are not provided.</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  map: { height: 240, borderRadius: radius.md, overflow: 'hidden' },
  legend: { gap: spacing.xs },
});
