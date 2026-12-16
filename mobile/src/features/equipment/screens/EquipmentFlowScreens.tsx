import StateArtwork from '@/components/common/StateArtwork';
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import type { RootStackParamList } from '@/navigation/types';
import { formatCurrency } from '@/utils/format';
import EquipmentPhoto from '../components/EquipmentPhoto';
import RentalCategories from '../components/RentalCategories';
import { localDate, rentalDays, dateError } from '../rentalDates';
export { default as EquipmentPhoto } from '../components/EquipmentPhoto';

export interface Equipment {
  id: number; owner_id: number; name: string; category: string; description?: string;
  image_url?: string; price_per_day: number; deposit: number; delivery_fee?: number;
  delivery_radius?: number; tags?: string[]; status: string; pickup_location?: string; return_location?: string;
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
  return <EquipmentCatalog key={route.key + initialQuery} fleet={fleet} initialQuery={initialQuery} requestId={params?.requestId} />;
}
function EquipmentCatalog({ fleet, initialQuery, requestId }: { fleet: boolean; initialQuery: string; requestId?: string }) {
  const [search, setSearch] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [available, setAvailable] = useState(false);
  const [sort, setSort] = useState<'default' | 'price'>('default');
  const [limit, setLimit] = useState(50);
  useEffect(() => { const timer = setTimeout(() => { setQuery(search.trim()); setLimit(50); }, 300); return () => clearTimeout(timer); }, [search]);
  const url = fleet ? '/equipment/fleet' : '/equipment/?limit=' + limit + '&search=' + encodeURIComponent(query) + (available ? '&status=available' : '');
  const r = useRemote<Equipment[]>(url);
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  const items = [...(r.data ?? [])].filter(item => !fleet || (item.name + ' ' + item.category).toLowerCase().includes(query.toLowerCase()));
  if (sort === 'price') items.sort((a, b) => a.price_per_day - b.price_per_day);
  return <FeaturePage title={fleet ? 'Your equipment' : 'Find equipment'} refresh={() => void r.reload()} refreshing={r.loading}>
    <View style={styles.intro}><Text variant="headlineLg">{fleet ? 'Ready for the next rental' : 'Tools for your next task'}</Text><Text color={colors.textSecondary}>{fleet ? 'Manage listings, requests and returns.' : 'Browse equipment. Choose dates. Request a booking.'}</Text></View>
    <Input label="Search equipment" placeholder="Try drill or pressure washer" leftIcon="search" value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={() => setQuery(search.trim())} rightIcon={search ? 'close' : undefined} onRightIconPress={() => setSearch('')} />
    {!fleet && <RentalCategories onSelect={setSearch} />}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
      {!fleet && <Chip label="Available now" selected={available} icon="check-circle" onPress={() => { setAvailable(!available); setLimit(50); }} />}
      <Chip label="Price: low to high" selected={sort === 'price'} icon="sort" onPress={() => setSort(sort === 'price' ? 'default' : 'price')} />
    </ScrollView>
    <View style={s.row}>
      {fleet && <Button label="Add equipment" icon="add" onPress={() => nav.navigate('EquipmentForm')} />}
      <Button variant="outline" icon="event" label="My reservations" onPress={() => nav.navigate('Reservations')} />
    </View>
    <Text variant="labelMd" color={colors.textSecondary}>{r.loading ? 'Updating results…' : items.length + ' items loaded'}</Text>
    {r.loading ? <LoadingState label="Finding equipment…" /> : r.error ? <Notice text={r.error} retry={() => void r.reload()} /> : !items.length ? <Card style={styles.empty}><StateArtwork kind="results" /><Text variant="headlineSm">No matching equipment</Text><Text color={colors.textSecondary}>{fleet ? 'Add your first listing or clear your search.' : 'Try another search or remove the availability filter.'}</Text><Button label="Clear filters" variant="secondary" onPress={() => { setSearch(''); setAvailable(false); setSort('default'); }} /></Card> : items.map(item => <Card key={item.id} style={s.card}>
      <EquipmentPhoto url={item.image_url} name={item.name} />
      <View style={styles.between}><Text variant="labelMd" color={colors.textSecondary}>{item.category}</Text><Text variant="labelMd" color={item.status === 'available' ? colors.secondary : colors.textSecondary}>{item.status.replaceAll('_', ' ')}</Text></View>
      <Text variant="headlineSm">{item.name}</Text>
      <View style={styles.price}><Text variant="headlineSm" color={colors.primary}>{formatCurrency(item.price_per_day)}</Text><Text color={colors.textSecondary}>/ day</Text></View>
      <Text variant="bodySm" color={colors.textSecondary}>Refundable deposit {formatCurrency(item.deposit)}</Text>
      <Button label="View equipment" variant="secondary" onPress={() => nav.navigate('EquipmentDetail', { equipmentId: String(item.id), requestId })} />
      {fleet && <Button variant="outline" label="Edit listing" onPress={() => nav.navigate('EquipmentForm', { equipmentId: String(item.id) })} />}
    </Card>)}
    {!fleet && !r.loading && !r.error && items.length === limit && limit < 100 && <Button label="Load more equipment" variant="outline" onPress={() => setLimit(100)} />}
    {!fleet && items.length === 100 && <Text color={colors.textSecondary}>Showing the first 100 results. Search to narrow the catalog.</Text>}
  </FeaturePage>;
}
export function FleetScreen() { return <EquipmentCatalogScreen fleet />; }

function PriceLine({ label, amount, total = false }: { label: string; amount: number; total?: boolean }) {
  return <View style={styles.between}><Text variant={total ? 'labelLg' : 'bodyMd'} style={styles.grow}>{label}</Text><Text variant={total ? 'headlineSm' : 'labelLg'} color={total ? colors.primary : colors.textPrimary}>{formatCurrency(amount)}</Text></View>;
}

export function EquipmentDetailScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'EquipmentDetail'>) {
  const id = route.params.equipmentId;
  const r = useRemote<Equipment>('/equipment/' + id);
  const customer = useAppSelector(selectUser)?.role === 'customer';
  const [step, setStep] = useState<'details' | 'dates' | 'review' | 'sent'>('details');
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
  const handoverError = handoverMethod === 'delivery' && !handoverLocation.trim()
    ? 'Enter a delivery address to continue.'
    : '';
  const days = rentalDays(start, end);
  const unavailable = item && ['maintenance', 'unavailable', 'suspended'].includes(item.status);
  async function reviewDates() {
    if (error || checking) return;
    setChecking(true); setMessage('');
    try {
      const availability = await http.get<{ available: boolean; message: string }>('/reservations/check-availability', { params: { equipment_id: Number(id), start_date: start + 'T' + startTime + ':00', end_date: end + 'T' + endTime + ':00' } });
      if (availability.data.available) setStep('review');
      else setMessage(availability.data.message);
    } catch (e) { setMessage(toApiError(e).message); }
    finally { setChecking(false); }
  }
  async function book() {
    if (submitting.current || error || !item) return;
    submitting.current = true; setBusy(true); setMessage('');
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
      setReceipt(result.data); setStep('sent');
    } catch (e) { setMessage(toApiError(e).message); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <FeaturePage title={step === 'sent' ? 'Request sent' : step === 'review' ? 'Review your request' : step === 'dates' ? 'Choose rental dates' : 'Equipment details'} refresh={step === 'details' ? () => void r.reload() : undefined} refreshing={r.loading}>
    {r.loading && !item ? <LoadingState label="Loading equipment…" /> : r.error ? <Notice text={r.error} retry={() => void r.reload()} /> : null}
    {item && <>
      {step === 'sent' && receipt ? <Card style={styles.empty}>
        <StateArtwork kind="submitted" />
        <Text variant="headlineMd">Your request is with the owner</Text>
        <Text color={colors.textSecondary}>Reservation #{receipt.id} · {receipt.status === 'pending' ? 'Awaiting approval' : receipt.status.replaceAll('_', ' ')}</Text>
        <Text>{item.name}</Text><Text color={colors.textSecondary}>{start} to {end}</Text>
        <Text color={colors.textSecondary}>{startTime} pickup · {endTime} return · {receipt.handover_method === 'delivery' ? 'Delivery requested' : 'Customer pickup'}</Text>
        {receipt.handover_location ? <Text color={colors.textSecondary}>Handover location: {receipt.handover_location}</Text> : null}
        {receipt.owner_business_name ? <Text>{receipt.owner_business_name}</Text> : null}
        {receipt.owner_name ? <Text color={colors.textSecondary}>Owner: {receipt.owner_name}</Text> : null}
        {receipt.owner_phone ? <Text color={colors.textSecondary}>Contact: {receipt.owner_phone}</Text> : null}
        <Text variant="headlineSm">{formatCurrency(receipt.total_price)} rental subtotal</Text>
        {receipt.delivery_fee > 0 ? <Text variant="bodySm" color={colors.textSecondary}>Estimated delivery fee: {formatCurrency(receipt.delivery_fee)} · confirm with the owner; not collected here.</Text> : null}
        <Text variant="bodySm" color={colors.textSecondary}>No payment was collected. Track the owner’s decision in your reservations.</Text>
        <Button label="View reservations" fullWidth onPress={() => navigation.replace('Reservations')} />
      </Card> : <>
        {step !== 'details' && <View style={styles.progress}>{['Dates', 'Review', 'Request sent'].map((label, index) => <View key={label} style={styles.progressItem}><View style={[styles.stepDot, index <= (step === 'review' ? 1 : 0) && styles.stepActive]}><Text variant="labelMd" color={index <= (step === 'review' ? 1 : 0) ? colors.onPrimary : colors.textSecondary}>{index + 1}</Text></View><Text variant="bodySm">{label}</Text></View>)}</View>}
        {step === 'details' && <EquipmentPhoto url={item.image_url} name={item.name} />}
        <Card style={s.card}>
          <Text variant="labelMd" color={colors.textSecondary}>{item.category} · {item.status.replaceAll('_', ' ')}</Text>
          <Text variant="headlineMd">{item.name}</Text>
          <View style={styles.price}><Text variant="headlineSm" color={colors.primary}>{formatCurrency(item.price_per_day)}</Text><Text color={colors.textSecondary}>/ day</Text></View>
          {step === 'details' && <><Text color={colors.textSecondary}>{item.description || 'Ask the owner about specifications and included accessories.'}</Text><PriceLine label="Refundable deposit" amount={item.deposit} /><Text variant="bodyMd">Pickup: {item.pickup_location || 'Arrange with the owner'}</Text>{item.return_location ? <Text>Return: {item.return_location}</Text> : null}{item.delivery_fee ? <Text variant="bodySm" color={colors.textSecondary}>Delivery may be available from {formatCurrency(item.delivery_fee)}. Arrange with the owner.</Text> : null}<Text variant="bodySm" color={colors.textSecondary}>Requests require owner approval. Availability is checked for your chosen dates.</Text></>}
        </Card>
        {step === 'details' && customer && <Button label={unavailable ? 'Currently unavailable' : 'Choose dates'} disabled={!!unavailable} size="lg" fullWidth onPress={() => setStep('dates')} />}
        {step === 'dates' && <Card style={s.card}>
          <Text variant="headlineSm">When do you need it?</Text>
          <Input label="Pickup date" helper="YYYY-MM-DD" placeholder="YYYY-MM-DD" value={start} onChangeText={setStart} editable={!checking} maxLength={10} autoCapitalize="none" />
          <Text variant="labelMd">Pickup time</Text>
          <View style={s.row}>{['09:00', '12:00', '15:00', '18:00'].map(time => <Chip key={time} label={time} selected={startTime === time} onPress={checking ? undefined : () => setStartTime(time)} />)}</View>
          <View style={s.row}>{[1, 2, 3].map(offset => <Chip key={offset} label={offset === 1 ? 'Tomorrow' : 'In ' + offset + ' days'} selected={start === localDate(offset)} onPress={checking ? undefined : () => { setStart(localDate(offset)); setEnd(localDate(offset + 1)); }} />)}</View>
          <Input label="Return date" helper="YYYY-MM-DD" placeholder="YYYY-MM-DD" value={end} onChangeText={setEnd} editable={!checking} maxLength={10} autoCapitalize="none" />
          <Text variant="labelMd">Return time</Text>
          <View style={s.row}>{['09:00', '12:00', '15:00', '18:00'].map(time => <Chip key={time} label={time} selected={endTime === time} onPress={checking ? undefined : () => setEndTime(time)} />)}</View>
          {error ? <Text variant="bodySm" color={colors.danger} accessibilityLiveRegion="polite">{error}</Text> : <PriceLine label={days + (days === 1 ? ' day rental' : ' days rental')} amount={days * item.price_per_day} />}
          {!!message && <Notice text={message} />}
          <Button label="Review request" disabled={!!error} loading={checking} onPress={() => void reviewDates()} />
          <Button label="Back to equipment" variant="ghost" disabled={checking} onPress={() => setStep('details')} />
        </Card>}
        {step === 'review' && <Card style={s.card}>
          <Text variant="headlineSm">Booking summary</Text>
          {route.params.requestId ? <Text>For service request #{route.params.requestId}</Text> : null}
          <Text>{start} {startTime} to {end} {endTime}</Text><Text variant="bodySm" color={colors.textSecondary}>{days} rental {days === 1 ? 'day' : 'days'}</Text>
          <PriceLine label="Rental subtotal" amount={days * item.price_per_day} total />
          <PriceLine label="Refundable deposit" amount={item.deposit} />
          <Text variant="labelMd">Handover method</Text>
          <View style={s.row}>
            <Chip label="Pick up" selected={handoverMethod === 'pickup'} onPress={() => setHandoverMethod('pickup')} />
            {Number(item.delivery_radius ?? 0) > 0 ? <Chip label="Request delivery" selected={handoverMethod === 'delivery'} onPress={() => setHandoverMethod('delivery')} /> : null}
          </View>
          {handoverMethod === 'delivery' ? <>
            <Input label="Delivery address" placeholder="Enter the delivery address" value={handoverLocation} onChangeText={setHandoverLocation} multiline maxLength={500} />
            <Text variant="bodySm" color={colors.textSecondary}>Estimated delivery fee: {formatCurrency(item.delivery_fee ?? 0)}. The owner will confirm availability and arrangements; no payment is collected in the app.</Text>
          </> : <Text variant="bodySm" color={colors.textSecondary}>Pickup point: {item.pickup_location || 'Arrange with the owner after approval.'}</Text>}
          <Input label="Handover note (optional)" placeholder="Add access, timing, or equipment details" value={customerNote} onChangeText={setCustomerNote} multiline maxLength={2000} />
          {handoverError ? <Text variant="bodySm" color={colors.danger}>{handoverError}</Text> : null}
          <Text variant="bodySm" color={colors.textSecondary}>The deposit is separate from the rental price. Confirm all payment arrangements directly with the owner.</Text>
          {!!message && <Notice text={message} />}
          <Button label="Send booking request" loading={busy} disabled={!!error || !!handoverError} onPress={() => void book()} />
          <Button label="Change dates" variant="ghost" disabled={busy} onPress={() => setStep('dates')} />
        </Card>}
      </>}
    </>}
  </FeaturePage>;
}
const styles = StyleSheet.create({
  intro: { gap: spacing.sm },
  filters: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  price: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.xs },
  grow: { flexShrink: 1 },
  empty: { gap: spacing.base, padding: spacing.xl },
  progress: { flexDirection: 'row', justifyContent: 'space-around', gap: spacing.sm },
  progressItem: { alignItems: 'center', gap: spacing.sm, flex: 1 },
  stepDot: { width: 28, height: 28, borderRadius: radius.pill, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepActive: { backgroundColor: colors.primary },
  successIcon: { width: 64, height: 64, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.secondaryContainer },
});
