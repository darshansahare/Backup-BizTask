import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectCassandra, getCassandraClient, isCassandraConfigured } from '../config/cassandra.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SELFIE_DIR = path.resolve(__dirname, '../../uploads/attendance-selfies');
const SELFIE_TTL_SECONDS = 86400; // 24 hours
const CLEANUP_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

let cassandraTableReady = false;
let cleanupTimer = null;

async function ensureSelfieDir() {
  await fs.mkdir(SELFIE_DIR, { recursive: true });
}

async function ensureCassandraSelfieTable() {
  if (!isCassandraConfigured()) return null;
  const client = getCassandraClient() || (await connectCassandra());
  if (!cassandraTableReady) {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS attendance_selfies (
        selfie_id text PRIMARY KEY,
        employee_code text,
        user_id text,
        attendance_date text,
        file_name text,
        mime_type text,
        created_at timestamp,
        expires_at timestamp
      ) WITH default_time_to_live = 86400
    `);
    cassandraTableReady = true;
  }
  return client;
}

function parseDataUrl(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    String(dataUrl || '').trim(),
  );
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  return { mimeType, ext, buffer };
}

export async function saveTemporarySelfie({ employeeCode, userId, attendanceDate, dataUrl }) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    throw new Error('A valid captured selfie image (PNG, JPEG, or WebP) is required.');
  }
  if (parsed.buffer.length > 4 * 1024 * 1024) {
    throw new Error('Selfie image exceeds 4MB limit.');
  }

  await ensureSelfieDir();
  const selfieId = `selfie-${crypto.randomUUID()}`;
  const fileName = `${selfieId}.${parsed.ext}`;
  const filePath = path.join(SELFIE_DIR, fileName);

  await fs.writeFile(filePath, parsed.buffer);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + SELFIE_TTL_SECONDS * 1000);
  let storedInCassandra = false;

  if (isCassandraConfigured()) {
    try {
      const client = await ensureCassandraSelfieTable();
      if (client) {
        await client.execute(
          `INSERT INTO attendance_selfies (
            selfie_id, employee_code, user_id, attendance_date, file_name, mime_type, created_at, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?) USING TTL ?`,
          [
            selfieId,
            String(employeeCode),
            String(userId || ''),
            String(attendanceDate),
            fileName,
            parsed.mimeType,
            now,
            expiresAt,
            SELFIE_TTL_SECONDS,
          ],
          { prepare: true },
        );
        storedInCassandra = true;
      }
    } catch (error) {
      console.error('Cassandra selfie metadata insert failed (file saved locally for 24h cleanup):', error.message);
    }
  }

  return {
    selfieId,
    fileName,
    expiresAt: expiresAt.toISOString(),
    storedInCassandra,
  };
}

export async function cleanupExpiredSelfieFiles() {
  try {
    await ensureSelfieDir();
    const files = await fs.readdir(SELFIE_DIR);
    const cutoffMs = Date.now() - SELFIE_TTL_SECONDS * 1000;
    let deletedCount = 0;

    for (const file of files) {
      const filePath = path.join(SELFIE_DIR, file);
      try {
        const stats = await fs.stat(filePath);
        if (stats.isFile() && stats.mtimeMs < cutoffMs) {
          await fs.unlink(filePath);
          deletedCount += 1;
        }
      } catch {
        // Ignore transient file access errors
      }
    }

    return deletedCount;
  } catch (error) {
    console.error('Selfie cleanup error:', error.message);
    return 0;
  }
}

export async function getTemporarySelfie(selfieId) {
  const cleanId = String(selfieId || '').trim();
  if (!cleanId || !/^selfie-[a-f0-9-]+$/i.test(cleanId)) {
    return { expired: true };
  }

  let fileName = null;
  let mimeType = null;
  let expiresAt = null;

  if (isCassandraConfigured()) {
    try {
      const client = await ensureCassandraSelfieTable();
      if (client) {
        const res = await client.execute(
          `SELECT file_name, mime_type, expires_at FROM attendance_selfies WHERE selfie_id = ? LIMIT 1`,
          [cleanId],
          { prepare: true },
        );
        if (!res.rowLength) {
          // Expired in Cassandra via 24h TTL
          await ensureSelfieDir();
          for (const ext of ['png', 'jpg', 'webp']) {
            await fs.unlink(path.join(SELFIE_DIR, `${cleanId}.${ext}`)).catch(() => {});
          }
          return { expired: true };
        }
        const row = res.first();
        fileName = row.file_name;
        mimeType = row.mime_type;
        expiresAt = row.expires_at ? new Date(row.expires_at) : null;
        if (expiresAt && expiresAt.getTime() <= Date.now()) {
          return { expired: true };
        }
      }
    } catch (error) {
      console.error('Cassandra selfie lookup failed:', error.message);
    }
  }

  await ensureSelfieDir();
  const candidates = fileName
    ? [{ file: fileName, mime: mimeType || 'image/png' }]
    : [
        { file: `${cleanId}.png`, mime: 'image/png' },
        { file: `${cleanId}.jpg`, mime: 'image/jpeg' },
        { file: `${cleanId}.webp`, mime: 'image/webp' },
      ];

  const cutoffMs = Date.now() - SELFIE_TTL_SECONDS * 1000;
  for (const candidate of candidates) {
    const filePath = path.join(SELFIE_DIR, candidate.file);
    try {
      const stats = await fs.stat(filePath);
      if (stats.mtimeMs < cutoffMs) {
        await fs.unlink(filePath).catch(() => {});
        return { expired: true };
      }
      const buffer = await fs.readFile(filePath);
      return {
        expired: false,
        mimeType: candidate.mime,
        buffer,
        expiresAt: expiresAt ? expiresAt.toISOString() : new Date(stats.mtimeMs + SELFIE_TTL_SECONDS * 1000).toISOString(),
      };
    } catch {
      // Try next extension
    }
  }

  return { expired: true };
}

export function startSelfieCleanupWorker() {
  cleanupExpiredSelfieFiles().catch(() => {});
  if (cleanupTimer) return cleanupTimer;
  cleanupTimer = setInterval(() => {
    cleanupExpiredSelfieFiles().catch(() => {});
  }, CLEANUP_INTERVAL_MS);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
  return cleanupTimer;
}
