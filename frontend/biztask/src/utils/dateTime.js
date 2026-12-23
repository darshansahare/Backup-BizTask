export const ORG_TIMEZONE = 'Asia/Kolkata';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateStr(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_RE.exec(value.trim());
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
}

export function getTodayDateStr(timeZone = ORG_TIMEZONE) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getCurrentTimeHHMM(timeZone = ORG_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hour}:${minute}`;
}

export function getCurrentYearMonth(timeZone = ORG_TIMEZONE) {
  const [year, month] = getTodayDateStr(timeZone).split('-').map(Number);
  return { year, monthIndex: month - 1, month };
}

export function addDaysToDateStr(dateStr, days) {
  if (!isValidDateStr(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + Number(days || 0)));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function normalizeTimeTo24h(timeStr) {
  if (!timeStr) return '';
  const raw = String(timeStr).trim();
  const m24 = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(raw);
  if (m24) {
    const h = Number(m24[1]);
    const m = Number(m24[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return '';
  }
  const m12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(raw);
  if (!m12) return '';
  let h = Number(m12[1]);
  const m = Number(m12[2]);
  const period = m12[3].toUpperCase();
  if (h < 1 || h > 12 || m < 0 || m > 59) return '';
  if (period === 'PM' && h !== 12) h += 12;
  if (period === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isPastDate(dateStr, timeZone = ORG_TIMEZONE) {
  if (!isValidDateStr(dateStr)) return false;
  return dateStr < getTodayDateStr(timeZone);
}

export function isPastDateTime(dateStr, timeStr, timeZone = ORG_TIMEZONE) {
  if (!isValidDateStr(dateStr)) return false;
  const today = getTodayDateStr(timeZone);
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const normalized = normalizeTimeTo24h(timeStr);
  if (!normalized) return false;
  return normalized <= getCurrentTimeHHMM(timeZone);
}

export function getMonthRange(baseDateStr = getTodayDateStr()) {
  const [y, m] = baseDateStr.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(daysInMonth).padStart(2, '0')}`,
  };
}

export function getWeekRange(baseDateStr = getTodayDateStr()) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dow = utc.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  const startDate = addDaysToDateStr(baseDateStr, diffToMonday);
  const endDate = addDaysToDateStr(startDate, 6);
  return { startDate, endDate };
}

export function formatDisplayDate(dateStr, options = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!isValidDateStr(dateStr)) return dateStr || '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    ...options,
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatTimestampInOrg(isoTimestamp, timeZone = ORG_TIMEZONE) {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}
