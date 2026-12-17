import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Text from '@/components/ui/Text';
import { colors, shadow, spacing } from '@/constants/theme';

const categories = [
  { label: 'Power tools', query: 'drill', image: require('../../../../assets/categories/power-tools.png') },
  { label: 'Cleaning', query: 'washer', image: require('../../../../assets/categories/cleaning.png') },
  { label: 'Gardening', query: 'trimmer', image: require('../../../../assets/categories/gardening.png') },
  { label: 'Construction', query: 'mixer', image: require('../../../../assets/categories/construction.png') },
  { label: 'Events', query: 'speaker', image: require('../../../../assets/categories/events.png') },
  { label: 'Transport', query: 'transport', image: require('../../../../assets/categories/transport.png') },
];

export default function RentalCategories({
  onSelect,
  layout = 'grid',
}: {
  onSelect: (query: string) => void;
  layout?: 'grid' | 'scroll';
}) {
  const tiles = categories.map((category) => (
    <Pressable
      key={category.query}
      accessibilityRole="button"
      accessibilityLabel={`Find ${category.label.toLowerCase()}`}
      onPress={() => onSelect(category.query)}
      style={({ pressed }) => [
        styles.item,
        layout === 'grid' ? styles.gridItem : styles.scrollItem,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.imageFrame}>
        <Image source={category.image} style={styles.image} resizeMode="contain" accessible={false} />
      </View>
      <Text variant="labelMd" numberOfLines={2} style={styles.label}>
        {category.label}
      </Text>
    </Pressable>
  ));

  if (layout === 'scroll') {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
        {tiles}
      </ScrollView>
    );
  }

  return <View style={styles.grid}>{tiles}</View>;
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: spacing.sm,
  },
  scrollRow: { gap: spacing.md, paddingVertical: spacing.xs },
  item: {
    minHeight: 84,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...shadow.sm,
  },
  gridItem: { width: '31.5%' },
  scrollItem: { width: 98 },
  pressed: { opacity: 0.85, borderColor: '#9DBDEF', backgroundColor: '#FAFDFF' },
  imageFrame: { width: 62, height: 46, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  label: { textAlign: 'center', color: colors.textPrimary },
});
