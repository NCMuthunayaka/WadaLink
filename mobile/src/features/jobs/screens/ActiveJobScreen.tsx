import React, { useState } from 'react';
import { ImageBackground, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import type { RootStackParamList } from '@/navigation/types';
import type { Job } from './JobsScreen';

export default function ActiveJobScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'ActiveJob'>) {
  const job = useRemote<Job>(`/providers/jobs/${route.params.requestId}`);
  const [checks, setChecks] = useState([false, false, false]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const item = job.data;
  async function transition(action: 'start' | 'complete') {
    setBusy(true); setMessage('');
    try { await http.post(`/providers/jobs/${route.params.requestId}/${action}`); await job.reload(); setMessage(action === 'start' ? 'Work started and the customer can see the update.' : 'Job marked complete.'); }
    catch (error) { setMessage(toApiError(error).message); }
    finally { setBusy(false); }
  }
  return <FeaturePage title="Active job workspace" refresh={() => void job.reload()} refreshing={job.loading}>
    {!!job.error && <Notice text={job.error} retry={() => void job.reload()} />}
    {item ? <>
      <Card variant="dark" style={s.hero}><View style={styles.status}><Icon name="radio-button-checked" size={14} color={colors.secondaryContainer} /><Text variant="labelSm" color={colors.secondaryContainer}>ACTIVE DISPATCH</Text></View><Text variant="headlineMd" color={colors.textInverse}>{item.title}</Text><Text color={colors.borderStrong}>{item.address}</Text><Text color={colors.borderStrong}>{item.urgency} priority · Request #{item.id}</Text></Card>
      <Card style={s.card}><Text variant="headlineSm">Job status</Text><View style={styles.timeline}>{['Accepted', 'Confirmed', 'En route', 'On site', 'Done'].map((label, index) => { const current = item.status === 'assigned' ? 1 : item.status === 'in_progress' ? 3 : item.status === 'completed' ? 4 : 0; return <View key={label} style={styles.step}><View style={[styles.dot, index <= current && styles.dotActive]}>{index <= current ? <Icon name="check" size={13} color={colors.textInverse} /> : null}</View><Text variant="labelSm" color={index <= current ? colors.primary : colors.textMuted}>{label}</Text></View>; })}</View></Card>
      <Card style={s.card}><Text variant="headlineSm">Route and customer</Text><ImageBackground source={require('../../../../assets/generated-service-hero.png')} imageStyle={styles.mapImage} style={styles.map}><View style={styles.mapPill}><Icon name="location-on" size={17} color={colors.primary} /><Text variant="labelMd">{item.address}</Text></View><Text variant="bodySm" color={colors.textInverse}>Live route integration will appear here when GPS is connected.</Text></ImageBackground><Button size="lg" variant="outline" label="Open job chat" icon="chat-bubble-outline" onPress={() => navigation.navigate('Chat', { requestId: item.id })} /></Card>
      <Card style={s.card}><View style={styles.sectionTitle}><Text variant="headlineSm">Safety checklist</Text><Text variant="labelSm" color={colors.secondary}>{checks.filter(Boolean).length}/3 done</Text></View>{['Safety kit checked', 'Main breaker or equipment isolated', 'Site condition recorded'].map((label, index) => <Button key={label} size="lg" variant={checks[index] ? 'secondary' : 'outline'} label={`${checks[index] ? '✓ ' : ''}${label}`} onPress={() => setChecks((current) => current.map((value, itemIndex) => itemIndex === index ? !value : value))} />)}</Card>
      {item.status === 'assigned' ? <Button size="lg" loading={busy} label="Start diagnostic work" icon="play-arrow" onPress={() => void transition('start')} /> : item.status === 'in_progress' ? <Button size="lg" loading={busy} label="Mark job completed" icon="check-circle" onPress={() => void transition('complete')} /> : null}
      {!!message && <Notice text={message} />}
    </> : null}
  </FeaturePage>;
}

const styles = { status: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs }, timeline: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: spacing.xs }, step: { flex: 1, alignItems: 'center' as const, gap: spacing.xs }, dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceContainer, alignItems: 'center' as const, justifyContent: 'center' as const }, dotActive: { backgroundColor: colors.primary }, map: { height: 170, borderRadius: radius.lg, overflow: 'hidden' as const, padding: spacing.md, justifyContent: 'space-between' as const, backgroundColor: colors.dark }, mapImage: { borderRadius: radius.lg, opacity: 0.78 }, mapPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs, padding: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md }, sectionTitle: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const } };
