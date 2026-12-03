import React from 'react';
import { StyleSheet, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { glass, useGlassForm } from '@/components/ui/FormAppearance';

/** Banner for errors that belong to the whole form (e.g. wrong password). */
export default function FormError({ message }: { message?: string | null }) {
  const isGlass = useGlassForm();
  if (!message) return null;

  return (
    <View style={[styles.box, isGlass && { backgroundColor: 'rgba(127,29,29,0.3)', borderWidth: 1, borderColor: glass.border }]} accessibilityRole="alert">
      <Icon name="error-outline" size={18} color={isGlass ? glass.error : colors.danger} />
      <Text variant="bodyMd" color={isGlass ? glass.error : colors.danger} style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerLight,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  text: { flex: 1, marginLeft: spacing.sm },
});
