import { API_BASE_URL as ROOT_API_BASE_URL } from '../config/api';
const API_BASE_URL = `${ROOT_API_BASE_URL}/meetings`;

const request = async (token, path, options = {}) => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.message || `Meeting API request failed (HTTP ${response.status}).`);
  return data;
};

export const fetchMeetings = async (token) => (await request(token, '')).meetings || [];
export const fetchMeetingDashboardMetrics = async (token) => (await request(token, '/dashboard/metrics')).metrics;
export const fetchMeetingParticipants = async (token) => (await request(token, '/participants')).participants || [];
export const createMeeting = async (token, meeting) => {
  const payload = { ...meeting };
  delete payload.id;
  return (await request(token, '', { method: 'POST', body: JSON.stringify(payload) })).meeting;
};
export const updateMeeting = async (token, meeting) => (await request(token, `/${encodeURIComponent(meeting.id)}`, { method: 'PUT', body: JSON.stringify(meeting) })).meeting;
export const updateMeetingStatus = async (token, id, status) => (await request(token, `/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })).meeting;
export const updateMeetingParticipants = async (token, id, action, participantIds) => (await request(token, `/${encodeURIComponent(id)}/participants`, { method: 'PATCH', body: JSON.stringify({ action, participantIds }) })).meeting;
export const deleteMeeting = async (token, id) => request(token, `/${encodeURIComponent(id)}`, { method: 'DELETE' });
