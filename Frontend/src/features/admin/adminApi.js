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

export async function fetchAdminCategories() {
  const response = await api.get('/admin/categories');
  return response.data.data.categories;
}

export async function createCategory(payload) {
  const response = await api.post('/admin/categories', payload);
  return response.data.data.category;
}

export async function updateCategory({ id, ...payload }) {
  const response = await api.patch(`/admin/categories/${id}`, payload);
  return response.data.data.category;
}

export async function deleteCategory(id) {
  await api.delete(`/admin/categories/${id}`);
}

export async function fetchAdminServices() {
  const response = await api.get('/admin/services');
  return response.data.data.services;
}

export async function createService(payload) {
  const response = await api.post('/admin/services', payload);
  return response.data.data.service;
}

export async function updateService({ id, ...payload }) {
  const response = await api.patch(`/admin/services/${id}`, payload);
  return response.data.data.service;
}

export async function deleteService(id) {
  await api.delete(`/admin/services/${id}`);
}

export async function fetchAuditLogs(params = {}) {
  const response = await api.get('/admin/audit-logs', { params });
  return response.data.data;
}

export async function downloadAdminExport(resource, format) {
  const response = await api.get(`/admin/exports/${resource}`, {
    params: { format },
    responseType: 'blob'
  });
  const blob = new Blob([response.data], {
    type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${resource}-${date}.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
