import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import StateArtwork from '@/components/common/StateArtwork';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';

/** Category artwork must never impersonate a listing photo. */
export default function EquipmentPhoto({ url, name, style }: { url?: string; name: string; style?: StyleProp<ViewStyle> }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const [loadedUrl, setLoadedUrl] = useState<string>();
  const visible = !!url && failedUrl !== url;
  return (
    <View style={[styles.frame, style]}>
      {visible ? (
        <>
          <Image
            key={url}
            source={{ uri: url }}
            accessibilityLabel={name}
            style={styles.image}
            resizeMode="cover"
            onLoad={() => setLoadedUrl(url)}
            onError={() => setFailedUrl(url)}
          />
          {loadedUrl !== url && (
            <ActivityIndicator
              style={StyleSheet.absoluteFill}
              color={colors.primary}
              accessibilityLabel="Loading equipment photo"
            />
          )}
        </>
      ) : (
        <View style={styles.fallback} accessibilityLabel={`${name}: no listing photo available`}>
          <StateArtwork kind="missingPhoto" size={88} />
          <Text variant="bodySm" color={colors.textMuted}>Photo not provided</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', height: 210, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  image: { width: '100%', height: '100%' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.sm },
});
