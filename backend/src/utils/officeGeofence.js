export const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const parseCoordinate = (raw) => {
  if (raw === null || raw === undefined || raw === '') return NaN;
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
};

export const isValidCoordinatePair = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

/**
 * Validate GPS coordinates and office geofence radius using the Haversine formula.
 * Strictly requires configured office coordinates and <= radius for Office Check-In (`Present`).
 */
export const verifyOfficeGeofence = (rawLat, rawLng, workMode, env = process.env) => {
  const lat = parseCoordinate(rawLat);
  const lng = parseCoordinate(rawLng);

  if (!isValidCoordinatePair(lat, lng)) {
    return {
      valid: false,
      verified: false,
      distanceMeters: null,
      reason: 'Unable to verify your current location. Please enable location services and try again.',
    };
  }

  const officeLat = parseCoordinate(env.OFFICE_LATITUDE ?? env.OFFICE_LAT);
  const officeLng = parseCoordinate(env.OFFICE_LONGITUDE ?? env.OFFICE_LNG);
  const parsedRadius = parseCoordinate(env.OFFICE_RADIUS_METERS ?? env.OFFICE_GEOFENCE_RADIUS_METERS ?? 100);
  const radius = Number.isFinite(parsedRadius) && parsedRadius > 0 ? parsedRadius : 100;

  if (workMode === 'WFH') {
    const distanceMeters = isValidCoordinatePair(officeLat, officeLng)
      ? Math.round(haversineMeters(lat, lng, officeLat, officeLng))
      : null;
    return {
      valid: true,
      verified: true,
      distanceMeters,
      reason: 'WFH location recorded.',
    };
  }

  if (!isValidCoordinatePair(officeLat, officeLng)) {
    return {
      valid: false,
      verified: false,
      distanceMeters: null,
      reason: 'Office location coordinates are not configured. Contact your administrator.',
    };
  }

  const distanceMeters = Math.round(haversineMeters(lat, lng, officeLat, officeLng));
  if (distanceMeters > radius) {
    return {
      valid: false,
      verified: false,
      distanceMeters,
      reason: 'You are outside the permitted office radius. Please move within the registered office location to check in.',
    };
  }

  return {
    valid: true,
    verified: true,
    distanceMeters,
    reason: 'Within office radius.',
  };
};
