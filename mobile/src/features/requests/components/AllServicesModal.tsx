import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import StateArtwork from '@/components/common/StateArtwork';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, spacing } from '@/constants/theme';
import type { ServiceCategory } from '@/types/request';
import CategoryTile from './CategoryTile';

interface AllServicesModalProps {
  visible: boolean;
  categories: ServiceCategory[];
  onClose: () => void;
  onSelectCategory: (categoryId: string) => void;
  onUnlisted: () => void;
}

/** Searchable service directory matching the prototype's All Services screen. */
export default function AllServicesModal({
  visible,
  categories,
  onClose,
  onSelectCategory,
  onUnlisted,
}: AllServicesModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
  }, [categories, query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <ScreenHeader
          title="Service categories"
          safeArea={false}
          right={<Button label="Close" variant="ghost" size="sm" onPress={handleClose} />}
        />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text variant="bodyMd" color={colors.textSecondary}>
            Search all {categories.length || 23} WadaLink categories.
          </Text>
          <Input
            accessibilityLabel="Search services"
            placeholder="Search services…"
            leftIcon="search"
            rightIcon={query ? 'close' : undefined}
            onRightIconPress={() => setQuery('')}
            value={query}
            onChangeText={setQuery}
          />
          {filtered.length ? (
            <View style={styles.grid}>
              {filtered.map((category, index) => (
                <CategoryTile
                  key={category.id}
                  index={index}
                  category={category}
                  onPress={() => {
                    setQuery('');
                    onSelectCategory(category.id);
                  }}
                />
              ))}
            </View>
          ) : (
            <View style={styles.empty}>
              <StateArtwork kind="results" size={88} />
              <Text variant="headlineSm" style={styles.center}>
                No matching services
              </Text>
              <Text variant="bodyMd" color={colors.textMuted} style={styles.center}>
                Try a broader term or describe your task for AI assistance.
              </Text>
            </View>
          )}
          <Button
            label="My service isn’t listed"
            variant="outline"
            icon="auto-awesome"
            onPress={() => {
              setQuery('');
              onUnlisted();
            }}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
    gap: spacing.base,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: spacing.sm,
  },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  center: { textAlign: 'center' },
});
