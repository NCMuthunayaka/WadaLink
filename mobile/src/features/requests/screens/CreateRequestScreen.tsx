import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { skipToken } from '@reduxjs/toolkit/query';
import { Controller, useForm } from 'react-hook-form';
import type { ImagePickerAsset } from 'expo-image-picker';
import ErrorState from '@/components/common/ErrorState';
import { Notice } from '@/components/common/FeaturePage';
import FormError from '@/components/common/FormError';
import ImageAttachmentsPicker from '@/components/common/ImageAttachmentsPicker';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import FormInput from '@/components/ui/FormInput';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { authErrorMessage } from '@/features/auth/authErrors';
import type { CustomerStackScreenProps } from '@/navigation/types';
import { uploadImage } from '@/services/api/media';
import {
  useCreateRequestMutation,
  useGetCategoriesQuery,
  useGetRequestQuery,
  useUpdateRequestMutation,
} from '@/services/api/requests';
import type { NewRequestInput } from '@/types/request';
import { categoryIcon } from '../categoryIcon';
import AllServicesModal from '../components/AllServicesModal';
import ServiceLocationPicker, { type ServiceCoordinates } from '../components/ServiceLocationPicker';
import UrgencySelector from '../components/UrgencySelector';
import { createRequestSchema, type CreateRequestForm } from '../schemas';
import { deriveTitle } from '../utils';

const STEPS = ['Task details', 'Location & time', 'Review'] as const;

export default function CreateRequestScreen({
  navigation,
  route,
}: CustomerStackScreenProps<'CreateRequest'>) {
  const requestId = route.params?.requestId;
  const presetCategoryId = route.params?.categoryId;
  const isEditing = requestId !== undefined;

  const categories = useGetCategoriesQuery();
  const existing = useGetRequestQuery(requestId ?? skipToken);
  const [createRequest] = useCreateRequestMutation();
  const [updateRequest] = useUpdateRequestMutation();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [images, setImages] = useState<ImagePickerAsset[]>([]);
  const [createdRequestId, setCreatedRequestId] = useState<string>();
  const [manualReview, setManualReview] = useState(false);
  const [searchMode, setSearchMode] = useState<'exact' | 'ai'>(route.params?.mode ?? 'exact');
  const [allServicesOpen, setAllServicesOpen] = useState(false);
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('Morning');
  const [coordinates, setCoordinates] = useState<ServiceCoordinates | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    trigger,
    watch,
    formState: { isSubmitting },
  } = useForm<CreateRequestForm>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: {
      categoryId: presetCategoryId ?? '',
      description: '',
      address: '',
      urgency: 'medium',
    },
  });

  const filled = useRef(false);
  useEffect(() => {
    if (existing.data && !filled.current) {
      filled.current = true;
      reset({
        categoryId: presetCategoryId ?? existing.data.categoryId ?? '',
        description: existing.data.description,
        address: existing.data.address,
        urgency: existing.data.urgency,
        preferredDate: existing.data.preferredDate,
        preferredTimeSlot: existing.data.preferredTimeSlot ?? 'Morning',
      });
      setPreferredDate(existing.data.preferredDate ?? '');
      setPreferredTimeSlot(existing.data.preferredTimeSlot ?? 'Morning');
      if (existing.data.latitude != null && existing.data.longitude != null) {
        setCoordinates({
          latitude: existing.data.latitude,
          longitude: existing.data.longitude,
        });
      }
    }
  }, [existing.data, presetCategoryId, reset]);

  const descriptionValue = watch('description');
  const categoryIdValue = watch('categoryId');
  const addressValue = watch('address');
  const urgencyValue = watch('urgency');
  const selectedCategory = categories.data?.find((c) => c.id === categoryIdValue);

  const continueStep0 = async () => {
    setStepError(null);
    const descOk = await trigger('description');
    if (!descOk) return;
    if (searchMode === 'exact' && !categoryIdValue && !manualReview) {
      setStepError('Choose the service you need, or switch to Describe with AI.');
      setAllServicesOpen(true);
      return;
    }
    setStep(1);
  };

  const continueStep1 = async () => {
    setStepError(null);
    const addrOk = await trigger('address');
    if (!addrOk) return;
    setStep(2);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    if (searchMode === 'exact' && !values.categoryId && !manualReview) {
      setStep(0);
      setStepError('Choose the service you need, or switch to Describe with AI.');
      return;
    }
    const categoryName = categories.data?.find((c) => c.id === values.categoryId)?.name ?? 'Service';
    const input: NewRequestInput = {
      categoryId: values.categoryId || undefined,
      manualReview: requestId ? undefined : manualReview && !values.categoryId,
      title: deriveTitle(categoryName, values.description),
      description: values.description,
      urgency: values.urgency,
      address: values.address,
      latitude: coordinates?.latitude,
      longitude: coordinates?.longitude,
      preferredDate: preferredDate || undefined,
      preferredTimeSlot,
    };

    try {
      let targetRequestId = requestId ?? createdRequestId;
      if (targetRequestId) {
        await updateRequest({ id: targetRequestId, input }).unwrap();
      } else {
        const created = await createRequest(input).unwrap();
        targetRequestId = String(created.id);
        setCreatedRequestId(targetRequestId);
      }

      for (const asset of images) {
        await uploadImage('service_request', targetRequestId, asset);
        setImages((current) => current.filter((item) => item.uri !== asset.uri));
      }

      if (requestId) {
        navigation.goBack();
      } else {
        navigation.replace('AIResult', { requestId: targetRequestId });
      }
    } catch (e) {
      setSubmitError(authErrorMessage(e));
    }
  });

  const screenTitle = isEditing
    ? 'Edit service request'
    : searchMode === 'ai'
      ? 'Describe your task'
      : 'New service request';

  const header = (
    <ScreenHeader
      title={screenTitle}
      onBack={() => (step > 0 ? setStep((s) => (s - 1) as 0 | 1 | 2) : navigation.goBack())}
    />
  );

  if (isEditing && existing.isError) {
    return (
      <View style={styles.root}>
        {header}
        <ErrorState onRetry={() => void existing.refetch()} />
      </View>
    );
  }

  const serviceSummary = manualReview
    ? 'Our team will review this service'
    : searchMode === 'ai'
      ? 'AI-assisted request'
      : selectedCategory?.name ?? 'Select a service';

  return (
    <View style={styles.root}>
      {header}
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text variant="bodyMd" color={colors.textSecondary}>
            Tell us what you need, where, and when.
          </Text>

          <View style={styles.stepperBar}>
            {STEPS.map((label, index) => (
              <Pressable
                key={label}
                disabled={index > step}
                onPress={() => index < step && setStep(index as 0 | 1 | 2)}
                style={[styles.stepperCol, index <= step && styles.stepperColActive]}
              >
                <Text
                  variant="labelMd"
                  color={index === step ? colors.primary : index < step ? colors.textPrimary : colors.textMuted}
                >
                  {index + 1}. {label}
                </Text>
              </Pressable>
            ))}
          </View>

          {step === 0 && (
            <Card style={styles.panel}>
              {!isEditing ? (
                <View style={styles.chips}>
                  <Chip
                    label="Choose a service"
                    selected={searchMode === 'exact'}
                    onPress={() => {
                      setSearchMode('exact');
                      setManualReview(false);
                      setStepError(null);
                    }}
                  />
                  <Chip
                    label="Describe with AI"
                    icon="auto-awesome"
                    selected={searchMode === 'ai'}
                    onPress={() => {
                      setSearchMode('ai');
                      setManualReview(false);
                      setStepError(null);
                    }}
                  />
                </View>
              ) : null}

              {searchMode === 'exact' ? (
                <Controller
                  control={control}
                  name="categoryId"
                  render={({ field, fieldState }) => {
                    const activeCategory = categories.data?.find((c) => c.id === field.value);
                    return (
                      <View style={styles.fieldGroup}>
                        <View style={styles.categoryHeaderRow}>
                          <Text variant="labelLg">Service category</Text>
                          <Button
                            label="Search all services"
                            variant="ghost"
                            size="sm"
                            onPress={() => setAllServicesOpen(true)}
                          />
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setAllServicesOpen(true)}
                          style={styles.selectorBox}
                        >
                          <View style={styles.selectorIcon}>
                            <Icon
                              name={activeCategory ? categoryIcon(activeCategory.name) : 'build'}
                              size={20}
                              color={colors.primary}
                            />
                          </View>
                          <View style={styles.selectorCopy}>
                            <Text variant="labelLg">
                              {manualReview
                                ? 'Service not listed (manual review)'
                                : activeCategory?.name ?? 'Select a service category'}
                            </Text>
                            <Text variant="bodySm" color={colors.textMuted}>
                              Tap to choose from {categories.data?.length ?? 23} services
                            </Text>
                          </View>
                          <Icon name="chevron-right" size={18} color={colors.textMuted} />
                        </Pressable>
                        {categories.isError ? (
                          <ErrorState
                            title="Couldn't load categories"
                            message="Check your connection and retry to choose a category."
                            onRetry={() => void categories.refetch()}
                          />
                        ) : null}
                        {fieldState.error ? (
                          <Text variant="labelMd" color={colors.danger}>{fieldState.error.message}</Text>
                        ) : null}
                      </View>
                    );
                  }}
                />
              ) : (
                <Notice text="AI analyzes your description to suggest the right service category. You can review or change it on the next screen." />
              )}

              <FormInput
                control={control}
                name="description"
                label={searchMode === 'ai' ? 'What do you need help with?' : 'Describe the issue'}
                placeholder="For example: my kitchen tap is leaking…"
                helper={`${descriptionValue.length}/2000`}
                multiline
                maxLength={2000}
              />

              <ImageAttachmentsPicker assets={images} onChange={setImages} disabled={isSubmitting} />
              <FormError message={stepError} />
              <Button label="Continue" size="lg" fullWidth trailingIcon="arrow-forward" onPress={() => void continueStep0()} />
            </Card>
          )}

          {step === 1 && (
            <Card style={styles.panel}>
              <FormInput
                control={control}
                name="address"
                label="Service address"
                placeholder="Street address and suburb"
                leftIcon="location-on"
                autoComplete="street-address"
                maxLength={255}
              />

              <ServiceLocationPicker value={coordinates} onChange={setCoordinates} disabled={isSubmitting} />

              <View style={styles.fieldGroup}>
                <Text variant="labelLg">Urgency</Text>
                <Controller
                  control={control}
                  name="urgency"
                  render={({ field }) => <UrgencySelector value={field.value} onChange={field.onChange} />}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text variant="labelLg">Preferred date</Text>
                <View style={styles.chips}>
                  {[0, 1, 2].map((offset) => {
                    const date = new Date();
                    date.setDate(date.getDate() + offset);
                    const value = date.toISOString().slice(0, 10);
                    const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : 'In 2 days';
                    return (
                      <Chip
                        key={value}
                        label={label}
                        selected={preferredDate === value}
                        onPress={() => setPreferredDate(value)}
                      />
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text variant="labelLg">Preferred time</Text>
                <View style={styles.chips}>
                  {['Morning', 'Afternoon', 'Evening', 'ASAP'].map((slot) => (
                    <Chip
                      key={slot}
                      label={slot}
                      selected={preferredTimeSlot === slot}
                      onPress={() => setPreferredTimeSlot(slot)}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.navActions}>
                <Button label="Back" variant="outline" style={styles.navBtn} onPress={() => setStep(0)} />
                <Button label="Continue" style={styles.navBtn} onPress={() => void continueStep1()} />
              </View>
            </Card>
          )}

          {step === 2 && (
            <Card style={styles.panel}>
              <Text variant="headlineSm">Review your request</Text>
              <View>
                <SummaryRow label="Service" value={serviceSummary} />
                <SummaryRow label="Description" value={descriptionValue.trim()} />
                <SummaryRow label="Address" value={addressValue.trim()} />
                <SummaryRow label="Urgency" value={urgencyValue} />
                <SummaryRow label="Schedule" value={`${preferredDate || 'Flexible'} · ${preferredTimeSlot}`} />
                <SummaryRow label="Attachments" value={String(images.length)} last />
              </View>

              <FormError message={submitError} />

              <View style={styles.navActions}>
                <Button
                  label="Back"
                  variant="outline"
                  disabled={isSubmitting}
                  style={styles.navBtn}
                  onPress={() => setStep(1)}
                />
                <Button
                  label={isEditing ? 'Save request' : 'Submit request'}
                  variant={searchMode === 'ai' ? 'ai' : 'primary'}
                  loading={isSubmitting}
                  style={styles.navBtn}
                  onPress={onSubmit}
                />
              </View>
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <AllServicesModal
        visible={allServicesOpen}
        categories={categories.data ?? []}
        onClose={() => setAllServicesOpen(false)}
        onSelectCategory={(id) => {
          setValue('categoryId', id, { shouldValidate: true });
          setManualReview(false);
          setStepError(null);
          setAllServicesOpen(false);
        }}
        onUnlisted={() => {
          setValue('categoryId', '', { shouldValidate: true });
          setManualReview(true);
          setStepError(null);
          setAllServicesOpen(false);
        }}
      />
    </View>
  );
}

function SummaryRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.summaryRow, !last && styles.summaryDivider]}>
      <Text variant="bodySm" color={colors.textMuted}>{label}</Text>
      <Text variant="labelMd" style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.base,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  stepperBar: { flexDirection: 'row', gap: spacing.sm },
  stepperCol: { flex: 1, borderTopWidth: 3, borderTopColor: '#D6E1EF', paddingTop: 7 },
  stepperColActive: { borderTopColor: colors.primary },
  panel: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fieldGroup: { gap: spacing.xs },
  categoryHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: '#AEBCD0',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    minHeight: 54,
  },
  selectorIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  selectorCopy: { flex: 1, gap: 2 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  summaryDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  summaryValue: { textAlign: 'right', flex: 1 },
  navActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  navBtn: { flex: 1 },
});
