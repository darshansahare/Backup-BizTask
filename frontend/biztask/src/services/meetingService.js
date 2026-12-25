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

export const uploadMeetingAttachment = (token, meetingId, file, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/${encodeURIComponent(meetingId)}/attachments`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.success) {
        resolve(data);
      } else {
        reject(new Error(data.message || `Attachment upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading attachment.'));
    xhr.send(file);
  });

export const deleteMeetingAttachment = async (token, meetingId, attachmentId) =>
  request(token, `/${encodeURIComponent(meetingId)}/attachments/${encodeURIComponent(attachmentId)}`, {
    method: 'DELETE',
  });

export const downloadMeetingAttachment = async (token, meetingId, attachment) => {
  const response = await fetch(
    `${API_BASE_URL}/${encodeURIComponent(meetingId)}/attachments/${encodeURIComponent(attachment.id)}/download`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Download failed (HTTP ${response.status}).`);
  }
  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = attachment.originalName || 'attachment';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
};
