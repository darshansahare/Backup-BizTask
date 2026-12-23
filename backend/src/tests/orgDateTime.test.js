import test from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import {
  ORG_TIMEZONE,
  addDaysToDateStr,
  enumerateDateRange,
  formatPgDate,
  getWeekdayNumber,
  isPastDateInOrg,
  isValidDateString,
  isValidTimeString,
} from '../utils/orgDateTime.js';

test('Organization timezone is Asia/Kolkata', () => {
  assert.equal(ORG_TIMEZONE, 'Asia/Kolkata');
});

test('isValidDateString and isValidTimeString validate calendar & time inputs', () => {
  assert.equal(isValidDateString('2024-02-29'), true);
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('2026-04-31'), false);
  assert.equal(isValidDateString('2027-03-01'), true);
  assert.equal(isValidTimeString('09:45'), true);
  assert.equal(isValidTimeString('24:00'), false);
});

test('formatPgDate preserves local-midnight PostgreSQL DATE without UTC day shift', () => {
  const localMidnight = new Date(2026, 11, 18, 0, 0, 0);
  assert.equal(formatPgDate(localMidnight), '2026-12-18');
  assert.equal(formatPgDate('2027-01-05'), '2027-01-05');
});

test('enumerateDateRange handles year boundaries and addDaysToDateStr', () => {
  assert.deepEqual(enumerateDateRange('2026-12-30', '2027-01-02'), [
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ]);
  assert.equal(addDaysToDateStr('2026-12-31', 1), '2027-01-01');
  assert.equal(getWeekdayNumber('2026-12-18'), 5);
  assert.equal(isPastDateInOrg('2020-01-01'), true);
  assert.equal(isPastDateInOrg('2099-01-01'), false);
});
