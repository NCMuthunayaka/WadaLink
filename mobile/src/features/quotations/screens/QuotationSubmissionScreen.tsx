import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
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
  const submitting = useRef(false);
  const [sent, setSent] = useState(false);
  const [duration, setDuration] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const availableAt = Date.parse(availability);
  const valid = !!amount.trim()
    && Number.isFinite(Number(amount))
    && Number(amount) >= 0
    && Number.isFinite(availableAt)
    && notes.length <= 2000
    && (!duration.trim() || Number.isFinite(Number(duration)) && Number(duration) > 0);

  const submit = async () => {
    if (!valid || submitting.current || sent) return;
    if (availableAt <= Date.now()) {
      setMessage('Choose an arrival time in the future.');
      return;
    }
    submitting.current = true;
    setSaving(true);
    setMessage('');
    try {
      await http.post('/quotations', {
        request_id: route.params.requestId,
        proposed_price: Number(amount),
        available_from: new Date(availableAt).toISOString(),
        message: notes,
        estimated_duration_hours: duration.trim() ? Number(duration) : undefined,
      });
      setSent(true);
      setMessage('Quotation sent to the customer.');
    } catch (error) {
      setMessage(toApiError(error).message);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScreenHeader title="Send a quotation" onBack={() => navigation.goBack()} /><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><View style={styles.progress}><View style={styles.stepActive}><Text variant="labelLg" color={colors.primary}>1</Text></View><View style={styles.progressLine} /><View style={styles.step}><Text variant="labelLg" color={colors.textMuted}>2</Text></View><Text variant="labelMd" color={colors.textMuted}>Review before sending</Text></View><View style={styles.intro}><Text variant="headlineMd">Make a clear offer</Text><Text variant="bodyMd" color={colors.textSecondary}>Give the customer a price, arrival time and a short explanation of what is included.</Text></View><Card style={styles.form}><Input label="Your price (LKR)" placeholder="e.g. 125" editable={!sent && !saving} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" leftIcon="payments" /><Input label="When can you arrive?" placeholder="YYYY-MM-DDTHH:mm (local time)" editable={!sent && !saving} value={availability} onChangeText={setAvailability} leftIcon="schedule" /><Input label="Estimated hours (optional)" value={duration} onChangeText={setDuration} keyboardType="decimal-pad" editable={!sent && !saving} /><Input label="Note for the customer" placeholder="Explain what is included…" editable={!sent && !saving} maxLength={2000} value={notes} onChangeText={setNotes} multiline leftIcon="description" /><View style={styles.tip}><Icon name="lightbulb-outline" size={20} color={colors.secondary} /><View style={styles.tipCopy}><Text variant="labelMd" color={colors.secondary}>Helpful tip</Text><Text variant="bodySm" color={colors.textSecondary}>Mention materials, travel and what your price includes.</Text></View></View><Button label={sent ? 'Quotation sent' : 'Send quotation'} size="lg" fullWidth loading={saving} disabled={!valid || sent || saving} icon="send" onPress={() => void submit()} />{sent ? <Button label="Return to job" variant="outline" fullWidth onPress={() => navigation.goBack()} /> : null}{message ? <Text variant="bodyMd" color={message.startsWith('Quotation') ? colors.success : colors.danger}>{message}</Text> : null}</Card></ScrollView></KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.base, gap: spacing.lg, paddingBottom: spacing.xxxl }, progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, stepActive: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight }, step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceContainer }, progressLine: { height: 2, flex: 1, backgroundColor: colors.primaryLight }, intro: { gap: spacing.xs }, form: { gap: spacing.md }, tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.secondaryContainer }, tipCopy: { flex: 1, gap: spacing.xs } });
