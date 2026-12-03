import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';

const categories = [
  { label: 'Power tools', query: 'drill', image: require('../../../../assets/categories/power-tools.png') },
  { label: 'Cleaning', query: 'washer', image: require('../../../../assets/categories/cleaning.png') },
  { label: 'Gardening', query: 'trimmer', image: require('../../../../assets/categories/gardening.png') },
  { label: 'Construction', query: 'mixer', image: require('../../../../assets/categories/construction.png') },
  { label: 'Events', query: 'speaker', image: require('../../../../assets/categories/events.png') },
  { label: 'Transport', query: 'transport', image: require('../../../../assets/categories/transport.png') },
];

export default function RentalCategories({ onSelect }: { onSelect: (query: string) => void }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
    {categories.map(category => <Pressable key={category.query} accessibilityRole="button" accessibilityLabel={`Find ${category.label.toLowerCase()}`} onPress={() => onSelect(category.query)} style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
      <View style={styles.imageFrame}><Image source={category.image} style={styles.image} resizeMode="contain" accessible={false} /></View>
      <Text variant="labelMd" style={styles.label}>{category.label}</Text>
    </Pressable>)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  row: { gap: spacing.md, paddingVertical: spacing.xs },
  item: { width: 88, alignItems: 'center', gap: spacing.sm },
  imageFrame: { width: 80, height: 76, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  image: { width: '100%', height: '100%' },
  label: { textAlign: 'center' },
});
