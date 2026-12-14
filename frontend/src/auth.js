export const AUTH_EXPIRED_EVENT = 'hs:auth-expired';

const AUTH_STORAGE_KEYS = [
  'hs_user',
  'hs-access-token',
  'hs-user-email',
  'hs-user-role',
  'hs-user-level',
  'hs-user-team',
  'hs-user-programme-name',
  'hs-user-project-name',
  'hs-user-manager',
  'hs-user-lead',
];

const AUTH_FLOW_PATHS = [
  '/auth/login',
  '/auth/signup',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/complete-password-link',
];

export const getTokenExpiry = (token) => {
  try {
    const payload = String(token || '').split('.')[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const claims = JSON.parse(atob(padded));
    const expiresAt = Number(claims?.exp);
    return Number.isFinite(expiresAt) ? expiresAt * 1000 : null;
  } catch (error) {
    return null;
  }
};

export const isTokenExpired = (token) => {
  const expiresAt = getTokenExpiry(token);
  return expiresAt !== null && expiresAt <= Date.now();
};

export const clearAuthSession = () => {
  try {
    AUTH_STORAGE_KEYS.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key); // Remove legacy session auth values
    });
  } catch (error) {
    /* noop */
  }
};

export const emitAuthExpired = () => {
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
};

const isAuthFlowRequest = (url) => {
  const path = String(url).split('?')[0];
  return AUTH_FLOW_PATHS.some((authPath) => path.endsWith(authPath));
};

export async function apiFetch(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401 && !isAuthFlowRequest(url)) {
    emitAuthExpired();
  }
  return response;
}
