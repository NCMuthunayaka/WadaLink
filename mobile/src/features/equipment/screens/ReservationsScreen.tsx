import ConfirmationSheet from '@/components/common/ConfirmationSheet';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import StateArtwork from '@/components/common/StateArtwork';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Icon from '@/components/ui/Icon';
import Input from '@/components/ui/Input';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import type { RootStackParamList } from '@/navigation/types';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import { formatCurrency, formatShortDate } from '@/utils/format';
import EquipmentPhoto from '../components/EquipmentPhoto';

interface Rental {
  related_request_id?: number | null;
  overdue?: boolean;
  id: number;
  equipment_name: string;
  equipment_image_url?: string | null;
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

const labels: Record<string, string> = {
  pending: 'Awaiting approval',
  reserved: 'Ready for pickup',
  in_rent: 'Rental active',
  return_pending: 'Return in progress',
  returned: 'Completed',
  cancelled: 'Cancelled',
};

const stages = ['pending', 'reserved', 'in_rent', 'return_pending', 'returned'];

const action: Record<string, { label: string; next: string; description: string }> = {
  pending: { label: 'Approve reservation', next: 'reserved', description: 'Approve these rental dates for the customer?' },
  reserved: { label: 'Confirm pickup', next: 'in_rent', description: 'Confirm the equipment and accessories have been handed over.' },
  in_rent: { label: 'Record return', next: 'return_pending', description: 'Confirm the customer is returning this equipment.' },
  return_pending: { label: 'Complete inspection', next: 'returned', description: 'Confirm you have received and inspected the equipment.' },
};

export default function ReservationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const provider = useAppSelector(selectUser)?.role === 'provider';
  const r = useRemote<Rental[]>(provider ? '/reservations/fleet' : '/reservations/my');
  const [filter, setFilter] = useState('Upcoming');
  const [selectedId, setSelectedId] = useState<number>();
  const [busy, setBusy] = useState<number>();
  const submitting = useRef(false);
  const [message, setMessage] = useState('');
  const [confirmation, setConfirmation] = useState<{ id: number; status: string; description: string }>();
  const [note, setNote] = useState('');

  const group = (status: string) =>
    ['returned', 'cancelled'].includes(status)
      ? 'Past'
      : ['in_rent', 'return_pending'].includes(status)
        ? 'Active'
        : 'Upcoming';

  const items = (r.data ?? []).filter((item) => group(item.status) === filter);
  const selectedItem = selectedId ? (r.data ?? []).find((item) => item.id === selectedId) : undefined;

  async function confirm() {
    if (!confirmation || submitting.current) return;
    const { id, status } = confirmation;
    submitting.current = true;
    setBusy(id);
    setMessage('');
    try {
      if (provider) await http.patch('/reservations/' + id + '/status', { status, notes: note || undefined });
      else await http.post('/reservations/' + id + '/cancel', { status: 'cancelled', notes: note || 'Cancelled before handover.' });
      setConfirmation(undefined);
      setNote('');
      setFilter(group(status));
      await r.reload();
      setMessage('Reservation updated.');
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      submitting.current = false;
      setBusy(undefined);
    }
  }

  function ask(id: number, status: string, description: string) {
    setMessage('');
    setNote('');
    setConfirmation({ id, status, description });
  }

  const renderDetailCard = (item: Rental) => {
    const next = action[item.status];
    const stage = stages.indexOf(item.status);
    const cancelled = item.status === 'cancelled';
    const completed = item.status === 'returned';
    const nextHint = provider
      ? {
          pending: 'Review dates and approve or decline.',
          reserved: 'Confirm pickup after handing over the equipment.',
          in_rent: 'Record the return when the equipment comes back.',
          return_pending: 'Inspect the returned equipment before completing the reservation.',
          returned: 'You can now leave a review.',
        }[item.status]
      : {
          pending: 'Wait for the owner to approve your dates.',
          reserved: item.handover_method === 'delivery' ? 'Wait for handover at the agreed time.' : 'Pick up the equipment at the agreed time.',
          in_rent: 'Return the equipment by the agreed time.',
          return_pending: 'Wait for the owner to finish the inspection.',
          returned: 'You can now leave a review.',
        }[item.status];

    return (
      <View style={styles.detailStack}>
        <Button
          label="Back to reservations"
          variant="ghost"
          icon="arrow-back"
          onPress={() => {
            setSelectedId(undefined);
            setConfirmation(undefined);
          }}
        />
        <Card style={s.card}>
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.statusPill,
                completed ? styles.statusGood : item.status === 'pending' ? styles.statusWarn : cancelled ? styles.statusBad : undefined,
              ]}
            >
              <Text
                variant="labelSm"
                color={completed ? '#00604F' : item.status === 'pending' ? '#774705' : cancelled ? '#9B2424' : '#16478E'}
              >
                {labels[item.status] ?? item.status}
              </Text>
            </View>
            {item.overdue ? (
              <View style={[styles.statusPill, styles.statusWarn]}>
                <Icon name="overdue" size={14} color="#774705" />
                <Text variant="labelSm" color="#774705">Overdue</Text>
              </View>
            ) : null}
            <Text variant="bodySm" color={colors.textSecondary} style={styles.idPush}>
              #{item.id}
            </Text>
          </View>

          <Text variant="headlineMd">{item.equipment_name}</Text>
          {item.equipment_image_url ? (
            <EquipmentPhoto url={item.equipment_image_url} name={item.equipment_name} style={styles.detailPhoto} />
          ) : null}
          {nextHint ? (
            <Text color={colors.textSecondary}>
              <Text variant="labelLg">Next step: </Text>
              {nextHint}
            </Text>
          ) : null}

          {item.overdue ? (
            <Notice text="This rental is overdue. Contact the other party to arrange its return." />
          ) : null}

          <View>
            <DetailRow
              label={item.handover_method === 'delivery' ? 'Delivery' : 'Pickup'}
              value={`${formatShortDate(item.start_date)} ${new Date(item.start_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`}
            />
            <DetailRow
              label="Return"
              value={`${formatShortDate(item.end_date)} ${new Date(item.end_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`}
            />
            <DetailRow label="Method" value={item.handover_method === 'delivery' ? 'Delivery requested' : 'Customer pickup'} />
            <DetailRow
              label="Handover location"
              value={item.handover_location || item.pickup_location || 'Arrange with owner'}
            />
            {provider && item.renter_name ? (
              <DetailRow label="Renter" value={`${item.renter_name}${item.renter_phone ? ` · ${item.renter_phone}` : ''}`} />
            ) : null}
            {!provider && item.owner_name ? (
              <DetailRow
                label="Owner"
                value={`${item.owner_business_name || item.owner_name}${item.owner_phone ? ` · ${item.owner_phone}` : ''}`}
              />
            ) : null}
            {item.customer_note ? <DetailRow label="Handover note" value={item.customer_note} /> : null}
            {item.notes ? <DetailRow label="Latest status note" value={item.notes} /> : null}
            {item.related_request_id ? <DetailRow label="Related job" value={`Request #${item.related_request_id}`} last /> : null}
          </View>

          <View style={styles.breakdown}>
            <Text variant="labelLg">Price breakdown</Text>
            <View style={styles.breakdownRow}>
              <Text variant="labelMd">Rental subtotal</Text>
              <Text variant="headlineSm" color={colors.primary}>{formatCurrency(item.total_price)}</Text>
            </View>
            <View style={[styles.breakdownRow, styles.breakdownDivider]}>
              <View style={styles.flexCol}>
                <Text variant="labelMd">Refundable deposit</Text>
                <Text variant="bodySm" color={colors.textMuted}>Separate from the rental subtotal</Text>
              </View>
              <Text variant="labelLg">{formatCurrency(item.hold_amount)}</Text>
            </View>
            <View style={[styles.breakdownRow, styles.breakdownDivider]}>
              <View style={styles.flexCol}>
                <Text variant="labelMd">Estimated delivery</Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  {item.handover_method === 'delivery' ? 'Owner confirms the fee' : 'Pickup selected'}
                </Text>
              </View>
              <Text variant="labelLg">
                {item.handover_method !== 'delivery'
                  ? 'Not applicable'
                  : item.delivery_fee > 0
                    ? formatCurrency(item.delivery_fee)
                    : 'To be confirmed'}
              </Text>
            </View>
          </View>
        </Card>

        {!cancelled && (
          <Card style={s.card}>
            <Text variant="headlineSm">Rental progress</Text>
            {stages.map((statusKey, index) => {
              const reached = index <= stage;
              return (
                <View key={statusKey} style={styles.stageRow}>
                  <View style={[styles.stageDot, reached && styles.stageDotDone]} />
                  <Text variant="bodyMd" color={reached ? colors.textPrimary : colors.textMuted}>
                    {labels[statusKey]}
                  </Text>
                </View>
              );
            })}
          </Card>
        )}

        {confirmation?.id === item.id ? (
          <ConfirmationSheet visible title={confirmation.status === 'cancelled' ? 'Cancel reservation?' : 'Update reservation'} message={confirmation.description} confirmLabel={confirmation.status === 'cancelled' ? 'Confirm cancellation' : 'Confirm update'} destructive={confirmation.status === 'cancelled'} busy={busy !== undefined} onConfirm={() => void confirm()} onClose={() => setConfirmation(undefined)}>
            <Input label="Note (optional)" value={note} onChangeText={setNote} editable={busy === undefined} maxLength={500} multiline />
            {message ? <Text color={colors.danger}>{message}</Text> : null}
          </ConfirmationSheet>
        ) : (
          <View style={styles.actions}>
            {provider && next ? (
              <Button label={next.label} disabled={busy !== undefined} onPress={() => ask(item.id, next.next, next.description)} />
            ) : null}
            {((provider && item.status === 'pending') || (!provider && ['pending', 'reserved'].includes(item.status))) ? (
              <Button
                label={provider ? 'Decline request' : 'Cancel reservation'}
                variant="danger"
                disabled={busy !== undefined}
                onPress={() =>
                  ask(
                    item.id,
                    'cancelled',
                    provider ? 'Decline this request and release the dates?' : 'Cancel this rental request and release the dates?',
                  )
                }
              />
            ) : null}
            {completed ? (
              <Button
                label="Write rental review"
                onPress={() => navigation.navigate('Reviews', { reservationId: String(item.id) })}
              />
            ) : null}
            {item.related_request_id && !provider ? (
              <Button
                label="View related job"
                variant="outline"
                onPress={() => navigation.navigate('JobDetail', { requestId: String(item.related_request_id) })}
              />
            ) : null}
          </View>
        )}
      </View>
    );
  };

  return (
    <FeaturePage
      title={provider ? 'Fleet reservations' : 'Your reservations'}
      refresh={() => void r.reload()}
      refreshing={r.loading}
    >
      {selectedItem ? (
        <>
          {!!message && <Notice text={message} />}
          {renderDetailCard(selectedItem)}
        </>
      ) : (
        <>
          <Text color={colors.textSecondary}>Follow approval, pickup, return, and inspection.</Text>
          <View style={s.row}>
            {['Upcoming', 'Active', 'Past'].map((tab) => (
              <Chip
                key={tab}
                label={tab}
                selected={filter === tab}
                onPress={() => {
                  if (busy === undefined) {
                    setFilter(tab);
                    setConfirmation(undefined);
                  }
                }}
              />
            ))}
          </View>
          {!!message && <Notice text={message} />}
          {r.loading ? (
            <LoadingState label="Loading reservations…" />
          ) : r.error ? (
            <Notice text={r.error} retry={() => void r.reload()} />
          ) : !items.length ? (
            <Card style={styles.empty}>
              <StateArtwork kind="bookings" size={88} />
              <Text variant="headlineSm">No {filter.toLowerCase()} reservations</Text>
              <Text color={colors.textSecondary} style={styles.center}>
                Rental requests will appear here when their status changes.
              </Text>
              {!provider ? (
                <Button label="Browse equipment" onPress={() => navigation.navigate('EquipmentCatalog')} />
              ) : null}
            </Card>
          ) : (
            items.map((item) => {
              const completed = item.status === 'returned';
              const cancelled = item.status === 'cancelled';
              return (
                <Card key={item.id} style={s.card} onPress={() => setSelectedId(item.id)}>
                  <View style={styles.between}>
                    <View style={styles.rowTitleWrap}>
                      <View
                        style={[
                          styles.statusPill,
                          completed
                            ? styles.statusGood
                            : item.status === 'pending' || item.overdue
                              ? styles.statusWarn
                              : cancelled
                                ? styles.statusBad
                                : undefined,
                        ]}
                      >
                        <Text
                          variant="labelSm"
                          color={
                            completed
                              ? '#00604F'
                              : item.status === 'pending' || item.overdue
                                ? '#774705'
                                : cancelled
                                  ? '#9B2424'
                                  : '#16478E'
                          }
                        >
                          {item.overdue ? 'Return overdue' : (labels[item.status] ?? item.status)}
                        </Text>
                      </View>
                    </View>
                    <Text variant="bodySm" color={colors.textSecondary}>#{item.id}</Text>
                  </View>
                  {item.equipment_image_url ? (
                    <EquipmentPhoto url={item.equipment_image_url} name={item.equipment_name} style={styles.cardPhoto} />
                  ) : null}
                  <Text variant="headlineSm">{item.equipment_name}</Text>
                  <View style={styles.meta}>
                    <Icon name="event" size={18} color={colors.textSecondary} />
                    <Text variant="bodySm" color={colors.textSecondary}>
                      {formatShortDate(item.start_date)} → {formatShortDate(item.end_date)}
                    </Text>
                  </View>
                  <View style={styles.breakdownCompact}>
                    <Text variant="labelLg" color={colors.primary}>{formatCurrency(item.total_price)}</Text>
                    <Text variant="bodySm" color={colors.textMuted}>
                      Deposit {formatCurrency(item.hold_amount)}
                    </Text>
                  </View>
                  <Button
                    label="Open reservation"
                    variant="outline"
                    trailingIcon="forward"
                    onPress={() => setSelectedId(item.id)}
                  />
                </Card>
              );
            })
          )}
        </>
      )}
    </FeaturePage>
  );
}

function DetailRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.detailRow, !last && styles.detailDivider]}>
      <Text variant="bodySm" color={colors.textMuted}>{label}</Text>
      <Text variant="labelMd" style={styles.detailVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  idPush: { marginLeft: 'auto' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: '#E8F0FF',
  },
  statusGood: { backgroundColor: '#E0F7ED' },
  statusWarn: { backgroundColor: '#FFF3DA' },
  statusBad: { backgroundColor: '#FFE8E8' },
  breakdown: {
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: '#CDDCF4',
    borderRadius: radius.md,
    backgroundColor: '#F3F7FF',
    padding: spacing.md,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  breakdownDivider: { borderTopWidth: 1, borderTopColor: '#D9E4F3' },
  flexCol: { flex: 1, gap: 2 },
  breakdownCompact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailStack: { gap: spacing.md },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm },
  detailDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  detailVal: { textAlign: 'right', flexShrink: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  empty: { alignItems: 'center', padding: spacing.xl, gap: spacing.md },
  center: { textAlign: 'center' },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  stageDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#AFC1D4' },
  stageDotDone: { backgroundColor: colors.secondary },
  confirmation: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  actions: { gap: spacing.sm },
  cardPhoto: { height: 140 },
  detailPhoto: { height: 180 },
});
