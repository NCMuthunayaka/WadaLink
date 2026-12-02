import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';

const categories = [
  { label: 'Power tools', query: 'drill', image: require('../../../../assets/marketplace/cordless-drill.jpg') },
  { label: 'Cleaning', query: 'washer', image: require('../../../../assets/marketplace/pressure-washer.jpg') },
  { label: 'Gardening', query: 'trimmer', image: require('../../../../assets/marketplace/grass-trimmer.jpg') },
  { label: 'Construction', query: 'mixer', image: require('../../../../assets/marketplace/concrete-mixer.jpg') },
  { label: 'Events', query: 'speaker', image: require('../../../../assets/marketplace/event-speaker.jpg') },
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
