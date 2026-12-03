import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import MapView, { Marker, PROVIDER_GOOGLE, type MapPressEvent } from 'react-native-maps';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';

export interface ServiceCoordinates {
  latitude: number;
  longitude: number;
}

interface ServiceLocationPickerProps {
  value: ServiceCoordinates | null;
  onChange: (coordinates: ServiceCoordinates) => void;
  disabled?: boolean;
}

const DEFAULT_REGION = {
  latitude: 6.9271,
  longitude: 79.8612,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

export default function ServiceLocationPicker({
  value,
  onChange,
  disabled = false,
}: ServiceLocationPickerProps) {
  const map = useRef<MapView>(null);
  const [error, setError] = useState('');
  const mapsConfigured = Constants.expoConfig?.extra?.googleMapsConfigured === true;

  useEffect(() => {
    if (value) {
      map.current?.animateToRegion({
        ...value,
        latitudeDelta: 0.015,
        longitudeDelta: 0.015,
      });
    }
  }, [value]);

  function choosePoint(event: MapPressEvent) {
    onChange(event.nativeEvent.coordinate);
    setError('');
  }

  async function requestCurrentLocation() {
    setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setError('Location permission was not granted. You can still select a point on the map.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      onChange({
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not get your current location.');
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <Text variant="labelLg">Service location</Text>
        <Text variant="bodySm" color={colors.textSecondary}>Optional · used to find nearby providers</Text>
      </View>
      {!mapsConfigured ? (
        <Text variant="bodySm" color={colors.textSecondary}>
          Add a restricted Google Maps key to use Google map tiles. The platform map and current location remain available without one.
        </Text>
      ) : null}
      <MapView
        ref={map}
        provider={mapsConfigured ? PROVIDER_GOOGLE : undefined}
        style={styles.map}
        initialRegion={value ? { ...value, latitudeDelta: 0.015, longitudeDelta: 0.015 } : DEFAULT_REGION}
        onPress={choosePoint}
        accessibilityLabel="Select service location on map"
      >
        {value ? (
          <Marker
            coordinate={value}
            draggable={!disabled}
            onDragEnd={(event) => onChange(event.nativeEvent.coordinate)}
            title="Service location"
          />
        ) : null}
      </MapView>
      <Button
        label="Use my current location"
        icon="my-location"
        variant="outline"
        disabled={disabled}
        onPress={() => void requestCurrentLocation()}
      />
      {value ? (
        <Text variant="bodySm" color={colors.textSecondary}>
          Selected: {value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}
        </Text>
      ) : (
        <Text variant="bodySm" color={colors.textSecondary}>Tap the map to pin the service location.</Text>
      )}
      {error ? <Text variant="bodySm" color={colors.danger} accessibilityLiveRegion="polite">{error}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  heading: { gap: spacing.xs },
  map: { height: 240, borderRadius: radius.md, overflow: 'hidden' },
});
