import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import StateArtwork from '@/components/common/StateArtwork';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Input from '@/components/ui/Input';
import StatusBadge from '@/components/ui/StatusBadge';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import type { RootStackParamList } from '@/navigation/types';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import type { EquipmentStatus } from '@/types/equipment';
import { formatCurrency } from '@/utils/format';
import EquipmentPhoto from '../components/EquipmentPhoto';
import RentalCategories from '../components/RentalCategories';
import { dateError, localDate, rentalDays } from '../rentalDates';
export { default as EquipmentPhoto } from '../components/EquipmentPhoto';

export interface Equipment {
  id: number;
  owner_id: number;
  name: string;
  category: string;
  description?: string;
  image_url?: string;
  price_per_day: number;
  deposit: number;
  delivery_fee?: number;
  delivery_radius?: number;
  tags?: string[];
  status: string;
  approval_status?: string;
  rejection_reason?: string | null;
  pickup_location?: string;
  return_location?: string;
}

interface ReservationReceipt {
  id: number;
  status: string;
  total_days: number;
  total_price: number;
  hold_amount: number;
  delivery_fee: number;
  handover_method: 'pickup' | 'delivery';
  handover_location?: string;
  owner_name?: string;
  owner_business_name?: string;
  owner_phone?: string;
}

export function EquipmentCatalogScreen({ fleet = false }: { fleet?: boolean }) {
  const route = useRoute();
  const params = route.params as { query?: string; requestId?: string } | undefined;
  const initialQuery = params?.query ?? '';
  return (
    <EquipmentCatalog
      key={route.key + initialQuery}
      fleet={fleet}
      initialQuery={initialQuery}
      requestId={params?.requestId}
    />
  );
}

function EquipmentCatalog({
  fleet,
  initialQuery,
  requestId,
}: {
  fleet: boolean;
  initialQuery: string;
  requestId?: string;
}) {
  const [search, setSearch] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [available, setAvailable] = useState(false);
  const [sort, setSort] = useState<'default' | 'price'>('default');
  const [limit, setLimit] = useState(50);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setLimit(50);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const url = fleet
    ? '/equipment/fleet'
    : '/equipment/?limit=' +
      limit +
      '&search=' +
      encodeURIComponent(query) +
      (available ? '&status=available' : '');
  const r = useRemote<Equipment[]>(url);
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  const items = [...(r.data ?? [])].filter(
    (item) => !fleet || (item.name + ' ' + item.category).toLowerCase().includes(query.toLowerCase()),
  );
  if (sort === 'price') items.sort((a, b) => a.price_per_day - b.price_per_day);

  return (
    <FeaturePage title={fleet ? 'Your equipment' : 'Equipment rentals'} refresh={() => void r.reload()} refreshing={r.loading}>
      <View style={styles.intro}>
        <Text variant="headlineLg">{fleet ? 'Ready for the next rental' : 'Tools for your next task'}</Text>
        <Text color={colors.textSecondary}>
          {fleet
            ? 'Listings, condition, and rental activity in one place.'
            : 'Browse tools and equipment from local owners.'}
        </Text>
      </View>

      <Input
        label="Search equipment"
        placeholder="Try drill or pressure washer"
        leftIcon="search"
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
        onSubmitEditing={() => setQuery(search.trim())}
        rightIcon={search ? 'close' : undefined}
        onRightIconPress={() => setSearch('')}
      />

      {!fleet && <RentalCategories onSelect={setSearch} layout="grid" />}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {!fleet && (
          <Chip
            label="Available now"
            selected={available}
            icon="check-circle"
            onPress={() => {
              setAvailable(!available);
              setLimit(50);
            }}
          />
        )}
        <Chip
          label="Lowest price"
          selected={sort === 'price'}
          icon="sort"
          onPress={() => setSort(sort === 'price' ? 'default' : 'price')}
        />
      </ScrollView>

      <View style={s.row}>
        {fleet && <Button label="Add equipment" icon="add" onPress={() => nav.navigate('EquipmentForm')} />}
        <Button variant="outline" icon="event" label="My reservations" onPress={() => nav.navigate('Reservations')} />
      </View>

      {fleet && items.some((i) => i.approval_status === 'pending' || i.approval_status === 'rejected') ? (
        <Notice
          text={`${items.filter((i) => i.approval_status === 'pending').length} pending admin approval · ${items.filter((i) => i.approval_status === 'rejected').length} rejected. Only approved listings appear to customers.`}
        />
      ) : null}

      <Text variant="labelMd" color={colors.textSecondary}>
        {r.loading ? 'Updating results…' : `${items.length} ${items.length === 1 ? 'listing' : 'listings'}`}
      </Text>

      {r.loading ? (
        <LoadingState label="Finding equipment…" />
      ) : r.error ? (
        <Notice text={r.error} retry={() => void r.reload()} />
      ) : !items.length ? (
        <Card style={styles.empty}>
          <StateArtwork kind="results" size={88} />
          <Text variant="headlineSm">No equipment found</Text>
          <Text color={colors.textSecondary} style={styles.center}>
            {fleet ? 'Add your first listing or clear your search.' : 'Try a different search or clear your filters.'}
          </Text>
          <Button
            label="Clear filters"
            variant="secondary"
            onPress={() => {
              setSearch('');
              setAvailable(false);
              setSort('default');
            }}
          />
        </Card>
      ) : fleet ? (
        items.map((item) => (
          <Card key={item.id} style={s.card}>
            <View>
              <EquipmentPhoto url={item.image_url} name={item.name} />
              <View style={styles.photoBadge}>
                <StatusBadge status={(item.status as EquipmentStatus) || 'available'} size="sm" />
              </View>
              {item.approval_status && item.approval_status !== 'approved' ? (
                <View style={[styles.approvalBadge, item.approval_status === 'rejected' ? styles.approvalRejected : styles.approvalPending]}>
                  <Text
                    variant="labelSm"
                    color={item.approval_status === 'rejected' ? '#991B1B' : '#92400E'}
                  >
                    {item.approval_status === 'rejected' ? 'REJECTED' : 'PENDING APPROVAL'}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.between}>
              <Text variant="labelMd" color={colors.textSecondary}>{item.category}</Text>
              <Text variant="labelLg" color={colors.primary}>
                {formatCurrency(item.price_per_day)}
                <Text variant="bodySm" color={colors.textMuted}> / day</Text>
              </Text>
            </View>
            <Text variant="headlineSm">{item.name}</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Refundable deposit {formatCurrency(item.deposit)}
            </Text>
            {item.approval_status === 'pending' ? (
              <Text variant="bodySm" color="#92400E">
                Waiting for admin approval before customers can view or book this equipment.
              </Text>
            ) : item.approval_status === 'rejected' ? (
              <Text variant="bodySm" color="#991B1B">
                Rejected by admin{item.rejection_reason ? `: ${item.rejection_reason}` : '. Update details and save to resubmit.'}
              </Text>
            ) : null}
            <View style={s.row}>
              <Button
                label="View details"
                variant="secondary"
                style={styles.flexBtn}
                onPress={() => nav.navigate('EquipmentDetail', { equipmentId: String(item.id), requestId })}
              />
              <Button
                label={item.approval_status === 'rejected' ? 'Edit & resubmit' : 'Edit listing'}
                variant="outline"
                style={styles.flexBtn}
                onPress={() => nav.navigate('EquipmentForm', { equipmentId: String(item.id) })}
              />
            </View>
          </Card>
        ))
      ) : (
        <View style={styles.catalogGrid}>
          {items.map((item) => (
            <Card
              key={item.id}
              style={styles.catalogCard}
              onPress={() => nav.navigate('EquipmentDetail', { equipmentId: String(item.id), requestId })}
            >
              <View>
                <EquipmentPhoto url={item.image_url} name={item.name} style={styles.catalogPhoto} />
                <View style={styles.photoBadge}>
                  <StatusBadge status={(item.status as EquipmentStatus) || 'available'} size="sm" />
                </View>
              </View>
              <View style={styles.catalogCopy}>
                <Text variant="labelLg" numberOfLines={2}>
                  {item.name}
                </Text>
                <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                  {item.pickup_location || item.category}
                </Text>
                <Text variant="labelLg" color={colors.primary}>
                  {formatCurrency(item.price_per_day)}
                  <Text variant="bodySm" color={colors.textMuted}> / day</Text>
                </Text>
                <Text variant="bodySm" color={colors.textSecondary} numberOfLines={1}>
                  Deposit {formatCurrency(item.deposit)}
                </Text>
              </View>
            </Card>
          ))}
        </View>
      )}

      {!fleet && !r.loading && !r.error && items.length === limit && limit < 100 && (
        <Button label="Load more equipment" variant="outline" onPress={() => setLimit(100)} />
      )}
      {!fleet && items.length === 100 && (
        <Text color={colors.textSecondary}>Showing the first 100 results. Search to narrow the catalog.</Text>
      )}
    </FeaturePage>
  );
}

export function FleetScreen() {
  return <EquipmentCatalogScreen fleet />;
}

export function RentalPriceBreakdown({
  days,
  dailyRate,
  deposit,
  deliveryRequested,
  deliveryFee,
}: {
  days: number;
  dailyRate: number;
  deposit: number;
  deliveryRequested: boolean;
  deliveryFee?: number;
}) {
  return (
    <View style={styles.breakdown}>
      <Text variant="labelLg">Price breakdown</Text>
      <View style={styles.breakdownRow}>
        <View style={styles.breakdownLabel}>
          <Text variant="labelMd">Rental subtotal</Text>
          <Text variant="bodySm" color={colors.textMuted}>
            {days} {days === 1 ? 'day' : 'days'} × {formatCurrency(dailyRate)}
          </Text>
        </View>
        <Text variant="headlineSm" color={colors.primary}>
          {formatCurrency(days * dailyRate)}
        </Text>
      </View>
      <View style={[styles.breakdownRow, styles.breakdownDivider]}>
        <View style={styles.breakdownLabel}>
          <Text variant="labelMd">Refundable deposit</Text>
          <Text variant="bodySm" color={colors.textMuted}>
            Separate from the rental subtotal
          </Text>
        </View>
        <Text variant="labelLg">{formatCurrency(deposit)}</Text>
      </View>
      <View style={[styles.breakdownRow, styles.breakdownDivider]}>
        <View style={styles.breakdownLabel}>
          <Text variant="labelMd">Estimated delivery</Text>
          <Text variant="bodySm" color={colors.textMuted}>
            {deliveryRequested ? 'Owner confirms the fee' : 'Pickup selected'}
          </Text>
        </View>
        <Text variant="labelLg">
          {!deliveryRequested
            ? 'Not applicable'
            : deliveryFee && deliveryFee > 0
              ? formatCurrency(deliveryFee)
              : 'To be confirmed'}
        </Text>
      </View>
    </View>
  );
}

export function EquipmentDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'EquipmentDetail'>) {
  const id = route.params.equipmentId;
  const r = useRemote<Equipment>('/equipment/' + id);
  const customer = useAppSelector(selectUser)?.role === 'customer';
  const [step, setStep] = useState<'details' | 'dates' | 'handover' | 'review' | 'sent'>('details');
  const [start, setStart] = useState(localDate(1));
  const [end, setEnd] = useState(localDate(2));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:00');
  const [handoverMethod, setHandoverMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [handoverLocation, setHandoverLocation] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const submitting = useRef(false);
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<ReservationReceipt>();

  const item = r.data;
  const error = dateError(start, end, new Date(), startTime);
  const handoverError =
    handoverMethod === 'delivery' && !handoverLocation.trim()
      ? 'Enter a delivery address to continue.'
      : '';
  const days = rentalDays(start, end);
  const unavailable = item && ['maintenance', 'unavailable', 'suspended'].includes(item.status);
  const notApproved = Boolean(item?.approval_status && item.approval_status !== 'approved');
  const canDeliver = Number(item?.delivery_radius ?? 0) > 0;

  async function continueFromDates() {
    if (error || checking) return;
    setChecking(true);
    setMessage('');
    try {
      const availability = await http.get<{ available: boolean; message: string }>(
        '/reservations/check-availability',
        {
          params: {
            equipment_id: Number(id),
            start_date: start + 'T' + startTime + ':00',
            end_date: end + 'T' + endTime + ':00',
          },
        },
      );
      if (availability.data.available) setStep('handover');
      else setMessage(availability.data.message);
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      setChecking(false);
    }
  }

  async function book() {
    if (submitting.current || error || !item) return;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await http.post<ReservationReceipt>('/reservations/', {
        equipment_id: Number(id),
        related_request_id: route.params.requestId ? Number(route.params.requestId) : undefined,
        start_date: start + 'T' + startTime + ':00',
        end_date: end + 'T' + endTime + ':00',
        handover_method: handoverMethod,
        handover_location: handoverMethod === 'delivery' ? handoverLocation.trim() : undefined,
        customer_note: customerNote.trim() || undefined,
      });
      setReceipt(result.data);
      setStep('sent');
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const checkoutIndex = step === 'dates' ? 0 : step === 'handover' ? 1 : 2;
  const pageTitle =
    step === 'sent'
      ? 'Request sent'
      : step === 'review'
        ? 'Review your request'
        : step === 'handover'
          ? 'Handover details'
          : step === 'dates'
            ? 'Choose rental dates'
            : 'Equipment details';

  return (
    <FeaturePage
      title={pageTitle}
      refresh={step === 'details' ? () => void r.reload() : undefined}
      refreshing={r.loading}
    >
      {r.loading && !item ? (
        <LoadingState label="Loading equipment…" />
      ) : r.error ? (
        <Notice text={r.error} retry={() => void r.reload()} />
      ) : null}

      {item && (
        <>
          {step === 'sent' && receipt ? (
            <Card style={styles.empty}>
              <StateArtwork kind="submitted" size={94} />
              <Text variant="headlineMd" style={styles.center}>
                Your request is with the owner
              </Text>
              <Text color={colors.textSecondary} style={styles.center}>
                Reservation #{receipt.id} ·{' '}
                {receipt.status === 'pending' ? 'Awaiting approval' : receipt.status.replaceAll('_', ' ')}
              </Text>
              <View style={styles.receiptDetails}>
                <DetailLine label="Equipment" value={item.name} />
                <DetailLine label="Pickup" value={`${start} · ${startTime}`} />
                <DetailLine label="Return" value={`${end} · ${endTime}`} />
                <DetailLine
                  label="Handover"
                  value={receipt.handover_method === 'delivery' ? 'Delivery requested' : 'Customer pickup'}
                />
                {receipt.handover_location ? (
                  <DetailLine label="Location" value={receipt.handover_location} />
                ) : null}
                {receipt.owner_business_name ? (
                  <DetailLine label="Owner" value={receipt.owner_business_name} />
                ) : receipt.owner_name ? (
                  <DetailLine label="Owner" value={receipt.owner_name} />
                ) : null}
                {receipt.owner_phone ? <DetailLine label="Contact" value={receipt.owner_phone} last /> : null}
              </View>
              <RentalPriceBreakdown
                days={receipt.total_days || days}
                dailyRate={item.price_per_day}
                deposit={receipt.hold_amount ?? item.deposit}
                deliveryRequested={receipt.handover_method === 'delivery'}
                deliveryFee={receipt.delivery_fee}
              />
              <Text variant="bodySm" color={colors.textSecondary}>
                No payment was collected. Track the owner’s decision in your reservations.
              </Text>
              <Button label="View reservations" fullWidth onPress={() => navigation.replace('Reservations')} />
            </Card>
          ) : (
            <>
              {(step === 'dates' || step === 'handover' || step === 'review') && (
                <View style={styles.stepperBar}>
                  {['Dates', 'Handover', 'Review'].map((label, index) => (
                    <View
                      key={label}
                      style={[styles.stepperCol, index <= checkoutIndex && styles.stepperColActive]}
                    >
                      <Text
                        variant="labelMd"
                        color={index === checkoutIndex ? colors.primary : index < checkoutIndex ? colors.textPrimary : colors.textMuted}
                      >
                        {index + 1}. {label}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {step === 'details' && (
                <View>
                  <EquipmentPhoto url={item.image_url} name={item.name} />
                  <View style={styles.photoBadge}>
                    <StatusBadge status={(item.status as EquipmentStatus) || 'available'} size="sm" />
                  </View>
                  {item.approval_status && item.approval_status !== 'approved' ? (
                    <View
                      style={[
                        styles.approvalBadge,
                        item.approval_status === 'rejected' ? styles.approvalRejected : styles.approvalPending,
                      ]}
                    >
                      <Text
                        variant="labelSm"
                        color={item.approval_status === 'rejected' ? '#991B1B' : '#92400E'}
                      >
                        {item.approval_status === 'rejected' ? 'REJECTED' : 'PENDING APPROVAL'}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}

              {step === 'details' && item.approval_status === 'pending' ? (
                <Notice text="This equipment is waiting for admin approval and is hidden from customers until approved." />
              ) : step === 'details' && item.approval_status === 'rejected' ? (
                <Notice
                  text={`This equipment was rejected by admin${item.rejection_reason ? `: ${item.rejection_reason}` : '.'} Edit details and save to resubmit.`}
                />
              ) : null}

              <Card style={s.card}>
                <Text variant="labelMd" color={colors.textSecondary}>
                  {item.category}
                </Text>
                <Text variant="headlineMd">{item.name}</Text>
                <View style={styles.price}>
                  <Text variant="headlineSm" color={colors.primary}>
                    {formatCurrency(item.price_per_day)}
                  </Text>
                  <Text color={colors.textSecondary}>/ day</Text>
                </View>
                {step === 'details' && (
                  <>
                    <Text color={colors.textSecondary}>
                      {item.description || 'Ask the owner about specifications and included accessories.'}
                    </Text>
                    <View style={styles.receiptDetails}>
                      <DetailLine label="Refundable deposit" value={formatCurrency(item.deposit)} />
                      <DetailLine label="Pickup" value={item.pickup_location || 'Arrange with the owner'} />
                      {item.return_location ? <DetailLine label="Return" value={item.return_location} /> : null}
                      <DetailLine
                        label="Delivery"
                        value={
                          item.delivery_fee && item.delivery_fee > 0
                            ? `${formatCurrency(item.delivery_fee)} estimated`
                            : 'Pickup only'
                        }
                        last
                      />
                    </View>
                    <Text variant="bodySm" color={colors.textSecondary}>
                      Requests require owner approval. Availability is checked for your chosen dates.
                    </Text>
                  </>
                )}
              </Card>

              {step === 'details' && (
                customer ? (
                  <Button
                    label={notApproved ? 'Awaiting admin approval' : unavailable ? 'Currently unavailable' : 'Choose dates'}
                    disabled={!!unavailable || notApproved}
                    size="lg"
                    fullWidth
                    onPress={() => setStep('dates')}
                  />
                ) : (
                  <View style={s.row}>
                    <Button
                      label={item.approval_status === 'rejected' ? 'Edit & resubmit' : 'Edit listing'}
                      style={styles.flexBtn}
                      onPress={() => navigation.navigate('EquipmentForm', { equipmentId: String(item.id) })}
                    />
                    <Button
                      label="Fleet reservations"
                      variant="outline"
                      style={styles.flexBtn}
                      onPress={() => navigation.navigate('Reservations')}
                    />
                  </View>
                )
              )}

              {step === 'dates' && (
                <Card style={s.card}>
                  <Text variant="headlineSm">When do you need it?</Text>
                  <View style={s.row}>
                    {[1, 2, 3].map((offset) => (
                      <Chip
                        key={offset}
                        label={offset === 1 ? 'Tomorrow' : 'In ' + offset + ' days'}
                        selected={start === localDate(offset)}
                        onPress={
                          checking
                            ? undefined
                            : () => {
                                setStart(localDate(offset));
                                setEnd(localDate(offset + 1));
                              }
                        }
                      />
                    ))}
                  </View>
                  <Input
                    label="Pickup date"
                    helper="YYYY-MM-DD"
                    placeholder="YYYY-MM-DD"
                    value={start}
                    onChangeText={setStart}
                    editable={!checking}
                    maxLength={10}
                    autoCapitalize="none"
                  />
                  <Text variant="labelMd">Pickup time</Text>
                  <View style={s.row}>
                    {['09:00', '12:00', '15:00', '18:00'].map((time) => (
                      <Chip
                        key={time}
                        label={time}
                        selected={startTime === time}
                        onPress={checking ? undefined : () => setStartTime(time)}
                      />
                    ))}
                  </View>
                  <Input
                    label="Return date"
                    helper="YYYY-MM-DD"
                    placeholder="YYYY-MM-DD"
                    value={end}
                    onChangeText={setEnd}
                    editable={!checking}
                    maxLength={10}
                    autoCapitalize="none"
                  />
                  <Text variant="labelMd">Return time</Text>
                  <View style={s.row}>
                    {['09:00', '12:00', '15:00', '18:00'].map((time) => (
                      <Chip
                        key={time}
                        label={time}
                        selected={endTime === time}
                        onPress={checking ? undefined : () => setEndTime(time)}
                      />
                    ))}
                  </View>
                  {error ? (
                    <Text variant="bodySm" color={colors.danger} accessibilityLiveRegion="polite">
                      {error}
                    </Text>
                  ) : (
                    <View style={styles.between}>
                      <Text variant="labelLg">Estimated rental subtotal</Text>
                      <Text variant="headlineSm" color={colors.primary}>
                        {formatCurrency(days * item.price_per_day)}
                      </Text>
                    </View>
                  )}
                  {!!message && <Notice text={message} />}
                  <Button
                    label="Continue to handover"
                    disabled={!!error}
                    loading={checking}
                    onPress={() => void continueFromDates()}
                  />
                  <Button
                    label="Back to equipment"
                    variant="ghost"
                    disabled={checking}
                    onPress={() => setStep('details')}
                  />
                </Card>
              )}

              {step === 'handover' && (
                <Card style={s.card}>
                  <Text variant="headlineSm">How will you get it?</Text>
                  {route.params.requestId ? (
                    <Notice text={`Linked to service request #${route.params.requestId}.`} />
                  ) : null}
                  <Text variant="labelMd">Handover method</Text>
                  <View style={s.row}>
                    <Chip
                      label="Pick up"
                      selected={handoverMethod === 'pickup'}
                      onPress={() => setHandoverMethod('pickup')}
                    />
                    {canDeliver ? (
                      <Chip
                        label="Request delivery"
                        selected={handoverMethod === 'delivery'}
                        onPress={() => setHandoverMethod('delivery')}
                      />
                    ) : null}
                  </View>
                  {handoverMethod === 'delivery' ? (
                    <>
                      <Input
                        label="Delivery address"
                        placeholder="Enter the delivery address"
                        value={handoverLocation}
                        onChangeText={setHandoverLocation}
                        multiline
                        maxLength={500}
                      />
                      <Text variant="bodySm" color={colors.textSecondary}>
                        The owner confirms delivery availability and final fee. No payment is collected in-app.
                      </Text>
                    </>
                  ) : (
                    <Text variant="bodySm" color={colors.textSecondary}>
                      Pickup point: {item.pickup_location || 'Arrange with the owner after approval.'}
                    </Text>
                  )}
                  <Input
                    label="Handover note (optional)"
                    placeholder="Add access, timing, or equipment details"
                    value={customerNote}
                    onChangeText={setCustomerNote}
                    multiline
                    maxLength={2000}
                  />
                  {handoverError ? (
                    <Text variant="bodySm" color={colors.danger}>{handoverError}</Text>
                  ) : null}
                  <Button
                    label="Review request"
                    disabled={!!handoverError}
                    onPress={() => setStep('review')}
                  />
                  <Button label="Change dates" variant="ghost" onPress={() => setStep('dates')} />
                </Card>
              )}

              {step === 'review' && (
                <Card style={s.card}>
                  <Text variant="headlineSm">Booking summary</Text>
                  <View style={styles.receiptDetails}>
                    <DetailLine label="Equipment" value={item.name} />
                    <DetailLine
                      label={handoverMethod === 'delivery' ? 'Delivery' : 'Pickup'}
                      value={`${start} · ${startTime}`}
                    />
                    <DetailLine label="Return" value={`${end} · ${endTime}`} />
                    <DetailLine
                      label={handoverMethod === 'delivery' ? 'Delivery address' : 'Pickup location'}
                      value={
                        handoverMethod === 'delivery'
                          ? handoverLocation.trim()
                          : item.pickup_location || 'Arrange with owner'
                      }
                    />
                    {customerNote.trim() ? <DetailLine label="Note" value={customerNote.trim()} /> : null}
                    {route.params.requestId ? (
                      <DetailLine label="Related job" value={`Request #${route.params.requestId}`} last />
                    ) : null}
                  </View>

                  <RentalPriceBreakdown
                    days={days}
                    dailyRate={item.price_per_day}
                    deposit={item.deposit}
                    deliveryRequested={handoverMethod === 'delivery'}
                    deliveryFee={item.delivery_fee}
                  />

                  <Notice text="Next: the owner reviews your request. No payment or deposit is collected here." />
                  {!!message && <Notice text={message} />}
                  <Button
                    label="Send booking request"
                    loading={busy}
                    disabled={!!error || !!handoverError}
                    onPress={() => void book()}
                  />
                  <Button
                    label="Edit handover"
                    variant="ghost"
                    disabled={busy}
                    onPress={() => setStep('handover')}
                  />
                </Card>
              )}
            </>
          )}
        </>
      )}
    </FeaturePage>
  );
}

function DetailLine({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.detailRow, !last && styles.detailDivider]}>
      <Text variant="bodySm" color={colors.textMuted}>{label}</Text>
      <Text variant="labelMd" style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.xs },
  filters: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  price: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.base, padding: spacing.xl },
  center: { textAlign: 'center' },
  photoBadge: { position: 'absolute', left: 8, top: 8 },
  approvalBadge: {
    position: 'absolute',
    right: 8,
    top: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  approvalPending: { backgroundColor: '#FEF3C7' },
  approvalRejected: { backgroundColor: '#FEE2E2' },
  flexBtn: { flex: 1 },
  catalogGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  catalogCard: { width: '48.5%', padding: 0, overflow: 'hidden' },
  catalogPhoto: { height: 112, borderRadius: 0 },
  catalogCopy: { padding: spacing.md, gap: 4 },
  stepperBar: { flexDirection: 'row', gap: spacing.sm },
  stepperCol: { flex: 1, borderTopWidth: 3, borderTopColor: '#D6E1EF', paddingTop: 7 },
  stepperColActive: { borderTopColor: colors.primary },
  receiptDetails: { width: '100%' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm },
  detailDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  detailValue: { textAlign: 'right', flexShrink: 1 },
  breakdown: {
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: '#CDDCF4',
    borderRadius: radius.md,
    backgroundColor: '#F3F7FF',
    padding: spacing.md,
    width: '100%',
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  breakdownDivider: { borderTopWidth: 1, borderTopColor: '#D9E4F3' },
  breakdownLabel: { flex: 1, gap: 2 },
});
