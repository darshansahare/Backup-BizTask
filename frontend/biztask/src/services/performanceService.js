import { API_BASE_URL } from '../config/api';

const parseJsonSafe = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const headers = (token) => ({
  Authorization: `Bearer ${token}`,
});

export const fetchLeaderboard = async (token, period = 'monthly') => {
  const res = await fetch(
    `${API_BASE_URL}/performance/leaderboard?period=${encodeURIComponent(period)}`,
    { headers: headers(token) },
  );
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load performance leaderboard.');
  }
  return data;
};

export const fetchMyPerformance = async (token) => {
  const res = await fetch(`${API_BASE_URL}/performance/me`, {
    headers: headers(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load personal performance.');
  }
  return data;
};

export const exportTeamAnalyticsReport = async (token, format) => {
  const response = await fetch(`${API_BASE_URL}/performance/team-export`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ format }),
  });
  if (!response.ok) {
    let data = {};
    try { data = await response.json(); } catch { /* response may be empty */ }
    throw new Error(data.message || 'Failed to export team analytics.');
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error('The server returned an empty report.');
  const contentDisposition = response.headers.get('Content-Disposition') || '';
  const filename = contentDisposition.match(/filename="?([^";]+)"?/i)?.[1]
    || `team-analytics.${format}`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
