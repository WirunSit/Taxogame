export interface Settings { sound: boolean; tts: boolean; sens: number; low: boolean }
const KEY = 'pq_settings';
export const settings: Settings = Object.assign({ sound: true, tts: true, sens: 1, low: false }, (() => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
})());
export function saveSettings() { localStorage.setItem(KEY, JSON.stringify(settings)); }
