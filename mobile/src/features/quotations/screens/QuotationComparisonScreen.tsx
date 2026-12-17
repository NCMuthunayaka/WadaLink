import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import StateArtwork from '@/components/common/StateArtwork';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { CustomerStackScreenProps } from '@/navigation/types';
import { useGetQuotationsQuery, useSelectQuotationMutation } from '@/services/api/quotations';
import type { Quotation } from '@/types/quotation';
import { formatCurrency } from '@/utils/format';

export default function QuotationComparisonScreen({
  navigation,
  route,
}: CustomerStackScreenProps<'QuotationComparison'>) {
  const { requestId } = route.params;
  const query = useGetQuotationsQuery(requestId);
  const [selectQuotation, selection] = useSelectQuotationMutation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmQuote, setConfirmQuote] = useState<Quotation | null>(null);
  const selecting = useRef(false);
  const [error, setError] = useState('');
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const quotes = useMemo(() => [...(query.data ?? [])].sort((a, b) => a.amount - b.amount), [query.data]);
  const lowestAmount = quotes[0]?.amount;
  const fastestDuration = useMemo(() => {
    const valid = quotes.filter((q) => q.estimatedDurationMinutes > 0).map((q) => q.estimatedDurationMinutes);
    return valid.length ? Math.min(...valid) : undefined;
  }, [quotes]);

  if (query.isLoading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Compare quotations" onBack={() => navigation.goBack()} />
        <LoadingState label="Loading quotations…" />
      </View>
    );
  }

  if (query.isError) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Compare quotations" onBack={() => navigation.goBack()} />
        <ErrorState onRetry={() => void query.refetch()} />
      </View>
    );
  }

  const acceptQuote = async (quote: Quotation) => {
    if (selecting.current) return;
    if (quote.status === 'accepted') {
      setConfirmQuote(null);
      navigation.navigate('BookingConfirmation', { requestId, quotationId: quote.id });
      return;
    }
    selecting.current = true;
    setSelectedId(quote.id);
    setError('');
    try {
      await selectQuotation({ requestId, quotationId: quote.id }).unwrap();
      setConfirmQuote(null);
      navigation.navigate('BookingConfirmation', { requestId, quotationId: quote.id });
    } catch (err) {
      setConfirmQuote(null);
      setError(
        typeof err === 'object' && err !== null && 'message' in err
          ? String(err.message)
          : 'Could not select this provider. Please try again.',
      );
      void query.refetch();
    } finally {
      selecting.current = false;
      setSelectedId(null);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Compare quotations" onBack={() => navigation.goBack()} />
      <FlatList
        data={quotes}
        refreshing={query.isFetching}
        onRefresh={() => void query.refetch()}
        ListFooterComponent={error ? <Text color={colors.danger}>{error}</Text> : undefined}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.intro}>
            <Text variant="headlineMd">Choose the right fit</Text>
            <Text variant="bodyMd" color={colors.textSecondary}>
              Compare price, arrival time, and work included before accepting.
            </Text>
            <View style={styles.notice}>
              <Icon name="verified" size={18} color={colors.primary} />
              <Text variant="bodySm" color="#23436B" style={styles.noticeText}>
                {quotes.length} {quotes.length === 1 ? 'quotation' : 'quotations'}, lowest price first. No payment is collected when you accept.
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <Card style={styles.empty}>
            <StateArtwork kind="bookings" size={88} />
            <Text variant="headlineSm">No quotations yet</Text>
            <Text variant="bodyMd" color={colors.textMuted} style={styles.centerText}>
              Providers will appear here when they respond to your request.
            </Text>
          </Card>
        }
        renderItem={({ item, index }) => (
          <QuotationCard
            quote={item}
            index={index}
            lowest={lowestAmount !== undefined && item.amount === lowestAmount}
            fastest={fastestDuration !== undefined && item.estimatedDurationMinutes === fastestDuration}
            selected={item.status === 'accepted'}
            disabled={
              selection.isLoading ||
              (quotes.some((q) => q.status === 'accepted') && item.status !== 'accepted') ||
              !['submitted', 'pending', 'accepted'].includes(item.status)
            }
            busy={selection.isLoading && selectedId === item.id}
            onSelect={() => {
              if (item.status === 'accepted') void acceptQuote(item);
              else setConfirmQuote(item);
            }}
          />
        )}
      />

      <Modal
        visible={!!confirmQuote}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!selection.isLoading) setConfirmQuote(null); }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => { if (!selection.isLoading) setConfirmQuote(null); }}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text variant="headlineSm">Confirm provider selection</Text>
            <Text variant="bodyMd" color={colors.textSecondary}>
              Accept {confirmQuote?.providerName ?? 'this provider'} at{' '}
              <Text variant="labelLg" color={colors.primary}>
                {confirmQuote ? formatCurrency(confirmQuote.amount) : ''}
              </Text>
              ?
            </Text>
            <Text variant="bodySm" color={colors.textMuted}>
              Arrival:{' '}
              {confirmQuote?.arrivalWindow.from
                ? new Date(confirmQuote.arrivalWindow.from).toLocaleString()
                : 'To be confirmed'}
            </Text>
            <View style={styles.modalActions}>
              <Button
                label="Cancel"
                variant="outline"
                style={styles.modalBtn}
                disabled={selection.isLoading}
                onPress={() => setConfirmQuote(null)}
              />
              <Button
                label="Confirm booking"
                style={styles.modalBtn}
                loading={selection.isLoading}
                onPress={() => confirmQuote && void acceptQuote(confirmQuote)}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function QuotationCard({
  quote,
  index,
  lowest,
  fastest,
  selected,
  busy,
  disabled,
  onSelect,
}: {
  quote: Quotation;
  index: number;
  lowest: boolean;
  fastest: boolean;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <Card style={[styles.quote, selected && styles.selected]}>
      <View style={styles.quoteTop}>
        <Avatar
          uri={quote.providerPhotoUrl}
          name={quote.providerName ?? `Provider ${index + 1}`}
          verified
          size={42}
        />
        <View style={styles.provider}>
          <Text variant="headlineSm" numberOfLines={1}>
            {quote.providerName ?? `Provider ${index + 1}`}
          </Text>
          <Text variant="bodySm" color={colors.textMuted}>
            {quote.pricingType === 'hourly' ? 'Hourly estimate' : 'Fixed quote'}
          </Text>
        </View>
      </View>

      <View style={styles.quotePriceBox}>
        <Text variant="labelSm" color="#133765">
          {quote.pricingType === 'hourly' ? 'ESTIMATED QUOTE' : 'FIXED QUOTE'}
        </Text>
        <Text variant="headlineLg" color={colors.primary}>
          {formatCurrency(quote.amount)}
        </Text>
        <View style={styles.badges}>
          {selected ? (
            <View style={[styles.badgePill, styles.badgeGood]}>
              <Icon name="check" size={13} color="#00604F" />
              <Text variant="labelSm" color="#00604F">Accepted</Text>
            </View>
          ) : lowest ? (
            <View style={styles.badgePill}>
              <Text variant="labelSm" color="#16478E">Lowest price</Text>
            </View>
          ) : null}
          {fastest ? (
            <View style={styles.badgePill}>
              <Text variant="labelSm" color="#16478E">Fastest arrival</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.factsGrid}>
        <View style={styles.factCell}>
          <Text variant="labelSm" color={colors.textMuted}>Arrival</Text>
          <Text variant="labelMd">
            {quote.arrivalWindow.from ? new Date(quote.arrivalWindow.from).toLocaleString() : 'To be confirmed'}
          </Text>
        </View>
        <View style={styles.factCell}>
          <Text variant="labelSm" color={colors.textMuted}>Estimated duration</Text>
          <Text variant="labelMd">
            {quote.estimatedDurationMinutes > 0
              ? `${quote.estimatedDurationMinutes} min`
              : quote.pricingType === 'hourly'
                ? `${formatCurrency(quote.hourlyRate ?? quote.amount)}/hr`
                : 'Not supplied'}
          </Text>
        </View>
      </View>

      <View style={styles.scope}>
        <Text variant="labelMd">Work included</Text>
        <Text variant="bodyMd" color={colors.textSecondary} style={styles.notes}>
          {quote.notes || 'No scope supplied. Contact the provider before accepting this quote.'}
        </Text>
      </View>

      {(quote.lineItems ?? []).length > 0 ? (
        <View style={styles.lineItems}>
          <Text variant="labelMd">Price breakdown</Text>
          {(quote.lineItems ?? []).map((line) => (
            <View key={line.id} style={styles.lineItem}>
              <Text variant="bodySm" color={colors.textSecondary}>{line.label}</Text>
              <Text variant="labelMd">{formatCurrency(line.amount)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Button
        label={selected ? 'View booking' : ['submitted', 'pending'].includes(quote.status) ? 'Select quote' : quote.status}
        variant={selected ? 'outline' : 'outline'}
        loading={busy}
        disabled={disabled}
        fullWidth
        onPress={onSelect}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  intro: { gap: spacing.sm, marginBottom: spacing.xs },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#EDF4FF',
    borderWidth: 1,
    borderColor: '#D3E3FB',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noticeText: { flex: 1 },
  quote: { gap: spacing.md },
  selected: { borderColor: '#7DB8A7', borderWidth: 2 },
  quoteTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  provider: { flex: 1, gap: 2 },
  quotePriceBox: {
    gap: 4,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#EDF4FF',
  },
  badges: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: '#DCEAFF',
  },
  badgeGood: { backgroundColor: '#E0F7ED' },
  factsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
  },
  factCell: { flex: 1, minWidth: 130, gap: 3 },
  scope: { gap: spacing.xs },
  notes: { lineHeight: 21 },
  lineItems: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  lineItem: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  centerText: { textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    padding: spacing.base,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  modalBtn: { flex: 1 },
});
