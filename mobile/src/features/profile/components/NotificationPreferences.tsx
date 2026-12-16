import React, { useState } from 'react';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import { Notice, s } from '@/components/common/FeaturePage';
import { useRemote } from '@/hooks/useRemote';
import { http } from '@/services/api/client';
import { enablePush, disablePush } from '@/services/push';

export default function NotificationPreferences() {
  const preference = useRemote<{ email_enabled: boolean }>('/notifications/preferences');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setMessage('');
    try { await action(); await preference.reload(); setMessage('Notification preference updated.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to update notifications.'); }
    finally { setBusy(false); }
  }
  return <Card style={s.card}>
    <Text variant="headlineSm">Notifications</Text>
    <Text>Choose whether to receive account activity updates by email or on this device. In-app notifications remain available.</Text>
    <Button label={preference.data?.email_enabled ? 'Turn off email updates' : 'Enable email updates'} disabled={busy || !preference.data} onPress={() => void run(() => http.put('/notifications/preferences', { email_enabled: !preference.data?.email_enabled }))} />
    <Button label="Enable push on this device" disabled={busy} onPress={() => void run(enablePush)} />
    <Button label="Turn off push on this device" disabled={busy} variant="outline" onPress={() => void run(disablePush)} />
    {(message || preference.error) ? <Notice text={message || preference.error || ''} /> : null}
  </Card>;
}
