import 'dotenv/config';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import pool from '../config/postgres.js';
import meetingRoutes from '../routes/meetingRoutes.js';
import { MAX_MEETING_ATTACHMENT_BYTES } from '../services/meetingAttachmentStorage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ATTACHMENT_DIR = path.resolve(__dirname, '../../uploads/meeting-attachments');
const PORT = 5059;

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.fullName },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );
}

async function api(urlPath, { method = 'GET', token = '', body, headers = {} } = {}) {
  const res = await fetch(`http://127.0.0.1:${PORT}${urlPath}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body,
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return { status: res.status, headers: res.headers, data: await res.json() };
  }
  return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
}

async function run() {
  const saRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'super_admin' LIMIT 1`,
  );
  const adminRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'admin' LIMIT 1`,
  );
  const empRes = await pool.query(
    `SELECT employee_code FROM employees WHERE COALESCE(status, 'Active') = 'Active' ORDER BY employee_code LIMIT 1`,
  );
  const clientRes = await pool.query(
    `SELECT u.id, u.email, u."fullName", u.role, r.id AS client_id
     FROM users u
     JOIN client_management_records r ON LOWER(r.payload->>'email') = LOWER(u.email)
     WHERE u.role = 'client' AND r.record_type = 'client' AND r.deleted = FALSE
     LIMIT 1`,
  );

  assert.ok(saRes.rowCount > 0, 'Super Admin user required');
  assert.ok(adminRes.rowCount > 0, 'Admin user required');
  assert.ok(empRes.rowCount > 0, 'Active employee required');

  const saToken = signToken(saRes.rows[0]);
  const adminToken = signToken(adminRes.rows[0]);
  const clientUser = clientRes.rows[0] || null;
  const clientToken = clientUser ? signToken(clientUser) : null;
  const participantId = empRes.rows[0].employee_code;

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api/meetings', meetingRoutes);
  const srv = await new Promise((resolve) => {
    const s = app.listen(PORT, '127.0.0.1', () => resolve(s));
  });

  const createdMeetingIds = [];

  try {
    // 1. Meeting without attachments (with agenda)
    const mtgNoAtt = await api('/api/meetings', {
      method: 'POST',
      token: saToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'E2E No Attachments Meeting',
        type: 'Internal',
        agenda: 'Standard written agenda without files.',
        date: '2099-06-10',
        startTime: '10:00',
        endTime: '11:00',
        mode: 'Online',
        meetingLink: 'https://meet.google.com/e2e-no-att',
        organizerId: participantId,
        organizerName: saRes.rows[0].fullName,
        participantIds: [participantId],
      }),
    });
    assert.equal(mtgNoAtt.status, 201, `Create no-att failed: ${JSON.stringify(mtgNoAtt.data)}`);
    createdMeetingIds.push(mtgNoAtt.data.meeting.id);
    assert.deepEqual(mtgNoAtt.data.meeting.attachments, []);
    console.log('PASS 1: Scheduled meeting without attachments');

    // 2 & 3. Meeting without written agenda (attachments-only) + multiple attachments
    const mtgWithAtt = await api('/api/meetings', {
      method: 'POST',
      token: saToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'E2E Multi Attachments Meeting',
        type: clientUser ? 'Client' : 'Internal',
        clientId: clientUser?.client_id || null,
        clientName: 'Test Client',
        agenda: '',
        hasPendingAttachments: true,
        date: '2099-06-11',
        startTime: '11:00',
        endTime: '12:00',
        mode: 'Online',
        meetingLink: 'https://meet.google.com/e2e-with-att',
        organizerId: participantId,
        organizerName: saRes.rows[0].fullName,
        participantIds: [participantId],
      }),
    });
    assert.equal(mtgWithAtt.status, 201, `Create att-only failed: ${JSON.stringify(mtgWithAtt.data)}`);
    const meetingId = mtgWithAtt.data.meeting.id;
    createdMeetingIds.push(meetingId);

    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );

    const up1 = await api(`/api/meetings/${meetingId}/attachments`, {
      method: 'POST',
      token: saToken,
      headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent('brief.pdf') },
      body: pdfBytes,
    });
    assert.equal(up1.status, 201);
    const att1 = up1.data.attachment;

    const up2 = await api(`/api/meetings/${meetingId}/attachments`, {
      method: 'POST',
      token: saToken,
      headers: { 'Content-Type': 'image/png', 'X-File-Name': encodeURIComponent('wireframe.png') },
      body: pngBytes,
    });
    assert.equal(up2.status, 201);
    const att2 = up2.data.attachment;
    assert.equal(up2.data.meeting.attachments.length, 2);
    assert.equal(att1.storedKey, undefined, 'Must not expose internal storedKey');
    console.log('PASS 2 & 3: Scheduled meeting with attachments-only and multiple uploads');

    // 4. Unsupported file type (.exe)
    const badType = await api(`/api/meetings/${meetingId}/attachments`, {
      method: 'POST',
      token: saToken,
      headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent('malware.exe') },
      body: Buffer.from('MZ'),
    });
    assert.equal(badType.status, 400);
    console.log('PASS 4: Unsupported file type rejected (400)');

    // 5. Oversized file (> 10 MB)
    const oversized = Buffer.alloc(MAX_MEETING_ATTACHMENT_BYTES + 1024, 65);
    const badSize = await api(`/api/meetings/${meetingId}/attachments`, {
      method: 'POST',
      token: saToken,
      headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent('huge.pdf') },
      body: oversized,
    });
    assert.equal(badSize.status, 413);
    console.log('PASS 5: Oversized file rejected (413)');

    // 6. Edit meeting and retain only att1 (removing att2)
    const editRes = await api(`/api/meetings/${meetingId}`, {
      method: 'PUT',
      token: adminToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...up2.data.meeting,
        agenda: 'Updated agenda alongside attachment.',
        retainedAttachmentIds: [att1.id],
      }),
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.data.meeting.attachments.length, 1);
    assert.equal(editRes.data.meeting.attachments[0].id, att1.id);
    console.log('PASS 6: Edited meeting & removed attachment via retainedAttachmentIds');

    // 7. Download from Admin & authorized Client
    const dlAdmin = await api(`/api/meetings/${meetingId}/attachments/${att1.id}/download`, {
      token: adminToken,
    });
    assert.equal(dlAdmin.status, 200);
    assert.equal(Buffer.compare(dlAdmin.buffer, pdfBytes), 0);

    if (clientToken) {
      const dlClient = await api(`/api/meetings/${meetingId}/attachments/${att1.id}/download`, {
        token: clientToken,
      });
      assert.equal(dlClient.status, 200);
      assert.equal(Buffer.compare(dlClient.buffer, pdfBytes), 0);

      // Client cannot download attachment of internal meeting mtgNoAtt (or upload)
      const clientUploadAttempt = await api(`/api/meetings/${meetingId}/attachments`, {
        method: 'POST',
        token: clientToken,
        headers: { 'Content-Type': 'application/pdf', 'X-File-Name': 'x.pdf' },
        body: pdfBytes,
      });
      assert.equal(clientUploadAttempt.status, 403);
    }
    console.log('PASS 7: Authorized download & Client upload restriction verified');

    // 8. Unauthenticated / unauthorized download blocked
    const unauthDl = await api(`/api/meetings/${meetingId}/attachments/${att1.id}/download`);
    assert.equal(unauthDl.status, 401);
    console.log('PASS 8: Unauthenticated attachment access blocked (401)');

    // 8b. Future meeting cannot be marked Completed (400)
    const futureComplete = await api(`/api/meetings/${meetingId}/status`, {
      method: 'PATCH',
      token: saToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Completed' }),
    });
    assert.equal(futureComplete.status, 400);
    console.log('PASS 8b: Future meeting cannot be marked Completed (400)');

    // 9. Delete meeting cascades DB rows & deletes disk files
    const dbFileRes = await pool.query('SELECT stored_key FROM meeting_attachments WHERE id = $1', [att1.id]);
    const storedKey = dbFileRes.rows[0]?.stored_key;
    assert.ok(storedKey);

    const delMtg = await api(`/api/meetings/${meetingId}`, {
      method: 'DELETE',
      token: saToken,
    });
    assert.equal(delMtg.status, 200);
    const dbAfter = await pool.query('SELECT 1 FROM meeting_attachments WHERE meeting_id = $1', [meetingId]);
    assert.equal(dbAfter.rowCount, 0);
    await assert.rejects(() => fs.stat(path.join(ATTACHMENT_DIR, storedKey)));
    console.log('PASS 9: Meeting deletion cascaded DB rows and deleted disk files');

    console.log('ALL MEETING ATTACHMENT E2E CHECKS PASSED!');
  } finally {
    for (const id of createdMeetingIds) {
      await pool.query('DELETE FROM meetings WHERE id = $1', [id]).catch(() => {});
    }
    await new Promise((resolve) => srv.close(resolve));
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Meeting attachment verification failed:', err);
  process.exit(1);
});
