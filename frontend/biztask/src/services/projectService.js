import { API_BASE_URL } from '../config/api';

const authHeaders = (token) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
});

export async function fetchProjects(token) {
  const res = await fetch(`${API_BASE_URL}/projects`, {
    headers: authHeaders(token),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load projects.');
  }
  return Array.isArray(data.projects) ? data.projects : [];
}

export async function createProject(token, project) {
  const res = await fetch(`${API_BASE_URL}/projects`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(project),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to create project.');
  }
  return data.project;
}

export async function updateProject(token, projectId, updates) {
  const res = await fetch(`${API_BASE_URL}/projects/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to update project.');
  }
  return data.project;
}

export async function archiveProject(token, projectId) {
  const res = await fetch(`${API_BASE_URL}/projects/${encodeURIComponent(projectId)}/archive`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to archive project.');
  }
  return data.project;
}
