import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import Input from '@/components/ui/Input';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { formatCurrency } from '@/utils/format';

function isFutureTimestamp(timestamp: number): boolean {
  return timestamp > Date.now();
}

export default function QuotationSubmissionScreen({
  navigation,
  route,
}: {
  navigation: { goBack: () => void };
  route: { params: { requestId: string } };
}) {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [availability, setAvailability] = useState('');
  const [duration, setDuration] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const submitting = useRef(false);
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const availableAt = Date.parse(availability);
  const valid =
    !!amount.trim() &&
    Number.isFinite(Number(amount)) &&
    Number(amount) >= 0 &&
    Number.isFinite(availableAt) &&
    notes.length <= 2000 &&
    (!duration.trim() || (Number.isFinite(Number(duration)) && Number(duration) > 0));

  const goToReview = () => {
    setMessage('');
    if (!valid) return;
    if (!isFutureTimestamp(availableAt)) {
      setMessage('Choose an arrival time in the future.');
      return;
    }
    setReviewing(true);
  };

  const submit = async () => {
    if (!valid || submitting.current || sent) return;
    if (!isFutureTimestamp(availableAt)) {
      setMessage('Choose an arrival time in the future.');
      setReviewing(false);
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

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title="Create a quotation" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.progress}>
          <View style={styles.stepActive}>
            <Text variant="labelLg" color={colors.primary}>1</Text>
          </View>
          <View style={[styles.progressLine, reviewing && styles.progressLineActive]} />
          <View style={reviewing || sent ? styles.stepActive : styles.step}>
            <Text variant="labelLg" color={reviewing || sent ? colors.primary : colors.textMuted}>2</Text>
          </View>
          <Text variant="labelMd" color={reviewing || sent ? colors.primary : colors.textMuted}>
            {sent ? 'Quotation sent' : reviewing ? 'Review quotation' : 'Enter offer details'}
          </Text>
        </View>

        <View style={styles.intro}>
          <Text variant="headlineMd">{reviewing ? 'Review your quotation' : 'Make a clear offer'}</Text>
          <Text variant="bodyMd" color={colors.textSecondary}>
            {reviewing
              ? 'Confirm the price, arrival time, and included work before sending to the customer.'
              : 'Give the customer a clear price, arrival time, and a short summary of what is included.'}
          </Text>
        </View>

        {reviewing || sent ? (
          <Card style={styles.form}>
            <DetailRow label="Quote price" value={formatCurrency(Number(amount || 0))} highlight />
            <DetailRow label="Arrival" value={new Date(availableAt).toLocaleString()} />
            <DetailRow label="Estimated duration" value={duration.trim() ? `${duration} hours` : 'Not supplied'} />
            <View style={styles.scopeBox}>
              <Text variant="labelSm" color={colors.textMuted}>Work included</Text>
              <Text color={colors.textSecondary}>{notes.trim() || 'No note supplied.'}</Text>
            </View>
            {!sent ? (
              <Button
                label="Edit quotation"
                variant="ghost"
                disabled={saving}
                onPress={() => setReviewing(false)}
              />
            ) : null}
            <Button
              label={sent ? 'Quotation sent' : 'Submit quotation'}
              size="lg"
              fullWidth
              loading={saving}
              disabled={sent || saving}
              icon={sent ? 'check' : 'send'}
              onPress={() => void submit()}
            />
            {sent ? (
              <Button label="Return to job" variant="outline" fullWidth onPress={() => navigation.goBack()} />
            ) : null}
            {message ? (
              <Text variant="bodyMd" color={message.startsWith('Quotation') ? colors.success : colors.danger}>
                {message}
              </Text>
            ) : null}
          </Card>
        ) : (
          <Card style={styles.form}>
            <Input
              label="Quoted price (LKR)"
              placeholder="e.g. 4500"
              editable={!saving}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              leftIcon="payments"
            />
            <Input
              label="Arrival date & time"
              placeholder="YYYY-MM-DDTHH:mm (local time)"
              editable={!saving}
              value={availability}
              onChangeText={setAvailability}
              leftIcon="schedule"
            />
            <Input
              label="Estimated duration (hours, optional)"
              value={duration}
              onChangeText={setDuration}
              keyboardType="decimal-pad"
              editable={!saving}
            />
            <Input
              label="Work included"
              placeholder="Explain materials, call-out, and what your price includes…"
              editable={!saving}
              maxLength={2000}
              value={notes}
              onChangeText={setNotes}
              multiline
              leftIcon="description"
            />
            <View style={styles.tip}>
              <Icon name="lightbulb-outline" size={20} color={colors.secondary} />
              <View style={styles.tipCopy}>
                <Text variant="labelMd" color={colors.secondary}>Helpful tip</Text>
                <Text variant="bodySm" color={colors.textSecondary}>
                  Mention materials, travel, and what is included so customers can compare quotes fairly.
                </Text>
              </View>
            </View>
            {message ? <Text variant="bodyMd" color={colors.danger}>{message}</Text> : null}
            <Button
              label="Review quotation"
              size="lg"
              fullWidth
              disabled={!valid || saving}
              trailingIcon="arrow-forward"
              onPress={goToReview}
            />
          </Card>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DetailRow({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.detailRow}>
      <Text color={colors.textMuted}>{label}</Text>
      <Text variant="labelLg" color={highlight ? colors.primary : colors.textPrimary}>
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
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepActive: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  step: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
  },
  progressLine: { height: 2, flex: 1, backgroundColor: colors.border },
  progressLineActive: { backgroundColor: colors.primary },
  intro: { gap: spacing.xs },
  form: { gap: spacing.md },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scopeBox: { gap: 4, paddingVertical: spacing.xs },
  tip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.secondaryContainer,
  },
  tipCopy: { flex: 1, gap: spacing.xs },
});
