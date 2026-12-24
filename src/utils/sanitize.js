
export function sanitizeString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';

  const limit = Number.isFinite(maxLen) && maxLen >= 0
    ? Math.floor(maxLen)
    : 500;

  return value.trim().slice(0, limit);
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isSafeImageUrl(url) {
  if (!url) return true;

  if (typeof url !== 'string') return false;

  const value = url.trim();

  if (!value || /\s/.test(value)) return false;

  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }

  try {
    const parsed = new URL(value);

    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function escapeRegex(value) {
  return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isValidObjectId(id) {
  return /^[a-fA-F0-9]{24}$/.test(String(id ?? ''));
}
