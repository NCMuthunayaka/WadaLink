import React, { useState } from 'react';
import { Modal, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Text from '@/components/ui/Text';
import { GlassFormContext } from '@/components/ui/FormAppearance';
import { colors } from '@/constants/theme';

export default function ServicePicker({ visible, categories, selected, onChange, onClose, loading, error, retry }: {
  visible: boolean; categories: { id: string; name: string }[]; selected: string[];
  onChange: (ids: string[]) => void; onClose: () => void; loading: boolean; error: boolean; retry: () => void;
}) {
  const [search, setSearch] = useState('');
  const insets = useSafeAreaInsets();
  const results = categories.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()));
  return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
    <GlassFormContext.Provider value={false}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]} accessibilityViewIsModal>
          <Text variant="headlineSm">Select your services</Text>
          <Input label="Search services" placeholder="Search service categories" value={search} onChangeText={setSearch} leftIcon="search" autoCapitalize="none" />
          <Text color={colors.textMuted}>{selected.length} selected ? {results.length} services found</Text>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.results}>
            {loading ? <Text>Loading services?</Text> : error ? <Button label="Retry loading services" onPress={retry} /> : results.length ? results.map(item => <Button key={item.id} label={item.name} icon={selected.includes(item.id) ? 'check-circle' : 'radio-button-unchecked'} variant={selected.includes(item.id) ? 'secondary' : 'outline'} onPress={() => onChange(selected.includes(item.id) ? selected.filter(id => id !== item.id) : [...selected, item.id])} />) : <Text>No services match your search. Try another name.</Text>}
          </ScrollView>
          <Button label="Done" fullWidth onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </GlassFormContext.Provider>
  </Modal>;
}
const styles = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.5)' }, sheet: { maxHeight: '85%', padding: 16, gap: 12, backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20 }, results: { gap: 8, paddingBottom: 8 } });
