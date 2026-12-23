import { API_BASE_URL } from '../config/api';

const parseJsonSafe = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const headers = (token, json = false) => ({
  ...(json ? { 'Content-Type': 'application/json' } : {}),
  Authorization: `Bearer ${token}`,
});

export const fetchMyTeam = async (token) => {
  const res = await fetch(`${API_BASE_URL}/teams/my-team`, {
    headers: headers(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load team details.');
  }
  return data;
};

export const fetchTeams = async (token) => {
  const res = await fetch(`${API_BASE_URL}/teams`, {
    headers: headers(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load teams.');
  }
  return data.teams || [];
};

export const saveTeam = async (token, payload, teamId = null) => {
  const url = teamId
    ? `${API_BASE_URL}/teams/${encodeURIComponent(teamId)}`
    : `${API_BASE_URL}/teams`;
  const res = await fetch(url, {
    method: teamId ? 'PATCH' : 'POST',
    headers: headers(token, true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to save team.');
  }
  return data.team;
};

export const deleteTeam = async (token, teamId) => {
  const res = await fetch(`${API_BASE_URL}/teams/${encodeURIComponent(teamId)}`, {
    method: 'DELETE',
    headers: headers(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to delete team.');
  }
  return data;
};
