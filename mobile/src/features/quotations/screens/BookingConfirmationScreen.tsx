import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { formatCurrency } from '@/utils/format';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { RootStackParamList } from '@/navigation/types';
import { useGetAppointmentForRequestQuery } from '@/services/api/appointments';
import { useGetQuotationsQuery } from '@/services/api/quotations';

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
        <View style={styles.successIcon}>
          <Icon name="check-circle" size={42} color={colors.secondary} />
        </View>
        <Text variant="headlineMd" style={styles.center}>Your provider is booked</Text>
        <Text color={colors.textSecondary} style={styles.center}>
          Your request is now assigned. The provider can see the job and will use the arrival window below.
        </Text>

        <Card style={styles.card}>
          <Text variant="labelSm" color={colors.secondary}>BOOKING SUMMARY</Text>
          {appointment.isLoading ? <Text color={colors.textSecondary}>Loading the saved booking details…</Text> : null}
          {appointment.isError ? <View style={styles.appointmentError}>
            <Text color={colors.danger}>Booking details could not be loaded.</Text>
            <Button label="Retry" size="sm" variant="outline" onPress={() => void appointment.refetch()} />
          </View> : null}
          {appointment.data ? <View style={styles.row}><Text color={colors.textSecondary}>Booking reference</Text><Text variant="labelLg">#{appointment.data.id}</Text></View> : null}
          {appointment.data ? <View style={styles.row}><Text color={colors.textSecondary}>Status</Text><Text variant="labelLg">{appointment.data.status.replaceAll('_', ' ')}</Text></View> : null}
          <View style={styles.row}><Text color={colors.textSecondary}>Provider</Text><Text variant="labelLg">{quote?.providerName ?? 'Selected provider'}</Text></View>
          <View style={styles.row}><Text color={colors.textSecondary}>Agreed price</Text><Text variant="headlineSm" color={colors.primary}>{quote ? formatCurrency(quote.amount) : 'Confirmed'}</Text></View>
          <View style={styles.row}><Text color={colors.textSecondary}>Estimated duration</Text><Text variant="labelLg">{quote && quote.estimatedDurationMinutes > 0 ? `${quote.estimatedDurationMinutes} minutes` : 'Provider will confirm'}</Text></View>
          {appointmentTime ? <View style={styles.row}><Text color={colors.textSecondary}>Provider availability</Text><Text variant="labelLg">{appointmentTime}</Text></View> : null}
          {appointment.data?.preferredDate ? <View style={styles.row}><Text color={colors.textSecondary}>Requested date</Text><Text variant="labelLg">{appointment.data.preferredDate}{appointment.data.preferredTimeSlot ? ` · ${appointment.data.preferredTimeSlot}` : ''}</Text></View> : null}
          {quote?.notes ? <Text color={colors.textSecondary}>{quote.notes}</Text> : null}
        </Card>

        <Card variant="ai" style={styles.notice}>
          <Icon name="info-outline" size={22} color={colors.accentDark} />
          <Text style={styles.noticeText} color={colors.textSecondary}>
            Payment and escrow are not connected yet. No payment has been charged. The booking is recorded so you can continue the conversation.
          </Text>
        </Card>

        <View style={styles.actions}>
          <Button label="View job details" size="lg" fullWidth onPress={() => navigation.navigate('JobDetail', { requestId })} />
          <Button label="Open job chat" size="lg" variant="outline" fullWidth onPress={() => navigation.navigate('Chat', { requestId })} />
          <Button label="Back to quotations" size="lg" variant="outline" fullWidth onPress={() => navigation.goBack()} />
        </View>
      </ScrollView>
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
  appointmentError: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  noticeText: { flex: 1, lineHeight: 21 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
