import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyOfficeGeofence, haversineMeters } from '../utils/officeGeofence.js';

const baseOfficeEnv = {
  OFFICE_LATITUDE: '21.1458',
  OFFICE_LONGITUDE: '79.0882',
  OFFICE_RADIUS_METERS: '100',
};

test('Office geofence verification enforces exact radius, boundary, and rejects invalid coordinates', () => {
  // Exact office location -> 0m
  const atOffice = verifyOfficeGeofence(21.1458, 79.0882, 'Present', baseOfficeEnv);
  assert.equal(atOffice.valid, true);
  assert.equal(atOffice.distanceMeters, 0);

  // ~90m north -> within 100m
  const within = verifyOfficeGeofence(21.14661, 79.0882, 'Present', baseOfficeEnv);
  assert.equal(within.valid, true);
  assert.ok(within.distanceMeters <= 100);

  // Boundary (~100m)
  const boundaryLat = 21.1458 + (100 / 6371000) * (180 / Math.PI);
  const exactDist = Math.round(haversineMeters(boundaryLat, 79.0882, 21.1458, 79.0882));
  assert.equal(exactDist, 100);
  const atBoundary = verifyOfficeGeofence(boundaryLat, 79.0882, 'Present', baseOfficeEnv);
  assert.equal(atBoundary.valid, true);

  // Outside (~250m)
  const outside = verifyOfficeGeofence(21.14805, 79.0882, 'Present', baseOfficeEnv);
  assert.equal(outside.valid, false);
  assert.ok(outside.distanceMeters > 100);

  // Missing office coordinates -> reject Office Check-In
  assert.equal(verifyOfficeGeofence(21.1458, 79.0882, 'Present', {}).valid, false);

  // Invalid / null / empty / out-of-range coordinates
  assert.equal(verifyOfficeGeofence(null, null, 'Present', baseOfficeEnv).valid, false);
  assert.equal(verifyOfficeGeofence('', '', 'Present', baseOfficeEnv).valid, false);
  assert.equal(verifyOfficeGeofence(95, 79.0882, 'Present', baseOfficeEnv).valid, false);
  assert.equal(verifyOfficeGeofence(21.1458, 190, 'Present', baseOfficeEnv).valid, false);
});

test('WFH check-in allows remote coordinates without office radius restriction', () => {
  const wfhFar = verifyOfficeGeofence(19.0760, 72.8777, 'WFH', baseOfficeEnv);
  assert.equal(wfhFar.valid, true);
});
