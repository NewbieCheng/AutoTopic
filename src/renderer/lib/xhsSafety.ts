// @ts-nocheck
export const XHS_SAFETY_SETTINGS_KEY = 'autopic.xhsSafetySettings';
export const XHS_SAFETY_USAGE_KEY = 'autopic.xhsSafetyUsage';

export const DEFAULT_XHS_SAFETY_SETTINGS = {
  enabled: true,
  autoRouteAccounts: true,
  dailyLimit: 200,
  minIntervalMinutes: 3,
  maxIntervalMinutes: 5,
  singleRunLimit: 20
};

export function loadXhsSafetySettings() {
  try {
    return { ...DEFAULT_XHS_SAFETY_SETTINGS, ...(JSON.parse(localStorage.getItem(XHS_SAFETY_SETTINGS_KEY) || '{}') || {}) };
  } catch {
    return DEFAULT_XHS_SAFETY_SETTINGS;
  }
}

export function saveXhsSafetySettings(settings) {
  const next = { ...DEFAULT_XHS_SAFETY_SETTINGS, ...settings };
  localStorage.setItem(XHS_SAFETY_SETTINGS_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('autopic:xhsSafetySettingsChanged', { detail: next }));
  return next;
}

export function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function loadXhsSafetyUsage(accountId = 'default') {
  try {
    const usage = JSON.parse(localStorage.getItem(XHS_SAFETY_USAGE_KEY) || '{}') || {};
    return usage[`${todayKey()}:${accountId}`] || { collected: 0, lastRunAt: 0 };
  } catch {
    return { collected: 0, lastRunAt: 0 };
  }
}

export function saveXhsSafetyUsage(accountId = 'default', patch = {}) {
  const key = `${todayKey()}:${accountId}`;
  let usage = {};
  try {
    usage = JSON.parse(localStorage.getItem(XHS_SAFETY_USAGE_KEY) || '{}') || {};
  } catch {
    usage = {};
  }
  usage[key] = { ...(usage[key] || { collected: 0, lastRunAt: 0 }), ...patch };
  localStorage.setItem(XHS_SAFETY_USAGE_KEY, JSON.stringify(usage));
  return usage[key];
}
