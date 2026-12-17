import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, shadow, spacing } from '@/constants/theme';
import type { ServiceCategory } from '@/types/request';
import { categoryIcon } from '../categoryIcon';

interface CategoryTileProps {
  category: ServiceCategory;
  index?: number;
  onPress: () => void;
}

export default function CategoryTile({ category, index = 0, onPress }: CategoryTileProps) {
  const altWell = index % 2 === 1;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Request ${category.name}`}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.iconBox, altWell && styles.iconBoxAlt]}>
        <Icon name={categoryIcon(category.name)} size={28} />
      </View>
      <Text variant="labelMd" numberOfLines={2} style={styles.label}>
        {category.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '31.5%',
    minHeight: 78,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...shadow.sm,
  },
  pressed: { opacity: 0.85, borderColor: '#9DBDEF', backgroundColor: '#FAFDFF' },
  iconBox: {
    width: 41,
    height: 41,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF4FF',
  },
  iconBoxAlt: {
    backgroundColor: '#E9F7F5',
  },
  label: { textAlign: 'center', color: colors.textPrimary },
});
