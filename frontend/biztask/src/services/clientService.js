import { API_BASE_URL } from '../config/api';

const request = async (token, path, options = {}) => {
  const response = await fetch(`${API_BASE_URL}/clients${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    if (response.status === 404) {
      throw new Error('The backend server does not have the client API route loaded. Restart it from BizTask/backend with `npm start`.');
    }
    throw new Error(`Client API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok || !data.success) throw new Error(data.message || 'Client API request failed.');
  return data;
};

export const fetchClientRecords = (token) => request(token, '/');
export const saveClientRecord = (token, type, payload) =>
  request(token, `/${encodeURIComponent(payload.id)}`, { method: 'PUT', body: JSON.stringify({ type, payload }) });
export const resendClientInvite = (token, id) =>
  request(token, `/${encodeURIComponent(id)}/resend-invite`, { method: 'POST' });
export const deleteClientRecord = (token, id) =>
  request(token, `/${encodeURIComponent(id)}`, { method: 'DELETE' });
