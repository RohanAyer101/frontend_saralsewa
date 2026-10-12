import api from '../../lib/apiClient.js';

export async function fetchNotifications() {
  const response = await api.get('/notifications');
  return response.data.data;
}

export async function markNotificationRead(id) {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data.data.notification;
}

export async function markAllNotificationsRead() {
  await api.post('/notifications/read-all');
}
