import net from 'node:net';

const normalizeIp = (raw = '') => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice(7);
  }
  if (trimmed === '::1') {
    return '127.0.0.1';
  }
  return trimmed;
};

const ipv4ToInt = (ip) => {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
};

const matchIpv4Cidr = (ip, cidr) => {
  const [rangeIp, prefixStr] = cidr.split('/');
  const prefix = Number(prefixStr);
  if (!rangeIp || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  const ipInt = ipv4ToInt(ip);
  const rangeInt = ipv4ToInt(normalizeIp(rangeIp));
  if (ipInt === null || rangeInt === null) return false;
  if (prefix === 0) return true;
  const mask = (~((1 << (32 - prefix)) - 1)) >>> 0;
  return (ipInt & mask) === (rangeInt & mask);
};

export const isIpInCidr = (clientIp, cidr) => {
  const normalizedIp = normalizeIp(clientIp);
  const trimmedCidr = String(cidr || '').trim();
  if (!normalizedIp || !trimmedCidr.includes('/')) return false;

  if (net.isIPv4(normalizedIp)) {
    return matchIpv4Cidr(normalizedIp, trimmedCidr);
  }

  // Fallback exact prefix check for IPv6 CIDRs if /128
  const [rangeIp, prefixStr] = trimmedCidr.split('/');
  if (net.isIPv6(normalizedIp) && net.isIPv6(rangeIp) && Number(prefixStr) === 128) {
    return normalizedIp.toLowerCase() === rangeIp.toLowerCase();
  }
  return false;
};

export const parseListEnv = (value = '') =>
  String(value || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

/**
 * Resolve the client IP from Express `req.ip` (which respects `app.set('trust proxy', ...)`).
 * Never trusts arbitrary unconfigured `x-forwarded-for` headers directly.
 */
export const getTrustedClientIp = (req) => {
  const raw = req?.ip || req?.socket?.remoteAddress || '';
  return normalizeIp(raw);
};

/**
 * Validate whether an Office Check-In request originates from an authorized office public IP or CIDR.
 * WFH check-ins bypass office network restrictions.
 */
export const verifyOfficeNetworkRequest = (req, workMode, env = process.env) => {
  const clientIp = getTrustedClientIp(req);

  if (workMode === 'WFH') {
    return {
      verified: true,
      ip: clientIp,
      note: 'Remote WFH network session recorded by server.',
    };
  }

  const enabled = String(env.OFFICE_NETWORK_VALIDATION_ENABLED ?? 'true').toLowerCase() !== 'false';
  if (!enabled) {
    return {
      verified: true,
      ip: clientIp,
      note: `Office network validation disabled (${clientIp || 'unknown IP'}).`,
    };
  }

  const allowedIps = [
    ...parseListEnv(env.OFFICE_WIFI_PUBLIC_IPS),
    ...parseListEnv(env.OFFICE_TRUSTED_IPS),
  ].map(normalizeIp);
  const allowedCidrs = parseListEnv(env.OFFICE_WIFI_ALLOWED_CIDRS);

  if (allowedIps.length === 0 && allowedCidrs.length === 0) {
    return {
      verified: false,
      ip: clientIp,
      note: 'Office network validation is enabled, but no authorized office IP or CIDR range is configured.',
    };
  }

  if (!clientIp) {
    return {
      verified: false,
      ip: '',
      note: 'You are not connected to the authorized office network. Please connect to the office network to check in.',
    };
  }

  const ipMatched = allowedIps.some((allowed) => allowed === clientIp);
  const cidrMatched = allowedCidrs.some((cidr) => isIpInCidr(clientIp, cidr));

  if (ipMatched || cidrMatched) {
    return {
      verified: true,
      ip: clientIp,
      note: 'Connected to authorized office network.',
    };
  }

  return {
    verified: false,
    ip: clientIp,
    note: 'You are not connected to the authorized office network. Please connect to the office network to check in.',
  };
};
