import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import FlowProgress from '@/features/requests/components/FlowProgress';
import type { CustomerStackScreenProps, RootStackParamList } from '@/navigation/types';
import { useGetMatchesQuery } from '@/services/api/requests';
import ProviderMatchCard from '../components/ProviderMatchCard';
import { applyMatchFilters, badgesFor, DEFAULT_FILTERS, type MatchFilters } from '../filters';
import { describeWeights } from '../labels';

type ToggleKey = 'within5km' | 'topRated' | 'verifiedOnly';

const PREFERENCE_OPTIONS = [
  { key: 'balanced', label: 'Balanced' },
  { key: 'nearest', label: 'Nearest' },
  { key: 'affordable', label: 'Lowest price' },
  { key: 'quality', label: 'Top rated' },
  { key: 'urgent', label: 'Fastest response' },
] as const;

export default function MatchingProvidersScreen({
  navigation,
  route,
}: CustomerStackScreenProps<'MatchingProviders'>) {
  const { requestId } = route.params;
  const rootNavigation = useNavigation<NavigationProp<RootStackParamList>>();
  const [filters, setFilters] = useState<MatchFilters>(DEFAULT_FILTERS);
  const [preference, setPreference] = useState('balanced');
  const { data, isLoading, isError, isFetching, refetch } = useGetMatchesQuery({ requestId, preference, sort: filters.sort === 'price' ? 'price' : 'recommended' });

  const visible = useMemo(() => applyMatchFilters(data?.providers ?? [], filters), [data, filters]);
  const badges = useMemo(() => badgesFor(data?.providers ?? []), [data]);

  const toggle = (key: ToggleKey) => setFilters((f) => ({ ...f, [key]: !f[key] }));

  const header = <ScreenHeader title="Matching Providers" onBack={() => navigation.goBack()} />;

  if (isLoading) {
    return (
      <View style={styles.root}>
        {header}
        <LoadingState label="Finding the best matches…" />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.root}>
        {header}
        <ErrorState onRetry={() => void refetch()} />
      </View>
    );
  }

  const filtersActive = filters.within5km || filters.topRated || filters.verifiedOnly;

  const listHeader = (
    <View style={styles.listHeader}>
      <FlowProgress step={3} label="Matching" />

      <View>
        <Text variant="headlineMd">Recommended Providers</Text>
        <Text variant="bodyMd" color={colors.textSecondary}>
          {data.providers.length} {data.providers.length === 1 ? 'provider matches' : 'providers match'} your
          request and location
        </Text>
      </View>

      <Card variant="ai">
        <View style={styles.formula}>
          <Icon name="auto-awesome" size={18} color={colors.accentDark} />
          <View style={styles.formulaText}>
            <Text variant="labelLg">How these providers are ranked</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              {describeWeights(data.weights)}. Scores help you compare providers; they are not a guarantee of service quality.
            </Text>
          </View>
        </View>
      </Card>

      {isError ? (
        <ErrorState
          title="Could not refresh matches"
          message="Showing previously loaded providers. Tap retry to refresh."
          onRetry={() => void refetch()}
        />
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {PREFERENCE_OPTIONS.map((item) => (
          <Chip
            key={item.key}
            label={item.label}
            selected={preference === item.key}
            onPress={() => setPreference(item.key)}
          />
        ))}
        <Chip
          label="Best Match"
          style={styles.filterChip}
          selected={filters.sort === 'best'}
          onPress={() => setFilters((f) => ({ ...f, sort: 'best' }))}
        />
        <Chip
          label="Price: Low to High"
          style={styles.filterChip}
          selected={filters.sort === 'price'}
          onPress={() => setFilters((f) => ({ ...f, sort: 'price' }))}
        />
        <Chip style={styles.filterChip} label="< 5 km" icon="near-me" selected={filters.within5km} onPress={() => toggle('within5km')} />
        <Chip style={styles.filterChip} label="4.5+ ★" selected={filters.topRated} onPress={() => toggle('topRated')} />
        <Chip style={styles.filterChip} label="Verified Only" icon="verified" selected={filters.verifiedOnly} onPress={() => toggle('verifiedOnly')} />
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.root}>
      {header}
      <FlatList
        data={visible}
        keyExtractor={(provider) => String(provider.providerId)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={listHeader}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshing={isFetching && !isLoading}
        onRefresh={() => void refetch()}
        renderItem={({ item }) => (
          <ProviderMatchCard
            provider={item}
            weights={data.weights}
            badges={badges.get(item.providerId)}
            onSelect={() => navigation.navigate('QuotationComparison', { requestId })}
            onViewProfile={() =>
              rootNavigation.navigate('PublicProviderProfile', {
                providerId: String(item.providerId),
                requestId,
              })
            }
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="search-off" size={40} color={colors.borderStrong} />
            <Text variant="headlineSm">
              {data.providers.length === 0 ? 'No providers yet' : 'No providers match these filters'}
            </Text>
            <Text variant="bodyMd" color={colors.textMuted} style={styles.emptyText}>
              {data.providers.length === 0
                ? 'We do not have verified providers for this category in your area yet.'
                : 'Try removing a filter to see more providers.'}
            </Text>
            {filtersActive ? (
              <Button label="Clear filters" size="lg" variant="outline" onPress={() => setFilters(DEFAULT_FILTERS)} />
            ) : <Button label="Review service category" size="lg" variant="outline" onPress={() => navigation.navigate('CreateRequest', { requestId })} />}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { padding: spacing.base, paddingBottom: spacing.xxxl },
  listHeader: { gap: spacing.base, marginBottom: spacing.base },
  matchHero: { height: 170, borderRadius: radius.xl, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.dark },
  matchImage: { borderRadius: radius.xl },
  matchHeroOverlay: { padding: spacing.lg, backgroundColor: 'rgba(15,23,42,0.64)' },
  formula: { flexDirection: 'row', gap: spacing.md },
  formulaText: { flex: 1, gap: 2 },
  filters: { gap: spacing.sm, paddingRight: spacing.base },
  filterChip: { height: 'auto', minHeight: 48, paddingVertical: spacing.sm },
  separator: { height: spacing.md },
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  emptyText: { textAlign: 'center', marginBottom: spacing.sm },
});
