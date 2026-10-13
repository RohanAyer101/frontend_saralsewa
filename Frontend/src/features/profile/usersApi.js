import api from '../../lib/apiClient.js';

export async function updateOwnProfile(payload) {
  const response = await api.patch('/users/me', payload);
  return response.data.data.user;
}
