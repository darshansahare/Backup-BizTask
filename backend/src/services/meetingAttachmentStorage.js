import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ATTACHMENT_DIR = path.resolve(__dirname, '../../uploads/meeting-attachments');

export const MAX_MEETING_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_MEETING_ATTACHMENTS = 10;

const ALLOWED_EXTENSION_MIMES = new Map([
  ['.pdf', new Set(['application/pdf'])],
  ['.doc', new Set(['application/msword', 'application/octet-stream'])],
  [
    '.docx',
    new Set([
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream',
    ]),
  ],
  ['.xls', new Set(['application/vnd.ms-excel', 'application/octet-stream'])],
  [
    '.xlsx',
    new Set([
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/octet-stream',
    ]),
  ],
  ['.ppt', new Set(['application/vnd.ms-powerpoint', 'application/octet-stream'])],
  [
    '.pptx',
    new Set([
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/octet-stream',
    ]),
  ],
  ['.png', new Set(['image/png'])],
  ['.jpg', new Set(['image/jpeg', 'image/pjpeg'])],
  ['.jpeg', new Set(['image/jpeg', 'image/pjpeg'])],
]);

const CANONICAL_MIME_BY_EXT = new Map([
  ['.pdf', 'application/pdf'],
  ['.doc', 'application/msword'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xls', 'application/vnd.ms-excel'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['.ppt', 'application/vnd.ms-powerpoint'],
  ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
]);

function createValidationError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function resolveSafeAttachmentPath(storedKey) {
  const cleanKey = path.basename(String(storedKey || '').trim());
  if (!cleanKey || cleanKey !== String(storedKey || '').trim() || cleanKey.includes('..')) {
    throw createValidationError('Invalid attachment reference.', 400);
  }
  const resolved = path.resolve(ATTACHMENT_DIR, cleanKey);
  if (!resolved.startsWith(`${ATTACHMENT_DIR}${path.sep}`)) {
    throw createValidationError('Invalid attachment path.', 400);
  }
  return { cleanKey, resolved };
}

export function sanitizeOriginalFileName(rawName) {
  const base = path.basename(String(rawName || '').trim()).replace(/[\r\n\0]/g, '');
  return base.slice(0, 200) || 'attachment';
}

export function validateAttachmentUpload({ originalName, mimeType, size }) {
  const safeName = sanitizeOriginalFileName(originalName);
  const ext = path.extname(safeName).toLowerCase();
  const allowedMimes = ALLOWED_EXTENSION_MIMES.get(ext);
  if (!allowedMimes) {
    throw createValidationError(
      'Unsupported file type. Allowed formats: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, PNG, JPG, JPEG.',
      400,
    );
  }

  const normalizedMime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (normalizedMime && !allowedMimes.has(normalizedMime)) {
    throw createValidationError(
      `MIME type "${normalizedMime}" does not match allowed ${ext.toUpperCase()} format.`,
      400,
    );
  }

  if (!Number.isFinite(size) || size <= 0) {
    throw createValidationError('Attachment file cannot be empty.', 400);
  }
  if (size > MAX_MEETING_ATTACHMENT_BYTES) {
    throw createValidationError('Attachment exceeds the 10 MB maximum file size limit.', 413);
  }

  return {
    originalName: safeName,
    ext,
    mimeType:
      normalizedMime && normalizedMime !== 'application/octet-stream'
        ? normalizedMime
        : CANONICAL_MIME_BY_EXT.get(ext),
  };
}

export async function saveAttachmentFile({ originalName, mimeType, buffer }) {
  if (!Buffer.isBuffer(buffer)) {
    throw createValidationError('Invalid attachment payload.', 400);
  }
  const validated = validateAttachmentUpload({
    originalName,
    mimeType,
    size: buffer.length,
  });

  await fs.mkdir(ATTACHMENT_DIR, { recursive: true });
  const storedKey = `mtg-att-${crypto.randomUUID()}${validated.ext}`;
  const { resolved } = resolveSafeAttachmentPath(storedKey);
  await fs.writeFile(resolved, buffer);

  return {
    storedKey,
    originalName: validated.originalName,
    mimeType: validated.mimeType,
    fileSize: buffer.length,
  };
}

export async function readAttachmentFile(storedKey) {
  const { resolved } = resolveSafeAttachmentPath(storedKey);
  return fs.readFile(resolved);
}

export async function deleteAttachmentFile(storedKey) {
  try {
    const { resolved } = resolveSafeAttachmentPath(storedKey);
    await fs.unlink(resolved);
    return true;
  } catch {
    return false;
  }
}
