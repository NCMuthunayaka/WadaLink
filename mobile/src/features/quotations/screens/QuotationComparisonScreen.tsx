import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { formatCurrency } from '@/utils/format';
import { FlatList, StyleSheet, View } from 'react-native';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import Button from '@/components/ui/Button';
import Avatar from '@/components/ui/Avatar';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { CustomerStackScreenProps } from '@/navigation/types';
import type { Quotation } from '@/types/quotation';
import { useGetQuotationsQuery, useSelectQuotationMutation } from '@/services/api/quotations';

export default function QuotationComparisonScreen({ navigation, route }: CustomerStackScreenProps<'QuotationComparison'>) {
  const { requestId } = route.params;
  const query = useGetQuotationsQuery(requestId);
  const [selectQuotation, selection] = useSelectQuotationMutation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selecting = useRef(false);
  const [error, setError] = useState('');
  const { refetch } = query;
  useFocusEffect(useCallback(() => { void refetch(); }, [refetch]));
  const quotes = useMemo(() => [...(query.data ?? [])].sort((a, b) => a.amount - b.amount), [query.data]);

  if (query.isLoading) return <View style={styles.root}><ScreenHeader title="Compare quotations" onBack={() => navigation.goBack()} /><LoadingState label="Loading quotations…" /></View>;
  if (query.isError) return <View style={styles.root}><ScreenHeader title="Compare quotations" onBack={() => navigation.goBack()} /><ErrorState onRetry={() => void query.refetch()} /></View>;

  const choose = async (quote: Quotation) => {
    if (selecting.current) return;
    if (quote.status === 'accepted') {
      navigation.navigate('BookingConfirmation', { requestId, quotationId: quote.id });
      return;
    }
    selecting.current = true;
    setSelectedId(quote.id);
    setError('');
    try {
      await selectQuotation({ requestId, quotationId: quote.id }).unwrap();
      navigation.navigate('BookingConfirmation', { requestId, quotationId: quote.id });
    } catch (error) {
      setError(typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'Could not select this provider. Please try again.');
      void query.refetch();
    } finally {
      selecting.current = false;
      setSelectedId(null);
    }
  };

  return <View style={styles.root}>
    <ScreenHeader title="Compare quotations" onBack={() => navigation.goBack()} />
    <FlatList
      data={quotes}
      refreshing={query.isFetching}
      onRefresh={() => void query.refetch()}
      ListFooterComponent={error ? <Text color={colors.danger}>{error}</Text> : undefined}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<View style={styles.intro}><Text variant="headlineMd">Choose the right fit</Text><Text variant="bodyMd" color={colors.textSecondary}>Compare price, arrival time, and provider notes before you book.</Text><View style={styles.summary}><Icon name="verified" size={18} color={colors.secondary} /><Text variant="labelMd" color={colors.secondary}>{quotes.length} verified quotations</Text></View></View>}
      ListEmptyComponent={<Card style={styles.empty}><Icon name="request-quote" size={32} color={colors.secondary} /><Text variant="headlineSm">No quotations yet</Text><Text variant="bodyMd" color={colors.textMuted}>Providers will appear here when they respond to your request.</Text></Card>}
      renderItem={({ item, index }) => <QuotationCard quote={item} index={index} fastest={item.estimatedDurationMinutes > 0 && item.estimatedDurationMinutes === Math.min(...quotes.filter(q => q.estimatedDurationMinutes > 0).map(q => q.estimatedDurationMinutes))} selected={item.status === 'accepted'} disabled={selection.isLoading || quotes.some(q => q.status === 'accepted') && item.status !== 'accepted' || !['submitted', 'pending', 'accepted'].includes(item.status)} busy={selection.isLoading && selectedId === item.id} onSelect={() => void choose(item)} />}
    />
  </View>;
}

function QuotationCard({ quote, index, fastest, selected, busy, disabled, onSelect }: { quote: Quotation; index: number; fastest: boolean; selected: boolean; busy: boolean; disabled: boolean; onSelect: () => void }) {
  return <Card style={[styles.quote, selected && styles.selected]}>
    <View style={styles.quoteTop}><Avatar uri={quote.providerPhotoUrl} name={quote.providerName ?? `Provider ${index + 1}`} verified size={48} /><View style={styles.provider}><Text variant="headlineSm">{quote.providerName ?? `Provider ${index + 1}`}</Text><Text variant="bodySm" color={colors.textMuted}>{quote.pricingType === 'hourly' ? 'Hourly estimate' : 'Fixed price'} · {quote.estimatedDurationMinutes > 0 ? `${quote.estimatedDurationMinutes} min` : 'Duration to be confirmed'}</Text><View style={styles.badges}>{index === 0 ? <Text variant="labelSm" color={colors.secondary}>Best value</Text> : null}{fastest ? <Text variant="labelSm" color={colors.primary}>Fastest</Text> : null}</View></View><Text variant="headlineMd" color={colors.primary}>{formatCurrency(quote.amount)}</Text></View>
    <View style={styles.metrics}><Metric icon="schedule" label="Arrival" value={quote.arrivalWindow.from ? new Date(quote.arrivalWindow.from).toLocaleString() : 'To be confirmed'} /><Metric icon="payments" label="Pricing" value={quote.pricingType === 'hourly' ? `${formatCurrency(quote.hourlyRate ?? quote.amount)}/hr` : 'Fixed total'} /></View>
    {(quote.lineItems ?? []).length > 0 ? <View style={styles.lineItems}>
      <Text variant="labelMd">Price breakdown</Text>
      {(quote.lineItems ?? []).map((line) => <View key={line.id} style={styles.lineItem}><Text variant="bodySm" color={colors.textSecondary}>{line.label}</Text><Text variant="labelMd">{formatCurrency(line.amount)}</Text></View>)}
    </View> : null}
    {quote.notes ? <Text variant="bodyMd" color={colors.textSecondary} style={styles.notes}>{quote.notes}</Text> : null}
    <Button label={selected ? 'View booking' : ['submitted', 'pending'].includes(quote.status) ? 'Select provider' : quote.status} loading={busy} disabled={disabled} fullWidth onPress={onSelect} />
  </Card>;
}

function Metric({ icon, label, value }: { icon: 'schedule' | 'payments'; label: string; value: string }) { return <View style={styles.metric}><Icon name={icon} size={16} color={colors.textMuted} /><Text variant="labelSm" color={colors.textMuted}>{label}</Text><Text variant="labelMd">{value}</Text></View>; }

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg }, list: { padding: spacing.base, paddingBottom: spacing.xxxl, gap: spacing.md }, intro: { gap: spacing.sm, marginBottom: spacing.sm }, summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm }, quote: { gap: spacing.md }, selected: { borderColor: colors.secondary, borderWidth: 2 }, quoteTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, provider: { flex: 1, gap: 2 }, badges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }, metrics: { flexDirection: 'row', gap: spacing.xl, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderLight, paddingVertical: spacing.md }, metric: { gap: 3 }, lineItems: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceLow }, lineItem: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }, notes: { lineHeight: 21 }, empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl } });
