import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { skipToken } from '@reduxjs/toolkit/query';
import { Controller, useForm } from 'react-hook-form';
import ErrorState from '@/components/common/ErrorState';
import FormError from '@/components/common/FormError';
import ImageAttachmentsPicker from '@/components/common/ImageAttachmentsPicker';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import FormInput from '@/components/ui/FormInput';
import Icon from '@/components/ui/Icon';
<<<<<<< HEAD
=======
import Input from '@/components/ui/Input';
>>>>>>> origin/develop
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, spacing } from '@/constants/theme';
import { authErrorMessage } from '@/features/auth/authErrors';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { CustomerStackScreenProps } from '@/navigation/types';
import {
  useCreateRequestMutation,
  useGetCategoriesQuery,
  useGetRequestQuery,
  useUpdateRequestMutation,
} from '@/services/api/requests';
import type { NewRequestInput } from '@/types/request';
import { uploadImage } from '@/services/api/media';
import { categoryIcon } from '../categoryIcon';
import FlowProgress from '../components/FlowProgress';
import ServiceLocationPicker, { type ServiceCoordinates } from '../components/ServiceLocationPicker';
import UrgencySelector from '../components/UrgencySelector';
import { createRequestSchema, type CreateRequestForm } from '../schemas';
import { deriveTitle } from '../utils';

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
  const [submitError, setSubmitError] = useState<string | null>(null);
<<<<<<< HEAD
<<<<<<< HEAD
=======
=======
  const [images, setImages] = useState<ImagePickerAsset[]>([]);
  const [createdRequestId, setCreatedRequestId] = useState<string>();
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
  const [manualReview, setManualReview] = useState(false);
  const [searchMode, setSearchMode] = useState<'exact' | 'ai'>(route.params?.mode ?? 'exact');
  const [categoryPickerVisible, setCategoryPickerVisible] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
<<<<<<< HEAD
>>>>>>> origin/develop
=======
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('ASAP');
  const [coordinates, setCoordinates] = useState<ServiceCoordinates | null>(null);
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1

  const {
    control,
    handleSubmit,
    reset,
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

  // Editing: fill the form once, when the request first loads.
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
        preferredTimeSlot: existing.data.preferredTimeSlot ?? 'ASAP',
      });
      setPreferredDate(existing.data.preferredDate ?? '');
      setPreferredTimeSlot(existing.data.preferredTimeSlot ?? 'ASAP');
      if (existing.data.latitude != null && existing.data.longitude != null) {
        setCoordinates({
          latitude: existing.data.latitude,
          longitude: existing.data.longitude,
        });
      }
    }
  }, [existing.data, presetCategoryId, reset]);

  const descriptionLength = watch('description').length;
<<<<<<< HEAD
=======
  const filteredCategories = (categories.data ?? []).filter((category) =>
    category.name.toLowerCase().includes(categorySearch.trim().toLowerCase()),
  );
>>>>>>> origin/develop

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    if (!isEditing && searchMode === 'exact' && !values.categoryId) {
      setSubmitError('Choose the service you need, or switch to Search with AI.');
      setCategoryPickerVisible(true);
      return;
    }
    const categoryName = categories.data?.find((c) => c.id === values.categoryId)?.name ?? 'Service';
    const input: NewRequestInput = {
<<<<<<< HEAD
      categoryId: values.categoryId,
=======
      categoryId: values.categoryId || undefined,
<<<<<<< HEAD
      manualReview: requestId ? undefined : manualReview,
>>>>>>> origin/develop
=======
      // Exact mode keeps the user's category. AI mode classifies from the description.
      manualReview: requestId ? undefined : searchMode === 'exact' ? true : manualReview,
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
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
        navigation.goBack(); // back to the AI result, which refreshes itself
      } else {
        navigation.replace('AIResult', { requestId: targetRequestId });
      }
    } catch (e) {
      setSubmitError(authErrorMessage(e));
    }
  });

  const header = (
    <ScreenHeader
<<<<<<< HEAD
      title={isEditing ? 'Edit Request' : 'Create Service Request'}
=======
      title={isEditing ? 'Edit request' : 'New service request'}
>>>>>>> origin/develop
      onBack={() => navigation.goBack()}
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

  return (
    <View style={styles.root}>
      {header}
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
<<<<<<< HEAD
          <FlowProgress step={1} label="Details & Diagnostics" />

          <View style={styles.field}>
            <Text variant="labelLg">Service Category</Text>
            <Controller
              control={control}
              name="categoryId"
              render={({ field, fieldState }) => (
                <View style={styles.field}>
                  <View style={styles.chips}>
                    {(categories.data ?? []).map((category) => (
                      <Chip
                        key={category.id}
                        label={category.name}
                        icon={categoryIcon(category.name)}
                        selected={field.value === category.id}
                        onPress={() => field.onChange(category.id)}
                      />
                    ))}
                  </View>
                  {fieldState.error ? (
                    <Text variant="labelMd" color={colors.danger}>
                      {fieldState.error.message}
                    </Text>
                  ) : null}
                </View>
              )}
            />
=======
          <FlowProgress step={1} label="Request details" />

          <View style={styles.intro}>
            <Text variant="headlineMd">What service do you need?</Text>
            <Text variant="bodyMd" color={colors.textSecondary}>
              Choose a service, or describe your task for an AI suggestion.
            </Text>
>>>>>>> origin/develop
          </View>

          {!isEditing ? (
            <Card variant={searchMode === 'ai' ? 'ai' : undefined} style={styles.modeCard}>
              <View style={styles.modeHeader}>
                <View style={styles.modeIcon}>
                  <Icon name={searchMode === 'ai' ? 'auto-awesome' : 'build'} size={20} color={colors.primary} />
                </View>
                <View style={styles.categoryHeadingText}>
                  <Text variant="labelLg">Find the right provider</Text>
                  <Text variant="bodySm" color={colors.textMuted}>
                    {searchMode === 'exact' ? 'Select the service you already know you need.' : 'Describe the problem and AI will suggest a service.'}
                  </Text>
                </View>
              </View>
              <View style={styles.modeButtons}>
                <Button
                  label="Choose service"
                  size="sm"
                  variant={searchMode === 'exact' ? 'primary' : 'outline'}
                  onPress={() => { setSearchMode('exact'); setManualReview(false); }}
                />
                <Button
                  label="Search with AI"
                  size="sm"
                  icon="auto-awesome"
                  variant={searchMode === 'ai' ? 'ai' : 'outline'}
                  onPress={() => { setSearchMode('ai'); setManualReview(false); }}
                />
              </View>
            </Card>
          ) : null}

          <FormInput
            control={control}
            name="description"
<<<<<<< HEAD
<<<<<<< HEAD
            label="Issue Description"
            placeholder="Describe symptoms, strange noises, when it happens..."
            helper={`${descriptionLength}/2000 · Be specific so our AI can match the right specialist.`}
=======
            label="Describe the problem"
            placeholder="Describe symptoms, strange noises, when it happens..."
=======
            label={searchMode === 'exact' ? 'Tell the provider what you need' : 'Describe the problem for AI'}
            placeholder={searchMode === 'exact' ? 'e.g. I need a plumber to repair a leaking kitchen tap' : 'Describe symptoms, strange noises, when it happens...'}
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
            helper={`${descriptionLength}/2000`}
>>>>>>> origin/develop
            multiline
            maxLength={2000}
          />

<<<<<<< HEAD
          <FormInput
            control={control}
            name="address"
            label="Service Location"
=======
          <Controller
            control={control}
            name="categoryId"
            render={({ field, fieldState }) => {
              const selectedCategory = categories.data?.find((category) => category.id === field.value);
              const categorySummary = manualReview
                ? 'Our team will review this service'
                : selectedCategory?.name ?? 'AI will choose from your description';

              return (
                <Card style={styles.categoryCard}>
                  <View style={styles.categoryHeading}>
                    <View style={styles.categoryIcon}>
                      <Icon name={selectedCategory ? categoryIcon(selectedCategory.name) : 'auto-awesome'} size={20} color={colors.primary} />
                    </View>
                    <View style={styles.categoryHeadingText}>
                      <Text variant="labelLg">Service category</Text>
                      <Text variant="bodySm" color={colors.textMuted}>{searchMode === 'exact' ? 'Required' : 'Optional'}</Text>
                    </View>
                    <Button
                      label={categoryPickerVisible ? 'Close' : 'Change'}
                      variant="ghost"
                      size="sm"
                      onPress={() => setCategoryPickerVisible(!categoryPickerVisible)}
                    />
                  </View>
                  <Text variant="bodyMd" color={colors.textSecondary}>{categorySummary}</Text>

                  {categoryPickerVisible ? (
                    <View style={styles.categoryPicker}>
                      <Input
                        label="Find a category"
                        placeholder="Search services"
                        leftIcon="search"
                        value={categorySearch}
                        onChangeText={setCategorySearch}
                      />
                      {categories.isLoading ? (
                        <Text variant="bodySm" color={colors.textMuted}>Loading categories…</Text>
                      ) : categories.isError ? (
                        <FormError message="Could not load categories. You can continue and let AI choose." />
                      ) : (
                        <View style={styles.chips}>
                          <Button
                            label="Let AI choose"
                            variant={!field.value && !manualReview ? 'secondary' : 'outline'}
                            size="sm"
                            onPress={() => {
                              field.onChange('');
                              setManualReview(false);
                              setCategoryPickerVisible(false);
                              setCategorySearch('');
                            }}
                          />
                          {filteredCategories.map((category) => (
                            <Chip
                              key={category.id}
                              label={category.name}
                              icon={categoryIcon(category.name)}
                              selected={field.value === category.id}
                              onPress={() => {
                                field.onChange(category.id);
                                setManualReview(false);
                                setCategoryPickerVisible(false);
                                setCategorySearch('');
                              }}
                            />
                          ))}
                          {!isEditing ? (
                            <Button
                              label="Service not listed"
                              variant={manualReview ? 'secondary' : 'outline'}
                              size="sm"
                              onPress={() => {
                                field.onChange('');
                                setManualReview(true);
                                setCategoryPickerVisible(false);
                                setCategorySearch('');
                              }}
                            />
                          ) : null}
                        </View>
                      )}
                      {!categories.isLoading && !categories.isError && filteredCategories.length === 0 ? (
                        <Text variant="bodySm" color={colors.textMuted}>
                          No matching categories. Try another search or let AI choose.
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {fieldState.error ? (
                    <Text variant="labelMd" color={colors.danger}>{fieldState.error.message}</Text>
                  ) : null}
                </Card>
              );
            }}
          />

          <FormInput
            control={control}
            name="address"
            label="Where should the professional go?"
>>>>>>> origin/develop
            placeholder="742 Evergreen Terrace, Austin, TX 78704"
            leftIcon="location-on"
            autoComplete="street-address"
            maxLength={255}
          />

          <ServiceLocationPicker value={coordinates} onChange={setCoordinates} disabled={isSubmitting} />

          <ImageAttachmentsPicker assets={images} onChange={setImages} disabled={isSubmitting} />

          <View style={styles.field}>
            <Text variant="labelLg">Urgency Level</Text>
            <Controller
              control={control}
              name="urgency"
              render={({ field }) => <UrgencySelector value={field.value} onChange={field.onChange} />}
            />
          </View>

<<<<<<< HEAD
<<<<<<< HEAD
          <Card variant="ai">
            <View style={styles.aiNote}>
              <Icon name="auto-awesome" size={18} color={colors.accentDark} />
              <View style={styles.aiNoteText}>
                <Text variant="labelLg">Automated Diagnostic Ready</Text>
                <Text variant="bodySm" color={colors.textSecondary}>
                  Our engine will analyse your description and pre-check qualified providers nearby.
                </Text>
              </View>
            </View>
          </Card>

          <FormError message={submitError} />

          <Button
            label={isEditing ? 'Save & Re-analyze' : 'Analyze with AI & Find Providers'}
=======
=======
          <Card style={styles.scheduleCard}>
            <View style={styles.scheduleHeading}>
              <Icon name="event" size={20} color={colors.primary} />
              <View style={styles.categoryHeadingText}>
                <Text variant="labelLg">Preferred schedule</Text>
                <Text variant="bodySm" color={colors.textMuted}>Choose a helpful arrival window</Text>
              </View>
            </View>
            <View style={styles.chips}>
              {[0, 1, 2].map((offset) => {
                const date = new Date();
                date.setDate(date.getDate() + offset);
                const value = date.toISOString().slice(0, 10);
                const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : 'In 2 days';
                return <Chip key={value} label={label} selected={preferredDate === value} onPress={() => setPreferredDate(value)} />;
              })}
            </View>
            <View style={styles.chips}>
              {['ASAP', 'Morning', 'Afternoon', 'Evening'].map((slot) => <Chip key={slot} label={slot} selected={preferredTimeSlot === slot} onPress={() => setPreferredTimeSlot(slot)} />)}
            </View>
          </Card>

>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
          <FormError message={submitError} />

          <Button
            label={isEditing ? 'Save and update matches' : 'Find trusted help'}
>>>>>>> origin/develop
            variant="ai"
            size="lg"
            fullWidth
            trailingIcon="arrow-forward"
            loading={isSubmitting}
            onPress={onSubmit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.base, paddingBottom: spacing.xxxl, gap: spacing.xl },
<<<<<<< HEAD
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  aiNote: { flexDirection: 'row', gap: spacing.md },
  aiNoteText: { flex: 1, gap: 2 },
=======
  intro: { gap: spacing.xs },
  modeCard: { gap: spacing.md },
  modeHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  modeIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight },
  modeButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  categoryCard: { gap: spacing.md },
  categoryHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  categoryHeadingText: { flex: 1, gap: 2 },
  categoryPicker: { gap: spacing.md },
<<<<<<< HEAD
>>>>>>> origin/develop
=======
  scheduleCard: { gap: spacing.md },
  scheduleHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
});
