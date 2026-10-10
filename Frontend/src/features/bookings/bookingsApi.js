import api from '../../lib/apiClient.js';

export async function createBooking(payload) {
  const response = await api.post('/bookings', payload);
  return response.data.data.booking;
}

export async function fetchBookings() {
  const response = await api.get('/bookings');
  return response.data.data.bookings;
}

export async function fetchBooking(id) {
  const response = await api.get(`/bookings/${id}`);
  return response.data.data.booking;
}

export async function cancelBooking({ id, reason = '' }) {
  const response = await api.post(`/bookings/${id}/cancel`, { reason });
  return response.data.data.booking;
}

export async function reviewBooking({ id, rating, comment = '' }) {
  const response = await api.post(`/bookings/${id}/review`, { rating, comment });
  return response.data.data.booking;
}

export async function updateBookingStatus({ id, status }) {
  const response = await api.patch(`/bookings/${id}/status`, { status });
  return response.data.data.booking;
}

export async function trackBooking(code) {
  const response = await api.get(`/bookings/track/${encodeURIComponent(code.trim().toUpperCase())}`, {
    skipAuth: true
  });
  return response.data.data.booking;
}
