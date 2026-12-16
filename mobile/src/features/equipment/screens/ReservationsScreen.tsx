import StateArtwork from '@/components/common/StateArtwork';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import { formatCurrency, formatShortDate } from '@/utils/format';
import type { RootStackParamList } from '@/navigation/types';

interface Rental {
  related_request_id?: number | null;
  overdue?: boolean;
  id: number;
  equipment_name: string;
  start_date: string;
  end_date: string;
  total_price: number;
  hold_amount: number;
  delivery_fee: number;
  status: string;
  renter_name?: string;
  renter_phone?: string;
  owner_name?: string;
  owner_business_name?: string;
  owner_phone?: string;
  handover_method?: 'pickup' | 'delivery';
  handover_location?: string;
  customer_note?: string;
  pickup_location?: string;
  notes?: string;
}
const labels: Record<string, string> = { pending: 'Awaiting approval', reserved: 'Ready for pickup', in_rent: 'Rental active', return_pending: 'Return in progress', returned: 'Completed', cancelled: 'Cancelled' };
const stages = ['pending', 'reserved', 'in_rent', 'return_pending', 'returned'];
const action: Record<string, { label: string; next: string; description: string }> = {
  pending: { label: 'Approve request', next: 'reserved', description: 'Approve these rental dates for the customer?' },
  reserved: { label: 'Confirm pickup', next: 'in_rent', description: 'Confirm the equipment and accessories have been handed over.' },
  in_rent: { label: 'Record return', next: 'return_pending', description: 'Confirm the customer is returning this equipment.' },
  return_pending: { label: 'Complete inspection', next: 'returned', description: 'Confirm you have received and inspected the equipment.' },
};

export default function ReservationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const provider = useAppSelector(selectUser)?.role === 'provider';
  const r = useRemote<Rental[]>(provider ? '/reservations/fleet' : '/reservations/my');
  const [filter, setFilter] = useState('Upcoming');
  const [busy, setBusy] = useState<number>();
  const submitting = useRef(false);
  const [message, setMessage] = useState('');
  const [confirmation, setConfirmation] = useState<{ id: number; status: string; description: string }>();
  const [note, setNote] = useState('');
  const group = (status: string) => ['returned', 'cancelled'].includes(status) ? 'Past' : ['in_rent', 'return_pending'].includes(status) ? 'Active' : 'Upcoming';
  const items = (r.data ?? []).filter(item => group(item.status) === filter);
  async function confirm() {
    if (!confirmation || submitting.current) return;
    const { id, status } = confirmation;
    submitting.current = true; setBusy(id); setMessage('');
    try {
      if (provider) await http.patch('/reservations/' + id + '/status', { status, notes: note || undefined });
      else await http.post('/reservations/' + id + '/cancel', { status: 'cancelled', notes: note || 'Cancelled before handover.' });
      setConfirmation(undefined); setNote(''); setFilter(group(status));
      await r.reload(); setMessage('Reservation updated.');
    } catch (e) { setMessage(toApiError(e).message); }
    finally { submitting.current = false; setBusy(undefined); }
  }
  function ask(id: number, status: string, description: string) { setMessage(''); setNote(''); setConfirmation({ id, status, description }); }
  return <FeaturePage title={provider ? 'Rental requests' : 'Your rentals'} refresh={() => void r.reload()} refreshing={r.loading}>
    <Text color={colors.textSecondary}>{provider ? 'Review requests and manage each handover.' : 'Your equipment bookings and next steps.'}</Text>
    <View style={s.row}>{['Upcoming', 'Active', 'Past'].map(tab => <Chip key={tab} label={tab} selected={filter === tab} onPress={() => { if (busy === undefined) { setFilter(tab); setConfirmation(undefined); } }} />)}</View>
    {!!message && <Notice text={message} />}
    {r.loading ? <LoadingState label="Loading reservations…" /> : r.error ? <Notice text={r.error} retry={() => void r.reload()} /> : !items.length ? <Card style={styles.empty}><StateArtwork kind="bookings" /><Text variant="headlineSm">No {filter.toLowerCase()} rentals</Text><Text color={colors.textSecondary}>Bookings will appear here as they progress.</Text>{!provider ? <Button label="Browse equipment" onPress={() => navigation.navigate('EquipmentCatalog')} /> : null}</Card> : items.map(item => {
      const next = action[item.status];
      const stage = stages.indexOf(item.status);
      const cancelled = item.status === 'cancelled';
      const completed = item.status === 'returned';
      return <Card key={item.id} style={s.card}>
        <View style={styles.between}><Text variant="labelMd" color={cancelled ? colors.danger : completed ? colors.secondary : colors.primary}>{labels[item.status] ?? item.status}</Text><Text variant="bodySm" color={colors.textSecondary}>#{item.id}</Text></View>
        <Text variant="headlineSm">{item.equipment_name}</Text>
        {item.overdue ? <Notice text="This rental is overdue. Contact the other party to arrange its return." /> : null}
        {item.related_request_id && !provider ? <Button label="View related job" variant="outline" onPress={() => navigation.navigate('JobDetail', { requestId: String(item.related_request_id) })} /> : null}
        <View style={styles.meta}><Icon name="event" color={colors.textSecondary} /><Text>{formatShortDate(item.start_date)} {new Date(item.start_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – {formatShortDate(item.end_date)} {new Date(item.end_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text></View>
        {provider && item.renter_name ? <Text color={colors.textSecondary}>Renter: {item.renter_name}{item.renter_phone ? ` · ${item.renter_phone}` : ''}</Text> : null}
        {!provider && item.owner_name ? <Text color={colors.textSecondary}>Owner: {item.owner_business_name || item.owner_name}{item.owner_business_name ? ` · ${item.owner_name}` : ''}</Text> : null}
        {!provider && item.owner_phone ? <Text color={colors.textSecondary}>Owner contact: {item.owner_phone}</Text> : null}
        {!cancelled && <View style={styles.timeline} accessibilityLabel={labels[item.status]}>{stages.map((status, index) => <View key={status} style={[styles.segment, index <= stage && styles.reached]} />)}</View>}
        <View style={styles.between}><Text color={colors.textSecondary}>Rental subtotal</Text><Text variant="labelLg">{formatCurrency(item.total_price)}</Text></View>
        <View style={styles.between}><Text variant="bodySm" color={colors.textSecondary}>Refundable deposit</Text><Text variant="bodySm">{formatCurrency(item.hold_amount)}</Text></View>
        <Text variant="bodySm" color={colors.textSecondary}>
          {item.handover_method === 'delivery' ? 'Delivery requested' : 'Customer pickup'}
          {item.handover_location || item.pickup_location ? ` · ${item.handover_location || item.pickup_location}` : ''}
        </Text>
        {item.delivery_fee > 0 ? <Text variant="bodySm" color={colors.textSecondary}>Estimated delivery fee: {formatCurrency(item.delivery_fee)} · confirm with the owner, not collected in-app.</Text> : null}
        {!!item.customer_note && <Text variant="bodySm" color={colors.textSecondary}>Customer handover note: {item.customer_note}</Text>}
        {!!item.notes && <Text variant="bodySm" color={colors.textSecondary}>{item.notes}</Text>}
        {confirmation?.id === item.id ? <View style={styles.confirmation}>
          <Text variant="labelLg">{confirmation.description}</Text>
          <Input label="Note (optional)" value={note} onChangeText={setNote} editable={busy === undefined} maxLength={500} multiline />
          <Button label={confirmation.status === 'cancelled' ? 'Confirm cancellation' : 'Confirm update'} variant={confirmation.status === 'cancelled' ? 'danger' : 'primary'} loading={busy === item.id} disabled={busy !== undefined && busy !== item.id} onPress={() => void confirm()} />
          <Button label="Keep current status" variant="ghost" disabled={busy !== undefined} onPress={() => setConfirmation(undefined)} />
        </View> : <>
          {provider && next && <Button label={next.label} disabled={busy !== undefined} onPress={() => ask(item.id, next.next, next.description)} />}
          {((provider && item.status === 'pending') || (!provider && ['pending', 'reserved'].includes(item.status))) && <Button label={provider ? 'Decline request' : 'Cancel request'} variant="danger" disabled={busy !== undefined} onPress={() => ask(item.id, 'cancelled', provider ? 'Decline this request and release the dates?' : 'Cancel this rental request and release the dates?')} />}
          {!provider && item.status === 'pending' && <Text variant="bodySm" color={colors.textSecondary}>The owner will review your dates. Check back for their decision.</Text>}
          {completed && <Button label="Review this rental" variant="outline" onPress={() => navigation.navigate('Reviews', { reservationId: String(item.id) })} />}
        </>}
      </Card>;
    })}
  </FeaturePage>;
}
const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  empty: { padding: spacing.xl, gap: spacing.md },
  timeline: { flexDirection: 'row', gap: spacing.xs, paddingVertical: spacing.xs },
  segment: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: colors.border },
  reached: { backgroundColor: colors.primary },
  confirmation: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
});
