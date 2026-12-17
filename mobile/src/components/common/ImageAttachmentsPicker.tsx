import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { pickImageAssets } from '@/services/api/media';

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
  const [error, setError] = useState('');

  async function addImages() {
    setError('');
    try {
      const selected = await pickImageAssets(assets.length, maxItems);
      const next = [...assets];
      for (const asset of selected) {
        if (!next.some((current) => current.uri === asset.uri) && next.length < maxItems) {
          next.push(asset);
        }
      }
      onChange(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open your photo library.');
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
        Add clear photos to help with the request. Images are limited to 8 MB each.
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
        label={assets.length ? 'Add more photos' : 'Choose photos'}
        icon="photo-camera"
        variant="outline"
        disabled={disabled || assets.length >= maxItems}
        onPress={() => void addImages()}
      />
      {error ? <Text variant="bodySm" color={colors.danger}>{error}</Text> : null}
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
});
