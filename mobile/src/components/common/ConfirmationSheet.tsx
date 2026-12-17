import React from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';
import { colors } from '@/constants/theme';
export default function ConfirmationSheet({ visible, title, message, confirmLabel, onConfirm, onClose, busy = false, destructive = false, children }: React.PropsWithChildren<{ visible: boolean; title: string; message: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; busy?: boolean; destructive?: boolean }>) {
  const insets = useSafeAreaInsets();
  return <Modal visible={visible} transparent animationType="none" onRequestClose={() => { if (!busy) onClose(); }}>
    <View style={styles.overlay}><View style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom) }]} accessibilityViewIsModal>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text variant="headlineSm">{title}</Text><Text color={colors.textSecondary}>{message}</Text>{children}
        <Button label={confirmLabel} variant={destructive ? 'danger' : 'primary'} loading={busy} onPress={onConfirm} />
        <Button label="Go back" variant="outline" disabled={busy} onPress={onClose} />
      </ScrollView>
    </View></View>
  </Modal>;
}
const styles = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }, sheet: { maxHeight: '85%', borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.surface, padding: 20 }, content: { gap: 16 } });
