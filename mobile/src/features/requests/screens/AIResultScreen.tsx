import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon, { type IconName } from '@/components/ui/Icon';
import Input from '@/components/ui/Input';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { CustomerStackScreenProps } from '@/navigation/types';
import {
  useClarifyRequestMutation,
  useConfirmClassificationMutation,
  useGetCategoriesQuery,
  useGetClassificationQuery,
  useGetMatchesQuery,
} from '@/services/api/requests';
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
  const [confirmedSubId, setConfirmedSubId] = useState<string | null>(null);
  const [clarify, clarificationState] = useClarifyRequestMutation();
  const [confirm, confirmationState] = useConfirmClassificationMutation();
  const insets = useSafeAreaInsets();
  const classification = useGetClassificationQuery(requestId, { refetchOnMountOrArgChange: true });
  const categories = useGetCategoriesQuery();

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
    const errorMessage = isNetworkError
      ? 'Your request was submitted, but the server could not be reached to load its analysis. Check your connection and try again.'
      : 'Your request was submitted, but its analysis could not be loaded. Try again or choose a category manually.';

    return (
      <View style={styles.root}>
        {header}
        <ErrorState title="Analysis failed" message={errorMessage} onRetry={() => void classification.refetch()} />
        <View style={styles.footer}>
          <Button
            label="Choose a category manually"
            size="lg"
            variant="outline"
            onPress={() => navigation.navigate('CreateRequest', { requestId })}
          />
        </View>
      </View>
    );
  }

  const c = classification.data;
  const decisionState = c.decisionState ?? c.details.decisionState ?? (resolved ? 'classified' : 'needs_clarification');
  const unsupported =
    decisionState === 'unsupported_service' ||
    c.details.unsupportedService === true ||
    c.details.reason === 'Service not available yet';
  const outOfScope = decisionState === 'out_of_scope';
  const tempUnavailable = decisionState === 'temporarily_unavailable';
  const manualReview =
    !resolved &&
    (c.details.mechanism === 'manual_review_requested' || c.details.reason?.startsWith('Manual review requested') === true);
  const manual = (decisionState === 'manual_selection' || c.layer === 'user') && resolved;
  const adminReviewed = c.layer === 'admin' && resolved;
  const suggestions = (c.details.categories ?? [])
    .map((name) => categories.data?.find((category) => category.name === name))
    .filter((category) => category !== undefined)
    .slice(0, 4);
  const providers = matches.data?.providers ?? [];
  const hasSafetySignals =
    c.predictedUrgency === 'high' ||
    c.predictedUrgency === 'emergency' ||
    (c.details.riskIndicators?.length ?? 0) > 0 ||
    c.details.safetyTips.length > 0;
  const selectedSubcategoryId = confirmedSubId ?? (c.details.subcategory?.id != null ? String(c.details.subcategory.id) : null);
  const activeCategoryObj = categories.data?.find((category) => String(category.id) === String(c.categoryId));
  const continueLabel = matches.data ? `View providers (${providers.length})` : 'View matching providers';

  const heroEyebrow = adminReviewed
    ? 'REVIEWED BY OUR TEAM'
    : manual
      ? 'YOUR SELECTION'
      : resolved
        ? 'SMART MATCH'
        : unsupported
          ? 'UNSUPPORTED SERVICE'
          : outOfScope
            ? 'OUT OF SCOPE'
            : tempUnavailable
              ? 'AI TEMPORARILY UNAVAILABLE'
              : manualReview
                ? 'SAVED FOR REVIEW'
                : 'MORE INFORMATION NEEDED';

  const heroTitle = resolved
    ? c.categoryName
    : manualReview
      ? 'Request saved for review'
      : unsupported
        ? 'Service not yet supported'
        : outOfScope
          ? 'Not a service booking'
          : tempUnavailable
            ? 'Automatic analysis unavailable'
            : 'Let’s clarify your request';

  const heroDescription = manualReview
    ? 'Your request was saved for our team to review. Provider matching starts once a category is assigned.'
    : unsupported
      ? "WadaLink doesn't have an active category for this service yet. Your request has been logged for review, or you can pick the closest category below."
      : outOfScope
        ? c.details.reason ?? 'This description does not look like a service request. Choose a category manually if you still need a professional.'
        : tempUnavailable
          ? 'Automatic classification is temporarily unavailable. You can retry or select a category manually right away.'
          : c.details.reason ?? 'We need a bit more information before recommending providers.';

  const submitClarification = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (trimmed.length < 2 || clarificationState.isLoading) return;
    try {
      await clarify({ requestId, answer: trimmed }).unwrap();
      setAnswer('');
    } catch {
      // Error surfaced via clarificationState.isError
    }
  };

  return (
    <View style={styles.root}>
      {header}

      <ScrollView contentContainerStyle={styles.content}>
        <FlowProgress step={2} label="Review category" />

        <Card variant="ai" style={styles.hero}>
          <View style={styles.heroTag}>
            <Icon name="auto-awesome" size={16} color={colors.accentDark} />
            <Text variant="labelSm" color={colors.accentDark}>
              {heroEyebrow}
            </Text>
          </View>

          <View style={styles.heroMain}>
            <View style={styles.categoryIcon}>
              <Icon
                name={resolved ? categoryIcon(c.categoryName) : unsupported || outOfScope || manualReview ? 'search-off' : 'help-outline'}
                size={26}
                color={colors.accentDark}
              />
            </View>
            <View style={styles.heroText}>
              <Text variant="headlineMd">{heroTitle}</Text>
              {resolved ? (
                <Text variant="labelLg" color={colors.secondary}>
                  {adminReviewed
                    ? 'Assigned by our review team'
                    : manual
                      ? 'Selected by you (manual)'
                      : c.details.confidenceLabel ?? 'Suggested from your description'}
                </Text>
              ) : null}
            </View>
          </View>

          {hasSafetySignals ? (
            <View style={styles.priority}>
              <Icon name="warning" size={18} color={colors.warningText} />
              <View style={styles.priorityText}>
                <Text variant="labelLg" color={colors.warningText}>
                  {c.predictedUrgency === 'emergency' ? 'Emergency / Hazard Warning' : 'Safety & Priority Notice'}
                </Text>
                {c.details.riskHeadline ? (
                  <Text variant="bodyMd" color={colors.textSecondary}>
                    {c.details.riskHeadline}
                  </Text>
                ) : null}
                {c.details.riskIndicators?.length ? (
                  <Text variant="bodySm" color={colors.textSecondary}>
                    Detected risks: {c.details.riskIndicators.join(', ')}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {!resolved ? (
            <Text variant="bodyMd" color={colors.textSecondary}>
              {heroDescription}
            </Text>
          ) : null}
          {resolved && !manual && !adminReviewed ? (
            <Text variant="bodyMd" color={colors.textSecondary}>
              Suggested using your description. Confirm it or pick another category before viewing providers.
            </Text>
          ) : null}
        </Card>

        {tempUnavailable ? (
          <Button label="Retry automatic classification" variant="outline" onPress={() => void classification.refetch()} />
        ) : null}

        {c.details.multipleServices?.length ? (
          <Card style={styles.hero}>
            <Text variant="labelLg">Multiple services detected</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Your description mentions {c.details.multipleServices.join(' and ')}. Choose your primary service below, and post a separate request for additional work if needed.
            </Text>
          </Card>
        ) : null}

        {c.details.subcategory ? (
          <Card>
            <Text variant="labelLg">Suggested specialization: {c.details.subcategory.name}</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              You can confirm the main category alone or choose a specific specialization.
            </Text>
          </Card>
        ) : null}

        {resolved && !manual && activeCategoryObj?.subcategories?.length ? (
          <Card style={styles.hero}>
            <Text variant="labelLg">Choose or refine specialization</Text>
            {activeCategoryObj.subcategories.map((child) => {
              const isSelected = selectedSubcategoryId === String(child.id);
              return (
                <Button
                  key={child.id}
                  label={isSelected ? `${child.name} (Selected)` : child.name}
                  variant={isSelected ? 'primary' : 'outline'}
                  disabled={confirmationState.isLoading}
                  onPress={async () => {
                    try {
                      await confirm({ requestId, categoryId: String(c.categoryId), subcategoryId: String(child.id) }).unwrap();
                      setConfirmedSubId(String(child.id));
                    } catch {
                      // Surfaced via confirmationState.isError
                    }
                  }}
                />
              );
            })}
          </Card>
        ) : null}

        {c.details.customerUrgency || c.details.urgencyReason || c.details.estimateReason ? (
          <Card>
            <Text variant="bodyMd">
              Your urgency: {c.details.customerUrgency ?? 'Not recorded'} · System assessment: {c.predictedUrgency}
            </Text>
            {c.details.urgencyReason ? <Text variant="bodySm" color={colors.textSecondary}>{c.details.urgencyReason}</Text> : null}
            {c.details.estimateReason ? <Text variant="bodySm" color={colors.textSecondary}>{c.details.estimateReason}</Text> : null}
          </Card>
        ) : null}

        {!resolved && c.details.clarification && !manualReview && !unsupported && !outOfScope ? (
          <Card style={styles.hero}>
            <Text variant="headlineSm">{c.details.clarification.question}</Text>
            {c.details.clarification.options.map((option) => (
              <Button key={option} label={option} variant="outline" onPress={() => setAnswer(option)} />
            ))}
            <Input label="Additional details" value={answer} onChangeText={setAnswer} maxLength={1000} multiline />
            <Button
              label={clarificationState.isLoading ? 'Updating analysis…' : 'Update analysis'}
              disabled={answer.trim().length < 2 || clarificationState.isLoading}
              onPress={() => void submitClarification(answer)}
            />
            {clarificationState.isError ? (
              <Text variant="bodySm" color={colors.danger}>
                Unable to clarify right now. Choose a category manually or try again.
              </Text>
            ) : null}
          </Card>
        ) : null}

        {c.details.clarificationExhausted && !resolved ? (
          <Card style={styles.hero}>
            <Text variant="labelLg">Clarification attempts reached</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Pick a service category manually below, or keep your request in the review queue.
            </Text>
          </Card>
        ) : null}

        {resolved && !manual && !adminReviewed ? (
          <Card style={styles.hero}>
            <Button
              label="Confirm category"
              disabled={confirmationState.isLoading}
              onPress={() => void confirm({ requestId, categoryId: String(c.categoryId) })}
            />
            {c.details.subcategory?.id ? (
              <Button
                label="Confirm category and specialization"
                variant="outline"
                disabled={confirmationState.isLoading}
                onPress={() => void confirm({ requestId, categoryId: String(c.categoryId), subcategoryId: String(c.details.subcategory?.id) })}
              />
            ) : null}
            {confirmationState.isError ? (
              <Text variant="bodySm" color={colors.danger}>
                Could not save confirmation. Please try again.
              </Text>
            ) : null}
          </Card>
        ) : null}

        {!resolved && !manualReview && suggestions.length > 0 ? (
          <Card style={styles.hero}>
            <Text variant="headlineSm">Suggested categories</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Tap a category to review and save your selection.
            </Text>
            {suggestions.map((category) => (
              <Button
                key={category.id}
                label={category.name}
                size="lg"
                variant="outline"
                fullWidth
                onPress={() => navigation.navigate('CreateRequest', { requestId, categoryId: category.id })}
              />
            ))}
          </Card>
        ) : null}

        {categories.isError && !resolved ? (
          <ErrorState title="Categories unavailable" message="Could not load category list." onRetry={() => void categories.refetch()} />
        ) : null}

        {resolved && (c.details.serviceSummary || c.details.anomaly || c.details.rootCause || c.details.credentials) ? (
          <Card>
            <Text variant="headlineSm" style={styles.cardTitle}>
              Before you book
            </Text>
            <View style={styles.assessment}>
              {c.details.serviceSummary ? <AssessmentRow icon="info-outline" label="Service scope" value={c.details.serviceSummary} /> : null}
              {c.details.anomaly ? <AssessmentRow icon="info-outline" label="Possible issue" value={c.details.anomaly} /> : null}
              {c.details.rootCause ? <AssessmentRow icon="info-outline" label="Initial guidance" value={c.details.rootCause} /> : null}
              {c.details.credentials ? <AssessmentRow icon="check-circle" label="Qualification guidance" value={c.details.credentials} /> : null}
            </View>
            <Text variant="bodySm" color={colors.textSecondary}>
              A provider should inspect the issue on site and confirm the scope and quotation.
            </Text>
          </Card>
        ) : null}

        {resolved && (c.details.durationHours || c.details.costRange) ? (
          <View style={styles.stats}>
            {c.details.durationHours ? (
              <Stat icon="schedule" label="Est. Duration" value={formatDurationRange(c.details.durationHours.min, c.details.durationHours.max)} />
            ) : null}
            {c.details.costRange ? (
              <Stat
                icon="payments"
                label="Historical range · not a quote"
                value={formatCurrencyRange(c.details.costRange.min, c.details.costRange.max)}
              />
            ) : null}
          </View>
        ) : null}

        {c.details.safetyTips.length > 0 ? (
          <Card style={styles.safety}>
            <View style={styles.safetyHead}>
              <Icon name="warning" size={18} color={colors.warningText} />
              <Text variant="labelLg" color={colors.warningText}>
                Safety Guidance
              </Text>
            </View>
            {c.details.safetyTips.map((tip) => (
              <Text key={tip} variant="bodyMd" color={colors.textSecondary}>
                • {tip}
              </Text>
            ))}
          </Card>
        ) : null}

        {matches.isError && resolved ? (
          <ErrorState title="Could not preview providers" message="Tap below to try matching providers again." onRetry={() => void matches.refetch()} />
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
          label={resolved ? continueLabel : manualReview || unsupported ? 'Edit or pick category' : 'Choose a category'}
          size="lg"
          fullWidth
          trailingIcon="arrow-forward"
          onPress={() => (resolved ? navigation.navigate('MatchingProviders', { requestId }) : navigation.navigate('CreateRequest', { requestId }))}
        />
        <Button
          label={manualReview ? 'Back' : 'Not right? Change'}
          variant="ghost"
          size="lg"
          icon="tune"
          fullWidth
          onPress={() => (manualReview ? navigation.goBack() : navigation.navigate('CreateRequest', { requestId }))}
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
  assessment: { gap: spacing.md, marginBottom: spacing.md },
  assessmentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  assessmentText: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: spacing.xs },
  safety: { gap: spacing.sm, backgroundColor: colors.warningLight, borderColor: 'transparent' },
  safetyHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  specialist: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  specialistText: { flex: 1 },
  footer: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
});
