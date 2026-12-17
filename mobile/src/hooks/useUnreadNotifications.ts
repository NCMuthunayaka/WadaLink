import { useRemote } from '@/hooks/useRemote';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';

interface NotificationSummary {
  read: boolean;
}

/** Counts unread notifications for the signed-in user without surfacing fetch errors to headers. */
export function useUnreadNotifications(): number {
  const user = useAppSelector(selectUser);
  const { data } = useRemote<NotificationSummary[]>(user ? '/notifications' : null);
  return (data ?? []).filter((item) => !item.read).length;
}
