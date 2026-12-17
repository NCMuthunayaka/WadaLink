import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import StateArtwork from '@/components/common/StateArtwork';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, spacing } from '@/constants/theme';
import type { RootStackParamList } from '@/navigation/types';
import { useGetAppointmentForRequestQuery } from '@/services/api/appointments';
import { useGetQuotationsQuery } from '@/services/api/quotations';
import { formatCurrency } from '@/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingConfirmation'>;

export default function BookingConfirmationScreen({ navigation, route }: Props) {
  const { requestId, quotationId } = route.params;
  const quotes = useGetQuotationsQuery(requestId);
  const appointment = useGetAppointmentForRequestQuery(requestId);
  const quote = quotes.data?.find((item) => item.id === quotationId);
  const appointmentTime = appointment.data?.scheduledAt
    ? new Date(appointment.data.scheduledAt).toLocaleString()
    : null;

  return (
    <View style={styles.root}>
      <ScreenHeader title="Booking confirmed" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <View style={styles.heroHeader}>
            <StateArtwork kind="confirmed" size={94} />
            <Text variant="headlineMd" style={styles.center}>
              Booking confirmed
            </Text>
            <Text color={colors.textSecondary} style={styles.center}>
              Your request is now assigned. The provider can see the job and arrival window below.
            </Text>
          </View>

          {appointment.isLoading ? (
            <Text color={colors.textSecondary}>Loading the saved booking details…</Text>
          ) : null}
          {appointment.isError ? (
            <View style={styles.appointmentError}>
              <Text color={colors.danger}>Booking details could not be loaded.</Text>
              <Button label="Retry" size="sm" variant="outline" onPress={() => void appointment.refetch()} />
            </View>
          ) : null}

          <View style={styles.details}>
            {appointment.data ? (
              <DetailRow label="Booking reference" value={`#${appointment.data.id}`} />
            ) : null}
            <DetailRow label="Provider" value={quote?.providerName ?? 'Selected provider'} />
            <DetailRow
              label="Agreed price"
              value={quote ? formatCurrency(quote.amount) : 'Confirmed'}
              highlight
            />
            {appointment.data?.preferredDate ? (
              <DetailRow
                label="Requested date"
                value={`${appointment.data.preferredDate}${appointment.data.preferredTimeSlot ? ` · ${appointment.data.preferredTimeSlot}` : ''}`}
              />
            ) : null}
            {appointmentTime ? (
              <DetailRow label="Provider availability" value={appointmentTime} />
            ) : null}
            <DetailRow
              label="Estimated duration"
              value={
                quote && quote.estimatedDurationMinutes > 0
                  ? `${quote.estimatedDurationMinutes} minutes`
                  : 'Provider will confirm'
              }
            />
            {appointment.data ? (
              <DetailRow label="Status" value={appointment.data.status.replaceAll('_', ' ')} last />
            ) : null}
          </View>

          {quote?.notes ? (
            <View style={styles.notesBox}>
              <Text variant="labelMd">Included work</Text>
              <Text variant="bodySm" color={colors.textSecondary}>
                {quote.notes}
              </Text>
            </View>
          ) : null}
        </Card>

        <Card variant="ai" style={styles.notice}>
          <Icon name="info-outline" size={22} color={colors.accentDark} />
          <Text style={styles.noticeText} color={colors.textSecondary}>
            No payment has been charged in the app. Your booking is confirmed so you can coordinate directly in job chat.
          </Text>
        </Card>

        <View style={styles.actions}>
          <Button
            label="View job"
            size="lg"
            fullWidth
            onPress={() => navigation.navigate('JobDetail', { requestId })}
          />
          <Button
            label="Open chat"
            size="lg"
            variant="outline"
            fullWidth
            onPress={() => navigation.navigate('Chat', { requestId })}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function DetailRow({
  label,
  value,
  highlight = false,
  last = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Text color={colors.textMuted}>{label}</Text>
      <Text variant="labelLg" color={highlight ? colors.primary : colors.textPrimary} style={styles.rowValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: {
    padding: spacing.base,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  heroHeader: { alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.sm },
  center: { textAlign: 'center' },
  card: { gap: spacing.md },
  details: { marginTop: spacing.xs },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowValue: { textAlign: 'right', flexShrink: 1 },
  notesBox: { gap: 4, paddingTop: spacing.xs },
  appointmentError: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  noticeText: { flex: 1, lineHeight: 21 },
  actions: { gap: spacing.sm },
});
