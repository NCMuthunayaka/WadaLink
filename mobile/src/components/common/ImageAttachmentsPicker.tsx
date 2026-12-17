import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ImagePickerAsset } from 'expo-image-picker';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { captureImageAsset, pickImageAssets } from '@/services/api/media';

interface ImageAttachmentsPickerProps {
  assets: ImagePickerAsset[];
  onChange: (assets: ImagePickerAsset[]) => void;
  disabled?: boolean;
  maxItems?: number;
}

export default function ImageAttachmentsPicker({
  assets,
  onChange,
  disabled = false,
  maxItems = 5,
}: ImageAttachmentsPickerProps) {
  const insets = useSafeAreaInsets();
  const [error, setError] = useState('');
  const [sourcePromptVisible, setSourcePromptVisible] = useState(false);

  function appendAssets(selected: ImagePickerAsset[]) {
    if (!selected.length) return;
    const next = [...assets];
    for (const asset of selected) {
      if (!next.some((current) => current.uri === asset.uri) && next.length < maxItems) {
        next.push(asset);
      }
    }
    onChange(next);
  }

  async function addFromLibrary() {
    setSourcePromptVisible(false);
    setError('');
    try {
      const selected = await pickImageAssets(assets.length, maxItems);
      appendAssets(selected);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open your local photos.');
    }
  }

  async function takeWithCamera() {
    setSourcePromptVisible(false);
    setError('');
    try {
      const captured = await captureImageAsset();
      if (captured) {
        appendAssets([captured]);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open your camera.');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text variant="labelLg">Photos</Text>
        <Text variant="bodySm" color={colors.textSecondary}>
          {assets.length}/{maxItems}
        </Text>
      </View>
      <Text variant="bodySm" color={colors.textSecondary}>
        Upload a real image from your device or take a photo with your camera (up to 8 MB each).
      </Text>
      {assets.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.images}>
          {assets.map((asset) => (
            <View key={asset.uri} style={styles.preview}>
              <Image source={{ uri: asset.uri }} style={styles.image} accessibilityLabel="Selected image preview" />
              <Button
                label="Remove"
                size="sm"
                variant="danger"
                disabled={disabled}
                style={styles.remove}
                onPress={() => onChange(assets.filter((item) => item.uri !== asset.uri))}
              />
            </View>
          ))}
        </ScrollView>
      ) : null}
      <Button
        label={assets.length ? 'Add more photos' : 'Add photo'}
        icon="add-a-photo"
        variant="outline"
        disabled={disabled || assets.length >= maxItems}
        onPress={() => setSourcePromptVisible(true)}
      />
      {error ? <Text variant="bodySm" color={colors.danger}>{error}</Text> : null}

      <Modal
        visible={sourcePromptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSourcePromptVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setSourcePromptVisible(false)}>
          <Pressable
            style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom) }]}
            accessibilityViewIsModal
            onPress={() => { /* keep sheet taps inside */ }}
          >
            <Text variant="headlineSm">Add a real image</Text>
            <Text color={colors.textSecondary}>
              Choose a photo from your local device or take a new photo using your camera.
            </Text>
            <Button
              label="Choose from local device"
              icon="photo-library"
              variant="primary"
              onPress={() => void addFromLibrary()}
            />
            <Button
              label="Take photo with camera"
              icon="photo-camera"
              variant="secondary"
              onPress={() => void takeWithCamera()}
            />
            <Button
              label="Cancel"
              variant="outline"
              onPress={() => setSourcePromptVisible(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  images: { gap: spacing.sm },
  preview: { width: 112, height: 112, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  image: { width: '100%', height: '100%' },
  remove: { position: 'absolute', right: 3, bottom: 3, minHeight: 34, paddingHorizontal: spacing.sm },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 12,
  },
});
