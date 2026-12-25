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

export const fetchMyAttendance = async (token) => {
  const res = await fetch(`${API_BASE_URL}/attendance/me`, {
    headers: headers(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load attendance.');
  }
  return data;
};

export const verifyOfficeCheckIn = async (token, payload) => {
  const res = await fetch(`${API_BASE_URL}/attendance/verify-office`, {
    method: 'POST',
    headers: headers(token, true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Unable to verify office network and location.');
  }
  return data;
};

export const checkInAttendance = async (token, payload) => {
  const res = await fetch(`${API_BASE_URL}/attendance/check-in`, {
    method: 'POST',
    headers: headers(token, true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Check-in failed.');
  }
  return data;
};

export const checkOutAttendance = async (token) => {
  const res = await fetch(`${API_BASE_URL}/attendance/check-out`, {
    method: 'POST',
    headers: headers(token, true),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    const err = new Error(data.message || 'Check-out failed.');
    err.code = data.code;
    throw err;
  }
  return data;
};

export const fetchAttendanceSelfie = async (token, selfieId) => {
  const res = await fetch(
    `${API_BASE_URL}/attendance/selfie/${encodeURIComponent(selfieId)}`,
    { headers: headers(token) },
  );
  const data = await parseJsonSafe(res);
  if (res.status === 410 || res.status === 404 || data.expired) {
    return { expired: true, message: data.message || 'Check-in selfie has expired after 24 hours.' };
  }
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Unable to load attendance selfie.');
  }
  return { expired: false, dataUrl: data.dataUrl, expiresAt: data.expiresAt };
};

export const fetchAuthorizedAttendance = async (token, { date, employeeId } = {}) => {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (employeeId) params.set('employeeId', employeeId);
  const qs = params.toString();
  const res = await fetch(`${API_BASE_URL}/attendance${qs ? `?${qs}` : ''}`, {
    headers: headers(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load attendance records.');
  }
  return data;
};

export const submitLeaveRequest = async (token, payload) => {
  const res = await fetch(`${API_BASE_URL}/attendance/leave-requests`, {
    method: 'POST',
    headers: headers(token, true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to submit leave/WFH request.');
  }
  return data.request;
};

export const reviewLeaveRequest = async (token, requestId, payload) => {
  const res = await fetch(
    `${API_BASE_URL}/attendance/leave-requests/${encodeURIComponent(requestId)}`,
    {
      method: 'PATCH',
      headers: headers(token, true),
      body: JSON.stringify(payload),
    },
  );
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to update leave/WFH request.');
  }
  return data.request;
};

export const exportAttendanceReport = async (token, spec) => {
  const params = new URLSearchParams();
  for (const key of ['startDate', 'endDate', 'department', 'teamId', 'employeeId', 'format']) {
    const value = spec[key];
    if (value != null && value !== '') params.set(key, String(value));
  }
  const response = await fetch(`${API_BASE_URL}/attendance/export?${params}`, {
    headers: headers(token),
  });
  if (!response.ok) {
    const data = await parseJsonSafe(response);
    throw new Error(data.message || 'Failed to export attendance report.');
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error('The server returned an empty attendance report.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `attendance-${spec.startDate}-to-${spec.endDate}.${spec.format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
