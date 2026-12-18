import ConfirmationSheet from '@/components/common/ConfirmationSheet';
import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import { colors, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import { privateMediaImageSource, type UploadedMedia } from '@/services/api/media';
import type { RootStackParamList } from '@/navigation/types';
import type { Job } from './JobsScreen';
import JobTrackingMap, { type JobTracking } from '../components/JobTrackingMap';

const flow = ['open', 'assigned', 'in_progress', 'completed'];
const label: Record<string, string> = {
  open: 'Request sent',
  assigned: 'Provider assigned',
  in_progress: 'Work in progress',
  completed: 'Completed',
};

export default function JobDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'JobDetail'>) {
  const id = route.params.requestId;
  const provider = useAppSelector(selectUser)?.role === 'provider';
  const job = useRemote<Job>(provider ? `/providers/jobs/${id}` : `/requests/${id}`);
  const hasTrackingAccess = !provider || (job.data && job.data.status !== 'open');
  const tracking = useRemote<JobTracking>(
    hasTrackingAccess ? `${provider ? '/providers/jobs' : '/requests'}/${id}/tracking` : null,
  );
  const attachments = useRemote<UploadedMedia[]>(
    hasTrackingAccess ? `/media/requests/${id}` : null,
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('unsafe_behavior');
  const [reportDetails, setReportDetails] = useState('');
  const item = job.data;
  const current = item ? Math.max(0, flow.indexOf(item.status)) : 0;

  async function act(action: 'start' | 'complete' | 'cancel') {
    setBusy(true);
    setMessage('');
    try {
      await http.post(
        provider ? `/providers/jobs/${id}/${action}` : `/requests/${id}/${action}`,
      );
      await job.reload();
      await tracking.reload();
      setMessage('Job updated.');
    } catch (error) {
      setMessage(toApiError(error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitComplaint() {
    setBusy(true);
    setMessage('');
    try {
      await http.post(`/complaints/requests/${id}`, { reason: reportReason, details: reportDetails });
      setShowReport(false);
      setReportDetails('');
      setMessage('Your report was sent confidentially to the WadaLink admin team.');
    } catch (error) {
      setMessage(toApiError(error).message);
    } finally {
      setBusy(false);
    }
  }

  function refresh() {
    void job.reload();
    void tracking.reload();
    void attachments.reload();
  }

  return (
    <FeaturePage title="Job details" refresh={refresh} refreshing={job.loading}>
      {job.error ? <Notice text={job.error} retry={() => void job.reload()} /> : null}
      {item ? (
        <>
          <Card style={s.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroIcon}><Icon name="work" size={21} color={colors.primary} /></View>
              <Text variant="labelMd" color={colors.borderStrong}>{item.urgency} priority</Text>
            </View>
            <Text color={colors.textInverse} variant="headlineMd">{item.title}</Text>
            <Text color={colors.borderStrong}>{item.address}</Text>
          </Card>

          <Card style={styles.timelineCard}>
            <Text variant="headlineSm">Where things stand</Text>
            {flow.map((step, index) => {
              const done = index <= current;
              const active = index === current;
              return (
                <View key={step} style={styles.timelineRow}>
                  <View style={styles.timelineMarkerWrap}>
                    <View style={[styles.marker, done && styles.markerDone, active && styles.markerActive]}>
                      {done ? <Icon name="check" size={14} color={colors.textInverse} /> : null}
                    </View>
                    {index < flow.length - 1 ? <View style={[styles.line, index < current && styles.lineDone]} /> : null}
                  </View>
                  <View style={styles.timelineText}>
                    <Text variant="labelLg" color={done ? colors.textPrimary : colors.textMuted}>{label[step]}</Text>
                    {active ? <Text variant="bodySm" color={colors.textSecondary}>Current step</Text> : null}
                  </View>
                </View>
              );
            })}
          </Card>

          <Card style={s.card}>
            <Text variant="headlineSm">About this request</Text>
            <Text color={colors.textSecondary}>{item.description}</Text>
            <View style={styles.infoRow}>
              <Icon name="location-on" size={18} color={colors.secondary} />
              <Text style={styles.infoText}>{item.address}</Text>
            </View>
            {item.budgetMax != null ? (
              <View style={styles.infoRow}>
                <Icon name="payments" size={18} color={colors.secondary} />
                <Text style={styles.infoText}>Budget up to {item.budgetMax}</Text>
              </View>
            ) : null}
          </Card>

          {hasTrackingAccess ? (
            <>
              {tracking.error ? <Notice text={tracking.error} retry={() => void tracking.reload()} /> : null}
              <JobTrackingMap tracking={tracking.data} />
            </>
          ) : null}

          {attachments.error ? <Notice text={attachments.error} retry={() => void attachments.reload()} /> : null}
          {attachments.data?.length ? (
            <Card style={s.card}>
              <Text variant="headlineSm">Request photos</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.attachments}>
                {attachments.data.map((photo) => (
                  <Image
                    key={photo.id}
                    source={privateMediaImageSource(photo.url)}
                    style={styles.attachment}
                    accessibilityLabel="Service request photo"
                  />
                ))}
              </ScrollView>
            </Card>
          ) : null}

          <View style={styles.actions}>
            {!provider && ['open', 'assigned', 'in_progress'].includes(item.status) ? (
              <Button size="lg" variant="outline" label="Rent equipment for this job" onPress={() => navigation.navigate('EquipmentCatalog', { requestId: id })} />
            ) : null}
            {!provider && item.status === 'open' ? (
              <>
                <Button size="lg" label="Find matching providers" icon="search" onPress={() => navigation.navigate('MatchingProviders', { requestId: id })} />
                <Button size="lg" variant="outline" label="Compare quotations" icon="compare-arrows" onPress={() => navigation.navigate('QuotationComparison', { requestId: id })} />
              </>
            ) : null}
            {provider && item.canQuote ? (
              <Button size="lg" label="Prepare quotation" icon="request-quote" onPress={() => navigation.navigate('QuotationSubmission', { requestId: id })} />
            ) : null}
            {provider && item.status === 'assigned' ? (
              <Button size="lg" loading={busy} label="Start work" icon="play-arrow" onPress={() => void act('start')} />
            ) : null}
            {provider && item.status === 'in_progress' ? (
              <Button size="lg" loading={busy} label="Mark completed" icon="check-circle" onPress={() => void act('complete')} />
            ) : null}
            {['assigned', 'in_progress', 'completed'].includes(item.status) ? (
              <Button size="lg" variant="secondary" label="Message about this job" icon="chat-bubble-outline" onPress={() => navigation.navigate('Chat', { requestId: id })} />
            ) : null}
            {!provider && item.status === 'completed' ? (
              <Button size="lg" variant="outline" label="Reviews and feedback" icon="star-outline" onPress={() => navigation.navigate('Reviews', { requestId: id })} />
            ) : null}
            {provider && item.status === 'completed' ? (
              <Button size="lg" variant="outline" label="Rate your customer" icon="star-outline" onPress={() => navigation.navigate('Reviews', { requestId: id })} />
            ) : null}
            {!showReport && ['assigned', 'in_progress', 'completed'].includes(item.status) ? (
              <Button size="lg" variant="ghost" label="Report unsafe or harmful behavior" icon="warning" onPress={() => setShowReport(true)} />
            ) : null}
            {showReport ? (
              <Card style={s.card}>
                <Text variant="headlineSm">Report a safety or conduct concern</Text>
                <Text color={colors.textSecondary}>Your report goes to WadaLink admins for review. Share urgent danger with local emergency services too.</Text>
                <View style={styles.reportReasons}>
                  {[
                    ['unsafe_behavior', 'Unsafe behavior'], ['harassment', 'Harassment'],
                    ['fraud_or_payment', 'Fraud or payment'], ['poor_service', 'Poor service'],
                    ['property_damage', 'Property damage'], ['discrimination', 'Discrimination'], ['other', 'Other'],
                  ].map(([value, title]) => <Chip key={value} label={title} selected={reportReason === value} onPress={() => setReportReason(value)} />)}
                </View>
                <Input label="What happened?" placeholder="Describe the incident (at least 10 characters)" multiline maxLength={4000} value={reportDetails} onChangeText={setReportDetails} />
                <Button size="lg" variant="danger" label="Send confidential report" loading={busy} disabled={reportDetails.trim().length < 10} onPress={() => void submitComplaint()} />
                <Button size="lg" variant="ghost" label="Cancel" onPress={() => setShowReport(false)} />
              </Card>
            ) : null}
            {!provider && item.status === 'open' ? (
              <Button size="lg" variant="danger" loading={busy} label="Cancel request" icon="close" onPress={() => setConfirmCancel(true)} />
            ) : null}
          </View>
        </>
      ) : null}
      <ConfirmationSheet visible={confirmCancel} title="Cancel this request?" message="Providers will no longer be able to quote for this request. You can go back to keep it open." confirmLabel="Cancel request" destructive busy={busy} onConfirm={() => { setConfirmCancel(false); void act('cancel'); }} onClose={() => setConfirmCancel(false)} />
      {message ? <Notice text={message} /> : null}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  timelineCard: { gap: spacing.md },
  timelineRow: { flexDirection: 'row', minHeight: 54 },
  timelineMarkerWrap: { width: 30, alignItems: 'center' },
  marker: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  markerDone: { backgroundColor: colors.secondary },
  markerActive: { borderWidth: 3, borderColor: colors.primary, backgroundColor: colors.primary },
  line: { width: 2, flex: 1, backgroundColor: colors.border },
  lineDone: { backgroundColor: colors.secondary },
  timelineText: { flex: 1, paddingLeft: spacing.sm, paddingTop: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  infoText: { flex: 1, color: colors.textSecondary, lineHeight: 21 },
  attachments: { gap: spacing.sm },
  attachment: { width: 176, height: 144, borderRadius: 12, backgroundColor: colors.surfaceLow },
  actions: { gap: spacing.sm },
  reportReasons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
