import api from '../../lib/apiClient.js';

export async function fetchProviders({ categoryId, city, search } = {}) {
  const params = {};
  if (categoryId) params.categoryId = categoryId;
  if (city && city !== 'ALL') params.city = city;
  if (search?.trim()) params.search = search.trim();
  const response = await api.get('/providers', { params, skipAuth: true });
  return response.data.data.providers;
}

export async function fetchProvider(id) {
  const response = await api.get(`/providers/${id}`, { skipAuth: true });
  return response.data.data.provider;
}

export async function fetchProviderSlots(providerId, date) {
  const response = await api.get(`/providers/${providerId}/slots`, {
    params: date ? { date } : undefined,
    skipAuth: true
  });
  return response.data.data.slots;
}

export async function fetchProviderDashboard() {
  const response = await api.get('/providers/me/dashboard');
  return response.data.data;
}

export async function fetchMySlots() {
  const response = await api.get('/slots/me');
  return response.data.data.slots;
}

export async function createSlot(payload) {
  const response = await api.post('/slots', payload);
  return response.data.data.slot;
}

export async function deleteSlot(id) {
  await api.delete(`/slots/${id}`);
}

export async function fetchMyDocuments() {
  const response = await api.get('/documents/me');
  return response.data.data.documents;
}

export async function uploadDocument({ type, file }) {
  const formData = new FormData();
  formData.append('type', type);
  formData.append('file', file);
  const response = await api.post('/documents', formData);
  return response.data.data.document;
}

export async function deleteDocument(id) {
  await api.delete(`/documents/${id}`);
}

export async function fetchDocumentBlob(id) {
  const response = await api.get(`/documents/${id}/file`, { responseType: 'blob' });
  return response.data;
}

// Opens a blank tab synchronously, then streams the protected file into it.
export async function openPrivateDocument(id) {
  const newTab = window.open('about:blank', '_blank');
  if (newTab) newTab.opener = null;
  try {
    const blob = await fetchDocumentBlob(id);
    const url = URL.createObjectURL(blob);
    if (newTab) {
      newTab.location.href = url;
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    newTab?.close();
    throw error;
  }
}
