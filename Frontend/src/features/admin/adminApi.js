import api from '../../lib/apiClient.js';

export async function fetchAdminStats() {
  const response = await api.get('/admin/stats/summary');
  return response.data.data;
}

export async function fetchAdminUsers(params = {}) {
  const response = await api.get('/admin/users', { params });
  return response.data.data;
}

export async function updateUserStatus({ id, status }) {
  const response = await api.patch(`/admin/users/${id}/status`, { status });
  return response.data.data.user;
}

export async function fetchAdminProviders(params = {}) {
  const response = await api.get('/admin/providers', { params });
  return response.data.data;
}

export async function updateProviderApproval({ id, approvalStatus, reason = '' }) {
  const response = await api.patch(`/admin/providers/${id}/approval`, { approvalStatus, reason });
  return response.data.data.provider;
}

export async function fetchAdminBookings(params = {}) {
  const response = await api.get('/admin/bookings', { params });
  return response.data.data;
}

export async function adminCancelBooking({ id, reason = '' }) {
  const response = await api.post(`/admin/bookings/${id}/cancel`, { reason });
  return response.data.data.booking;
}

export async function adminCompleteBooking(id) {
  const response = await api.post(`/admin/bookings/${id}/complete`);
  return response.data.data.booking;
}

export async function fetchAdminReviews(params = {}) {
  const response = await api.get('/admin/reviews', { params });
  return response.data.data;
}

export async function setReviewVisibility({ id, isVisible }) {
  const response = await api.patch(`/admin/reviews/${id}/visibility`, { isVisible });
  return response.data.data.review;
}

export async function fetchAdminDocuments(params = {}) {
  const response = await api.get('/admin/documents', { params });
  return response.data.data;
}

export async function verifyDocument({ id, verificationStatus, note = '' }) {
  const response = await api.patch(`/admin/documents/${id}/verification`, { verificationStatus, note });
  return response.data.data.document;
}

