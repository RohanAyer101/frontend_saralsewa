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
import { NotificationIcon } from '../components/ui/icons.jsx';
import { RiNotification3Line, RiNotificationOffLine } from 'react-icons/ri';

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

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <PageHeader
        eyebrow="Inbox"
        title={
          <span className="inline-flex items-center gap-2">
            <RiNotification3Line className="h-6 w-6 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            Notifications
          </span>
        }
        description={unreadCount ? `You have ${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}.` : 'You are all caught up.'}
        actions={
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleReadAll}
            disabled={unreadCount === 0}
          >
            Mark all as read
          </button>
        }
      />

      {isLoading && <Spinner label="Loading notifications..." />}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load notifications')}</div>}
      {!isLoading && !isError && notifications.length === 0 && (
        <EmptyState icon={<RiNotificationOffLine />} title="No notifications yet" description="Booking updates and account alerts will appear here." />
      )}

      <div className="space-y-2">
        {notifications.map((notification) => (
          <button
            key={notification.id}
            type="button"
            onClick={() => handleRead(notification)}
            className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
              notification.isRead
                ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/70'
                : 'border-blue-200 bg-blue-50/70 shadow-sm dark:border-blue-900 dark:bg-royal-950/40'
            }`}
          >
            <span className="text-xl text-royal-900 dark:text-blue-400" aria-hidden="true">
              <NotificationIcon type={notification.type} className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{notification.title}</span>
                {!notification.isRead && <span className="badge badge-info">New</span>}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {notification.message}
              </span>
              <span className="mt-1 block text-[11px] text-slate-400">{formatDateTime(notification.createdAt)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
