import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon, { type IconName } from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import { colors, radius, spacing } from '@/constants/theme';
import type { CustomerStackScreenProps } from '@/navigation/types';
import { useGetCategoriesQuery, useGetClassificationQuery, useGetMatchesQuery, useClarifyRequestMutation, useConfirmClassificationMutation } from '@/services/api/requests';
import { formatCurrencyRange, formatDistance, formatDurationRange, formatResponse } from '@/utils/format';
import { categoryIcon } from '../categoryIcon';
import FlowProgress from '../components/FlowProgress';

function AssessmentRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.assessmentRow}>
      <Icon name={icon} size={18} color={colors.secondary} />
      <View style={styles.assessmentText}>
        <Text variant="labelMd" color={colors.textMuted}>
          {label}
        </Text>
        <Text variant="bodyMd">{value}</Text>
      </View>
    </View>
  );
}

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Card style={styles.stat}>
      <Icon name={icon} size={20} color={colors.primary} />
      <Text variant="labelMd" color={colors.textMuted}>
        {label}
      </Text>
      <Text variant="headlineSm">{value}</Text>
    </Card>
  );
}

export default function AIResultScreen({ navigation, route }: CustomerStackScreenProps<'AIResult'>) {
  const { requestId } = route.params;
  const [answer, setAnswer] = useState('');
  const [clarify, clarificationState] = useClarifyRequestMutation();
  const [confirm, confirmationState] = useConfirmClassificationMutation();
  const insets = useSafeAreaInsets();
  const classification = useGetClassificationQuery(requestId, { refetchOnMountOrArgChange: true });
  const categories = useGetCategoriesQuery();
  // A manually selected exact service is also resolved, even though its
  // classification status is fallback/user rather than AI success.
  const resolved = !!classification.data?.categoryId;
  const matches = useGetMatchesQuery(requestId, { skip: !resolved });

  const header = <ScreenHeader title="Review your service" onBack={() => navigation.goBack()} />;

  if (classification.isLoading) {
    return (
      <View style={styles.root}>
        {header}
        <LoadingState label="Analysing your request…" />
      </View>
    );
  }

  if (classification.isError || !classification.data) {
    const error = classification.error;
    const isNetworkError = error != null && 'status' in error && error.status === 'NETWORK';
    const errorMessage =
      isNetworkError
        ? 'Your request was submitted, but the server could not be reached to load its analysis. Check your connection and try again.'
        : 'Your request was submitted, but its analysis could not be loaded. Try again or choose a category manually.';

    return (
      <View style={styles.root}>
        {header}
        <ErrorState title="Analysis failed" message={errorMessage} onRetry={() => void classification.refetch()} />
        <Button label="Choose a category manually" size="lg" variant="outline" onPress={() => navigation.navigate('CreateRequest', { requestId })} />
      </View>
    );
  }

  const c = classification.data;
  const unavailable = c.details.reason === 'Service not available yet';
  const manualReview = !resolved && c.details.reason?.startsWith('Manual review requested') === true;
  const manual = c.layer === 'user' && resolved;
  const adminReviewed = c.layer === 'admin' && resolved;
  const suggestions = (c.details.categories ?? []).map(name => categories.data?.find(category => category.name === name)).filter(category => category !== undefined).slice(0, 4);
  const providers = matches.data?.providers ?? [];
  const highPriority = c.predictedUrgency === 'high' || c.predictedUrgency === 'emergency';
  const continueLabel = matches.data
    ? `View providers (${providers.length})`
    : 'View matching providers';

  return (
    <View style={styles.root}>
      {header}

      <ScrollView contentContainerStyle={styles.content}>
        <FlowProgress step={2} label="Review category" />

        <Card variant="ai" style={styles.hero}>
          <View style={styles.heroTag}>
            <Icon name="auto-awesome" size={16} color={colors.accentDark} />
            <Text variant="labelSm" color={colors.accentDark}>
              {adminReviewed ? 'REVIEWED BY OUR TEAM' : manual ? 'YOUR SELECTION' : resolved ? 'SMART MATCH' : manualReview ? 'SAVED FOR REVIEW' : 'YOUR INPUT NEEDED'}
            </Text>
          </View>

          <View style={styles.heroMain}>
            <View style={styles.categoryIcon}>
              <Icon name={resolved ? categoryIcon(c.categoryName) : unavailable || manualReview ? 'search-off' : 'help-outline'} size={26} color={colors.accentDark} />
            </View>
            <View style={styles.heroText}>
              <Text variant="headlineMd">{resolved ? c.categoryName : manualReview ? 'Request saved for review' : unavailable ? 'Service not available yet' : 'Let’s choose a category'}</Text>
              {resolved ? <Text variant="labelLg" color={colors.secondary}>
                {adminReviewed ? 'Assigned by our review team' : manual ? 'Selected by you' : 'Suggested from your description'}
              </Text> : null}
            </View>
          </View>

          {highPriority ? (
            <View style={styles.priority}>
              <Icon name="warning" size={18} color={colors.warningText} />
              <View style={styles.priorityText}>
                <Text variant="labelLg" color={colors.warningText}>
                  High Priority Detected
                </Text>
                {c.details.riskHeadline ? (
                  <Text variant="bodyMd" color={colors.textSecondary}>
                    {c.details.riskHeadline}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {!resolved ? (
            <Text variant="bodyMd" color={colors.textSecondary}>
              {manualReview ? 'We could not match your request to a listed service. It has been saved for our team to review; provider matching will start after a category is assigned.' : c.details.reason === 'Service not available yet' ? "We don't have this service yet. You can choose another category or edit your request." : 'We could not confidently identify a service. Choose a category using Not right? Change below.'}
            </Text>
          ) : null}
              {resolved && !manual && !adminReviewed ? <Text variant="bodyMd" color={colors.textSecondary}>We used your description to suggest this. Confirm it before viewing providers.</Text> : null}
        </Card>

        {c.details.subcategory ? <Card><Text variant="labelLg">Suggested specialization: {c.details.subcategory.name}</Text><Text variant="bodySm">You can confirm the category alone if this specialization is uncertain.</Text></Card> : null}
        {resolved && categories.data?.find(category => String(category.id) === String(c.categoryId))?.subcategories?.length ? <Card style={styles.hero}>
          <Text variant="labelLg">Choose or correct specialization</Text>
          {categories.data.find(category => String(category.id) === String(c.categoryId))?.subcategories?.map(child => <Button key={child.id} label={child.name} variant="outline" disabled={confirmationState.isLoading} onPress={() => void confirm({ requestId, categoryId: String(c.categoryId), subcategoryId: String(child.id) })} />)}
        </Card> : null}
        <Card><Text variant="bodyMd">Your urgency: {c.details.customerUrgency ?? 'Not recorded'} · AI suggestion: {c.predictedUrgency}</Text><Text variant="bodySm">{c.details.urgencyReason}</Text><Text variant="bodySm">{c.details.estimateReason}</Text></Card>
        {!resolved && c.details.clarification && !manualReview ? <Card style={styles.hero}>
          <Text variant="headlineSm">{c.details.clarification.question}</Text>
          {c.details.clarification.options.map(option => <Button key={option} label={option} variant="outline" onPress={() => setAnswer(option)} />)}
          <Input label="Additional details" value={answer} onChangeText={setAnswer} maxLength={1000} multiline />
          <Button label="Update analysis" disabled={answer.trim().length < 2 || clarificationState.isLoading} onPress={() => void clarify({ requestId, answer })} />
          {clarificationState.isError ? <Text variant="bodySm">Unable to clarify. Choose a category manually or wait for review.</Text> : null}
        </Card> : null}
        {resolved && !manual && !adminReviewed ? <Card style={styles.hero}>
          <Button label="Confirm category" disabled={confirmationState.isLoading} onPress={() => void confirm({ requestId, categoryId: String(c.categoryId) })} />
          {c.details.subcategory?.id ? <Button label="Confirm category and specialization" variant="outline" disabled={confirmationState.isLoading} onPress={() => void confirm({ requestId, categoryId: String(c.categoryId), subcategoryId: String(c.details.subcategory?.id) })} /> : null}
          {confirmationState.isError ? <Text variant="bodySm">Could not save confirmation. Please try again.</Text> : null}
        </Card> : null}

        {!resolved && !manualReview && suggestions.length > 0 ? <Card style={styles.hero}>
          <Text variant="headlineSm">Suggested categories</Text>
          <Text variant="bodySm" color={colors.textSecondary}>Tap a suggestion to review and save your choice.</Text>
          {suggestions.map(category => <Button key={category.id} label={category.name} size="lg" variant="outline" fullWidth onPress={() => navigation.navigate('CreateRequest', { requestId, categoryId: category.id })} />)}
        </Card> : null}

        {resolved && (c.details.anomaly || c.details.rootCause || c.details.credentials) ? <Card>
          <Text variant="headlineSm" style={styles.cardTitle}>
            Before you book
          </Text>
          <View style={styles.assessment}>
            {c.details.anomaly ? (
              <AssessmentRow icon="info-outline" label="Possible issue" value={c.details.anomaly} />
            ) : null}
            {c.details.rootCause ? (
              <AssessmentRow icon="info-outline" label="Initial guidance" value={c.details.rootCause} />
            ) : null}
            {c.details.credentials ? (
              <AssessmentRow icon="check-circle" label="Credential Requirements" value={c.details.credentials} />
            ) : null}
          </View>
          <Text variant="bodySm" color={colors.textSecondary}>A provider should inspect the issue and confirm the work required.</Text>
        </Card> : null}

        {resolved ? <View style={styles.stats}>
          {c.details.durationHours ? (
            <Stat
              icon="schedule"
              label="Est. Duration"
              value={formatDurationRange(c.details.durationHours.min, c.details.durationHours.max)}
            />
          ) : null}
          {c.details.costRange ? (
            <Stat
              icon="payments"
              label="Indicative cost · not a quote"
              value={formatCurrencyRange(c.details.costRange.min, c.details.costRange.max)}
            />
          ) : null}
        </View> : null}

        {c.details.safetyTips.length > 0 ? (
          <Card style={styles.safety}>
            <View style={styles.safetyHead}>
              <Icon name="warning" size={18} color={colors.warningText} />
              <Text variant="labelLg" color={colors.warningText}>
                Safety Alert
              </Text>
            </View>
            {c.details.safetyTips.map((tip) => (
              <Text key={tip} variant="bodyMd" color={colors.textSecondary}>
                • {tip}
              </Text>
            ))}
          </Card>
        ) : null}

        {providers.length > 0 ? (
          <Card>
            <Text variant="headlineSm" style={styles.cardTitle}>
              Top Matched Specialists
            </Text>
            {providers.slice(0, 2).map((p) => (
              <View key={p.providerId} style={styles.specialist}>
                <Avatar name={p.name} size={40} verified={p.verified} />
                <View style={styles.specialistText}>
                  <Text variant="labelLg">{p.name}</Text>
                  <Text variant="bodySm" color={colors.textMuted}>
                    {formatDistance(p.distanceKm)} · responds {formatResponse(p.responseMinutes)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button
          label={resolved ? continueLabel : manualReview ? 'Edit request' : 'Choose a category'}
          size="lg"
          fullWidth
          trailingIcon="arrow-forward"
          onPress={() => resolved ? navigation.navigate('MatchingProviders', { requestId }) : navigation.navigate('CreateRequest', { requestId })}
        />
        <Button
          label={manualReview ? 'Back' : 'Not right? Change'}
          variant="ghost"
          size="lg"
          icon="tune"
          fullWidth
          onPress={() => manualReview ? navigation.goBack() : navigation.navigate('CreateRequest', { requestId })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.base, paddingBottom: spacing.xl, gap: spacing.base },
  hero: { gap: spacing.md },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  heroMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  categoryIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.infoLight,
  },
  heroText: { flex: 1 },
  priority: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningLight,
  },
  priorityText: { flex: 1 },
  cardTitle: { marginBottom: spacing.md },
  assessment: { gap: spacing.md },
  assessmentRow: { flexDirection: 'row', gap: spacing.sm },
  assessmentText: { flex: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { flex: 1, minWidth: 140, gap: spacing.xs },
  safety: { backgroundColor: colors.warningLight, borderColor: colors.warning, gap: spacing.xs },
  safetyHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  specialist: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  specialistText: { flex: 1 },
  footer: {
    padding: spacing.base,
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
