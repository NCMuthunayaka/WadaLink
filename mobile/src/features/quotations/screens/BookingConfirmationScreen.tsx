import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { CustomerStackParamList } from '@/navigation/types';
import { useGetQuotationsQuery } from '@/services/api/quotations';

type Props = NativeStackScreenProps<CustomerStackParamList, 'BookingConfirmation'>;

export default function BookingConfirmationScreen({ navigation, route }: Props) {
  const { requestId, quotationId } = route.params;
  const quotes = useGetQuotationsQuery(requestId);
  const quote = quotes.data?.find((item) => item.id === quotationId);

  return (
    <View style={styles.root}>
      <ScreenHeader title="Booking confirmed" onBack={() => navigation.goBack()} />
      <View style={styles.content}>
        <View style={styles.successIcon}>
          <Icon name="check-circle" size={42} color={colors.secondary} />
        </View>
        <Text variant="headlineMd" style={styles.center}>Your provider is booked</Text>
        <Text color={colors.textSecondary} style={styles.center}>
          Your request is now assigned. The provider can see the job and will use the arrival window below.
        </Text>

        <Card style={styles.card}>
          <Text variant="labelSm" color={colors.secondary}>BOOKING SUMMARY</Text>
          <View style={styles.row}><Text color={colors.textSecondary}>Provider</Text><Text variant="labelLg">{quote?.providerName ?? 'Selected provider'}</Text></View>
          <View style={styles.row}><Text color={colors.textSecondary}>Agreed price</Text><Text variant="headlineSm" color={colors.primary}>{quote ? `$${quote.amount.toFixed(2)}` : 'Confirmed'}</Text></View>
          <View style={styles.row}><Text color={colors.textSecondary}>Estimated duration</Text><Text variant="labelLg">{quote ? `${quote.estimatedDurationMinutes} minutes` : 'Provider will confirm'}</Text></View>
          {quote?.notes ? <Text color={colors.textSecondary}>{quote.notes}</Text> : null}
        </Card>

        <Card variant="ai" style={styles.notice}>
          <Icon name="info-outline" size={22} color={colors.accentDark} />
          <Text style={styles.noticeText} color={colors.textSecondary}>
            Payment and escrow are not connected yet. No payment has been charged. The booking is recorded so you can continue the conversation.
          </Text>
        </Card>

        <View style={styles.actions}>
          <Button label="View job details" size="lg" fullWidth onPress={() => navigation.navigate('CustomerTabs', { screen: 'Jobs' })} />
          <Button label="Back to quotations" size="lg" variant="outline" fullWidth onPress={() => navigation.goBack()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.base, gap: spacing.lg },
  successIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  center: { textAlign: 'center' },
  card: { gap: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  noticeText: { flex: 1, lineHeight: 21 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
