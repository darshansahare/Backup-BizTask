export const ORG_TIMEZONE =
  process.env.ORGANIZATION_TIMEZONE || process.env.ATTENDANCE_TIMEZONE || 'Asia/Kolkata';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_24_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidDateString(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function isValidTimeString(value) {
  if (typeof value !== 'string') return false;
  return TIME_24_RE.test(value.trim());
}

/**
 * Format an instant (Date / ISO string) into YYYY-MM-DD in ORG_TIMEZONE.
 */
export function getOrgDateFromTimestamp(date = new Date(), timeZone = ORG_TIMEZONE) {
  const dt = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

/**
 * Format a PostgreSQL DATE (which node-postgres returns as local-midnight Date)
 * or a YYYY-MM-DD string safely without UTC-shifting.
 */
export function formatPgDate(value) {
  if (!value) return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(value).trim();
  if (DATE_RE.test(str.slice(0, 10))) return str.slice(0, 10);
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return getOrgDateFromTimestamp(parsed);
}

/**
 * Get current organization date YYYY-MM-DD.
 */
export function getOrgToday(timeZone = ORG_TIMEZONE) {
  return getOrgDateFromTimestamp(new Date(), timeZone);
}

/**
 * Get current organization time HH:MM (24-hour).
 */
export function getOrgNowTime(timeZone = ORG_TIMEZONE) {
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

/**
 * Get current organization timestamp parts { timezone, date, time, serverUtcIso }.
 */
export function getOrgClock(timeZone = ORG_TIMEZONE) {
  const now = new Date();
  return {
    timezone: timeZone,
    date: getOrgDateFromTimestamp(now, timeZone),
    time: getOrgNowTime(timeZone),
    serverUtcIso: now.toISOString(),
  };
}

/**
 * Normalize 12-hour ("02:30 PM") or 24-hour ("14:30") time string to "HH:MM".
 */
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

export function compareDates(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function isPastDateInOrg(dateStr, timeZone = ORG_TIMEZONE) {
  if (!isValidDateString(dateStr)) return false;
  return dateStr < getOrgToday(timeZone);
}

export function isPastDateTimeInOrg(dateStr, timeStr, timeZone = ORG_TIMEZONE) {
  if (!isValidDateString(dateStr)) return false;
  const today = getOrgToday(timeZone);
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const normalized = normalizeTimeTo24h(timeStr);
  if (!normalized) return false;
  return normalized <= getOrgNowTime(timeZone);
}

export function addDaysToDateStr(dateStr, days) {
  if (!isValidDateString(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + Number(days || 0)));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getWeekdayNumber(dateStr) {
  if (!isValidDateString(dateStr)) return -1;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

export function enumerateDateRange(startDate, endDate) {
  if (!isValidDateString(startDate) || !isValidDateString(endDate) || startDate > endDate) {
    return [];
  }
  const dates = [];
  let cursor = startDate;
  while (cursor <= endDate && dates.length <= 400) {
    dates.push(cursor);
    cursor = addDaysToDateStr(cursor, 1);
  }
  return dates;
}

export function getMonthBounds(year, month1Based) {
  const y = Number(year);
  const m = Number(month1Based);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(daysInMonth).padStart(2, '0')}`,
    daysInMonth,
  };
}
