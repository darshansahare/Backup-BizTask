import { API_BASE_URL } from '../config/api';

const request = async (token, path = '', options = {}) => {
  const response = await fetch(`${API_BASE_URL}/client-work-requests${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Work Request API failed (HTTP ${response.status}).`);
  }
  return data;
};

export const fetchClientWorkRequests = async (token) => (await request(token)).requests || [];

export const fetchAdminClientWorkRequests = async (token, status = 'all') => {
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return (await request(token, `/admin${qs}`)).requests || [];
};

export const fetchScopedClientWorkRequests = async (token) =>
  (await request(token, '/scoped')).requests || [];

export const createClientWorkRequest = async (token, payload) =>
  (await request(token, '', { method: 'POST', body: JSON.stringify(payload) })).request;

export const updateClientWorkRequest = async (token, id, payload) =>
  (await request(token, `/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) })).request;

export const deleteClientWorkRequest = (token, id) =>
  request(token, `/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const approveClientWorkRequest = async (token, id, reviewNote = '') =>
  (
    await request(token, `/${encodeURIComponent(id)}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ reviewNote }),
    })
  ).request;

export const rejectClientWorkRequest = async (token, id, reason) =>
  (
    await request(token, `/${encodeURIComponent(id)}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason, reviewNote: reason }),
    })
  ).request;
