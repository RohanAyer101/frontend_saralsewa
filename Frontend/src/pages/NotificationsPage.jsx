import { useQuery, useQueryClient } from '@tanstack/react-query';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '../features/notifications/notificationsApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDateTime } from '../lib/formatters.js';
import { getApiError } from '../lib/errors.js';
import { queryKeys } from '../lib/queryKeys.js';

const TYPE_ICONS = {
  SYSTEM: 'ℹ️',
  BOOKING: '📅',
  ACCOUNT: '👤',
  APPROVAL: '✅',
  DOCUMENT: '📄'
};

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: fetchNotifications
  });

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications });

  const handleRead = async (notification) => {
    if (notification.isRead) return;
    try {
      await markNotificationRead(notification.id);
      refresh();
    } catch (err) {
      showToast(getApiError(err, 'Unable to update notification'), 'danger');
    }
  };

  const handleReadAll = async () => {
    try {
      await markAllNotificationsRead();
      refresh();
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to update notifications'), 'danger');
    }
  };

