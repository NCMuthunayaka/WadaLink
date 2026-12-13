import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Icon, { type IconName } from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { AuthRole } from '@/types/auth';
import { glass, useGlassForm } from '@/components/ui/FormAppearance';

const options: { role: AuthRole; title: string; description: string; icon: IconName }[] = [
  { role: 'customer', title: 'Customer', description: 'Find services or rent equipment', icon: 'home-repair-service' },
  { role: 'provider', title: 'Provider', description: 'Offer services and equipment', icon: 'engineering' },
];

export default function AccountRolePicker({ value, onChange, disabled = false }: { value: AuthRole; onChange: (role: AuthRole) => void; disabled?: boolean }) {
  const isGlass = useGlassForm();
  return <View style={styles.container}>
    <Text variant="labelLg" color={isGlass ? glass.text : colors.textPrimary}>Account type</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="Account type" style={styles.options}>
      {options.map(option => {
        const selected = value === option.role;
        const foreground = isGlass ? (selected ? glass.accent : glass.text) : selected ? colors.primary : colors.textPrimary;
        return <Pressable key={option.role} accessibilityRole="radio" aria-checked={selected} accessibilityLabel={`${option.title}. ${option.description}`} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={() => onChange(option.role)} style={({ pressed }) => [styles.option, selected && styles.selected, isGlass && { backgroundColor: selected ? glass.selected : glass.field, borderColor: selected ? glass.accent : glass.border }, pressed && styles.pressed, disabled && styles.disabled]}>
          <View style={styles.heading}><Icon name={option.icon} size={22} color={foreground} /><Text variant="labelLg" style={styles.title} color={foreground}>{option.title}</Text><Icon name={selected ? 'radio-button-checked' : 'radio-button-unchecked'} size={20} color={foreground} /></View>
          <Text variant="bodySm" color={isGlass ? glass.muted : colors.textSecondary}>{option.description}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: { flexGrow: 1, flexBasis: 160, minHeight: 88, padding: spacing.md, gap: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, flexShrink: 1 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
});
