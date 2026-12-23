import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ORG_TIMEZONE,
  addDaysToDateStr,
  formatDisplayDate,
  getMonthRange,
  getWeekRange,
  isValidDateStr,
  normalizeTimeTo24h,
} from './dateTime.js';

test('ORG_TIMEZONE defaults to Asia/Kolkata', () => {
  assert.equal(ORG_TIMEZONE, 'Asia/Kolkata');
});

test('isValidDateStr validates calendar dates and leap years', () => {
  assert.equal(isValidDateStr('2024-02-29'), true);
  assert.equal(isValidDateStr('2026-02-29'), false);
  assert.equal(isValidDateStr('2026-04-31'), false);
  assert.equal(isValidDateStr('2027-01-15'), true);
  assert.equal(isValidDateStr('invalid'), false);
});

test('addDaysToDateStr crosses month and year boundaries accurately', () => {
  assert.equal(addDaysToDateStr('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToDateStr('2024-02-28', 1), '2024-02-29');
  assert.equal(addDaysToDateStr('2026-02-28', 1), '2026-03-01');
});

test('normalizeTimeTo24h converts 12h and 24h formats', () => {
  assert.equal(normalizeTimeTo24h('02:30 PM'), '14:30');
  assert.equal(normalizeTimeTo24h('12:00 AM'), '00:00');
  assert.equal(normalizeTimeTo24h('09:45'), '09:45');
  assert.equal(normalizeTimeTo24h('25:00'), '');
});

test('getMonthRange and getWeekRange compute dynamic bounds', () => {
  assert.deepEqual(getMonthRange('2024-02-10'), {
    startDate: '2024-02-01',
    endDate: '2024-02-29',
  });
  assert.deepEqual(getWeekRange('2026-12-23'), {
    startDate: '2026-12-21',
    endDate: '2026-12-27',
  });
  assert.match(formatDisplayDate('2026-12-23'), /2026/);
});
