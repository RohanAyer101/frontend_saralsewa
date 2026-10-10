import api from '../../lib/apiClient.js';

export async function fetchCategories() {
  const response = await api.get('/categories', { skipAuth: true });
  return response.data.data.categories;
}

export async function fetchServices() {
  const response = await api.get('/services', { skipAuth: true });
  return response.data.data.services;
}
