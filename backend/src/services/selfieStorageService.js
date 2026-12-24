import crypto from 'node:crypto';
import { connectCassandra, getCassandraClient, isCassandraConfigured } from '../config/cassandra.js';

export const SELFIE_TTL_SECONDS = 86400; // 24 hours
export const MAX_SELFIE_BYTES = 4 * 1024 * 1024; // 4 MB

let cassandraTableReady = false;

function createStorageError(message, statusCode = 503) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function ensureCassandraSelfieTable() {
  if (!isCassandraConfigured()) {
    throw createStorageError(
      'Selfie storage service (Cassandra) is not configured. Check-in cannot be completed.',
      503,
    );
  }

  let client;
  try {
    client = getCassandraClient() || (await connectCassandra());
  } catch {
    throw createStorageError(
      'Selfie storage service (Cassandra) is currently unavailable. Check-in cannot be completed.',
      503,
    );
  }

  if (!cassandraTableReady) {
    try {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS attendance_selfies (
          selfie_id text PRIMARY KEY,
          employee_code text,
          user_id text,
          attendance_date text,
          file_name text,
          mime_type text,
          image_data blob,
          created_at timestamp,
          expires_at timestamp
        ) WITH default_time_to_live = 86400
      `);
      // Backfill image_data column if table existed from earlier metadata-only schema
      await client
        .execute(`ALTER TABLE attendance_selfies ADD image_data blob`)
        .catch(() => {});
      cassandraTableReady = true;
    } catch {
      throw createStorageError(
        'Selfie storage table initialization failed in Cassandra. Check-in cannot be completed.',
        503,
      );
    }
  }

  return client;
}

function parseDataUrl(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    String(dataUrl || '').trim(),
  );
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) return null;
  return { mimeType, ext, buffer };
}

export async function saveTemporarySelfie({ employeeCode, userId, attendanceDate, dataUrl }) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    throw createStorageError(
      'A valid captured selfie image (PNG, JPEG, or WebP) is required.',
      400,
    );
  }
  if (parsed.buffer.length > MAX_SELFIE_BYTES) {
    throw createStorageError('Selfie image exceeds the 4MB maximum size limit.', 413);
  }

  const client = await ensureCassandraSelfieTable();
  const selfieId = `selfie-${crypto.randomUUID()}`;
  const fileName = `${selfieId}.${parsed.ext}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SELFIE_TTL_SECONDS * 1000);

  try {
    await client.execute(
      `INSERT INTO attendance_selfies (
        selfie_id, employee_code, user_id, attendance_date, file_name, mime_type, image_data, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) USING TTL ?`,
      [
        selfieId,
        String(employeeCode),
        String(userId || ''),
        String(attendanceDate),
        fileName,
        parsed.mimeType,
        parsed.buffer,
        now,
        expiresAt,
        SELFIE_TTL_SECONDS,
      ],
      { prepare: true },
    );
  } catch {
    throw createStorageError(
      'Failed to store attendance selfie in Cassandra. Check-in was not recorded.',
      503,
    );
  }

  return {
    selfieId,
    fileName,
    expiresAt: expiresAt.toISOString(),
    storedInCassandra: true,
  };
}

export async function getTemporarySelfie(selfieId) {
  const cleanId = String(selfieId || '').trim();
  if (!cleanId || !/^selfie-[a-f0-9-]+$/i.test(cleanId)) {
    return { expired: true };
  }

  const client = await ensureCassandraSelfieTable();
  let res;
  try {
    res = await client.execute(
      `SELECT mime_type, image_data, expires_at FROM attendance_selfies WHERE selfie_id = ? LIMIT 1`,
      [cleanId],
      { prepare: true },
    );
  } catch {
    throw createStorageError('Selfie storage service (Cassandra) is currently unavailable.', 503);
  }

  if (!res.rowLength) {
    return { expired: true };
  }

  const row = res.first();
  const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return { expired: true };
  }

  if (!row.image_data) {
    return { expired: true };
  }

  const buffer = Buffer.isBuffer(row.image_data) ? row.image_data : Buffer.from(row.image_data);
  if (!buffer.length) {
    return { expired: true };
  }

  return {
    expired: false,
    mimeType: row.mime_type || 'image/jpeg',
    buffer,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  };
}

export async function deleteTemporarySelfie(selfieId) {
  const cleanId = String(selfieId || '').trim();
  if (!cleanId || !/^selfie-[a-f0-9-]+$/i.test(cleanId)) return false;
  try {
    const client = await ensureCassandraSelfieTable();
    await client.execute(
      `DELETE FROM attendance_selfies WHERE selfie_id = ?`,
      [cleanId],
      { prepare: true },
    );
    return true;
  } catch {
    return false;
  }
}

export function startSelfieCleanupWorker() {
  // Cassandra handles 24-hour selfie expiration automatically via USING TTL 86400.
  return null;
}
