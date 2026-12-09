import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import type { EquipmentStats } from '@/types/equipment';
import Text from '@/components/ui/Text';
import Icon from '@/components/ui/Icon';
import { formatCurrency } from '@/utils/format';

export default function StatsRow({ stats }: { stats: EquipmentStats }) {
  return <View style={styles.grid}>
    <View style={styles.card}><Icon name="handyman" color={colors.primary} /><Text variant="headlineMd">{stats.totalItems}</Text><Text variant="bodySm" color={colors.textSecondary}>Listed equipment</Text></View>
    <View style={styles.card}><Icon name="event" color={colors.primary} /><Text variant="headlineMd">{stats.inRent}</Text><Text variant="bodySm" color={colors.textSecondary}>Active rentals</Text></View>
    <View style={[styles.card, styles.revenue]}><Text variant="bodyMd" color={colors.textSecondary}>Revenue this month</Text><Text variant="headlineMd">{formatCurrency(stats.mtdRevenue)}</Text></View>
  </View>;
}
const styles = StyleSheet.create({
  grid: { marginHorizontal: spacing.base, marginBottom: spacing.base, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: { flexGrow: 1, flexBasis: '44%', padding: spacing.base, gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  revenue: { flexBasis: '100%' },
});
