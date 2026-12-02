import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
<<<<<<< HEAD
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, spacing } from '@/constants/theme';
import { http } from '@/services/api/client';

export default function QuotationSubmissionScreen({ navigation, route }: { navigation: { goBack: () => void }; route: { params: { requestId: string } } }) {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [availability, setAvailability] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async () => { setSaving(true); setMessage(''); try { await http.post('/quotations', { request_id: route.params.requestId, price: Number(amount), availability, notes }); setMessage('Quotation sent to the customer.'); } catch { setMessage('Could not send quotation. Please try again.'); } finally { setSaving(false); } };
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScreenHeader title="Submit quotation" onBack={navigation.goBack} /><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text variant="headlineMd">Make a clear offer</Text><Text variant="bodyMd" color={colors.textSecondary}>Request #{route.params.requestId} · your quotation will be visible to the customer.</Text><Card style={styles.form}><Input label="Your price" placeholder="e.g. 125" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /><Input label="Availability" placeholder="Today, 2:00 PM – 4:00 PM" value={availability} onChangeText={setAvailability} /><Input label="Notes for the customer" placeholder="Explain what is included…" value={notes} onChangeText={setNotes} multiline /><View style={styles.tip}><Text variant="labelMd" color={colors.secondary}>Helpful tip</Text><Text variant="bodySm" color={colors.textSecondary}>Mention materials, travel, and what your price includes.</Text></View><Button label="Send quotation" size="lg" fullWidth loading={saving} disabled={!amount || !availability} onPress={() => void submit()} />{message ? <Text variant="bodyMd" color={message.startsWith('Quotation') ? colors.success : colors.danger}>{message}</Text> : null}</Card></ScrollView></KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.base, gap: spacing.md }, form: { gap: spacing.md, marginTop: spacing.sm }, tip: { backgroundColor: colors.secondaryContainer, borderRadius: 12, padding: spacing.md, gap: spacing.xs } });
=======
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';

export default function QuotationSubmissionScreen({ navigation, route }: { navigation: { goBack: () => void }; route: { params: { requestId: string } } }) {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [availability, setAvailability] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const availableAt = Date.parse(availability);
  const valid = !!amount.trim()
    && Number.isFinite(Number(amount))
    && Number(amount) >= 0
    && Number.isFinite(availableAt);

  const submit = async () => {
    if (!valid) return;
    if (availableAt <= Date.now()) {
      setMessage('Choose an arrival time in the future.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      await http.post('/quotations', {
        request_id: route.params.requestId,
        proposed_price: Number(amount),
        available_from: new Date(availableAt).toISOString(),
        message: notes,
      });
      setMessage('Quotation sent to the customer.');
    } catch (error) {
      setMessage(toApiError(error).message);
    } finally {
      setSaving(false);
    }
  };
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScreenHeader title="Send a quotation" onBack={navigation.goBack} /><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><View style={styles.progress}><View style={styles.stepActive}><Text variant="labelLg" color={colors.primary}>1</Text></View><View style={styles.progressLine} /><View style={styles.step}><Text variant="labelLg" color={colors.textMuted}>2</Text></View><Text variant="labelMd" color={colors.textMuted}>Review before sending</Text></View><View style={styles.intro}><Text variant="headlineMd">Make a clear offer</Text><Text variant="bodyMd" color={colors.textSecondary}>Give the customer a price, arrival time and a short explanation of what is included.</Text></View><Card style={styles.form}><Input label="Your price" placeholder="e.g. 125" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" leftIcon="payments" /><Input label="When can you arrive?" placeholder="YYYY-MM-DDTHH:mm (local time)" value={availability} onChangeText={setAvailability} leftIcon="schedule" /><Input label="Note for the customer" placeholder="Explain what is included…" value={notes} onChangeText={setNotes} multiline leftIcon="description" /><View style={styles.tip}><Icon name="lightbulb-outline" size={20} color={colors.secondary} /><View style={styles.tipCopy}><Text variant="labelMd" color={colors.secondary}>Helpful tip</Text><Text variant="bodySm" color={colors.textSecondary}>Mention materials, travel and what your price includes.</Text></View></View><Button label="Send quotation" size="lg" fullWidth loading={saving} disabled={!valid} icon="send" onPress={() => void submit()} />{message ? <Text variant="bodyMd" color={message.startsWith('Quotation') ? colors.success : colors.danger}>{message}</Text> : null}</Card></ScrollView></KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.base, gap: spacing.lg, paddingBottom: spacing.xxxl }, progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, stepActive: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight }, step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceContainer }, progressLine: { height: 2, flex: 1, backgroundColor: colors.primaryLight }, intro: { gap: spacing.xs }, form: { gap: spacing.md }, tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.secondaryContainer }, tipCopy: { flex: 1, gap: spacing.xs } });
>>>>>>> origin/develop
