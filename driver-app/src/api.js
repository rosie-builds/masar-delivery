const BASE_KEY = 'masar.base';
const TOKEN_KEY = 'masar.token';
const DRIVER_KEY = 'masar.driver';

export function getBase() {
  const stored = localStorage.getItem(BASE_KEY);
  if (stored) return stored.replace(/\/$/, '');
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    // served by the desktop app itself (http://<pc-ip>:7717/driver)
    if (!location.port || location.port !== '5174') return location.origin;
  }
  return '';
}
export function setBase(v) { localStorage.setItem(BASE_KEY, v.replace(/\/$/, '')); }
export function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
export function getDriver() { try { return JSON.parse(localStorage.getItem(DRIVER_KEY) || 'null'); } catch (e) { return null; } }
export function saveSession(token, driver) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(DRIVER_KEY, JSON.stringify(driver));
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(DRIVER_KEY);
}

async function req(path, opts = {}) {
  const base = getBase();
  const res = await fetch(base + path, {
    ...opts,
    headers: {
      'content-type': 'application/json',
      ...(getToken() ? { authorization: 'Bearer ' + getToken() } : {}),
      ...(opts.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.error || 'خطأ في الاتصال بالسيرفر');
  return data;
}

export const api = {
  health: () => req('/api/health'),
  login: (code, pin) => req('/api/driver/login', { method: 'POST', body: JSON.stringify({ code, pin }) }),
  orders: () => req('/api/driver/orders'),
  summary: () => req('/api/driver/summary'),
  setStatus: (id, status, extra = {}) => req(`/api/driver/orders/${id}/status`, { method: 'POST', body: JSON.stringify({ status, ...extra }) }),
  logout: () => req('/api/driver/logout', { method: 'POST' }).catch(() => {})
};
