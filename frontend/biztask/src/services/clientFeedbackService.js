import { API_BASE_URL } from '../config/api';

const authHeaders = (token) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
});

export async function fetchClientFeedback(token) {
  const response = await fetch(`${API_BASE_URL}/reviews/client-feedback`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Failed to load client feedback (HTTP ${response.status}).`);
  }
  return Array.isArray(data.feedback) ? data.feedback : [];
}

export async function submitClientFeedback(token, payload) {
  const response = await fetch(`${API_BASE_URL}/reviews/client-feedback`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Failed to submit client feedback (HTTP ${response.status}).`);
  }
  return data.feedback;
}

export async function acknowledgeClientFeedback(token, id, internalNote = '') {
  const response = await fetch(
    `${API_BASE_URL}/reviews/client-feedback/${encodeURIComponent(id)}/acknowledge`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ internalNote }),
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Failed to acknowledge feedback (HTTP ${response.status}).`);
  }
  return data.feedback;
}
