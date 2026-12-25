
import { API_BASE_URL } from '../config/api';

export async function loginUser({ email, password, role }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password, role }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Login failed.');
  }

  return {
    token: data.token,
    user: data.user,
    role: data.user.role,
    mustChangePassword: data.user.mustChangePassword,
  };
}

export async function fetchCurrentUser(token) {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Session verification failed.');
    error.status = response.status;
    throw error;
  }
  return data.user;
}
export async function changeUserPassword({
  currentPassword,
  newPassword,
  session,
}) {
  const response = await fetch(
    `${API_BASE_URL}/auth/change-password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({
        currentPassword,
        newPassword,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Password change failed.');
  }

  return data;
}

export async function setupAccountPassword({ token, newPassword }) {
  const response = await fetch(`${API_BASE_URL}/auth/setup-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, newPassword }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Password setup failed.');
  }
  return data;
}


export async function fetchPortalUsers(token) {
  const response = await fetch(`${API_BASE_URL}/auth/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to load portal user accounts.');
  }
  return data.accounts || [];
}

export async function deletePortalUser(token, userId) {
  const response = await fetch(`${API_BASE_URL}/auth/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to delete user account.');
  }
  return data;
}
