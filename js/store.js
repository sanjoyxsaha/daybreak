// Settings persistence (localStorage) and uploaded-image storage (IndexedDB).

const SETTINGS_KEY = 'daybreak-settings';

export const DEFAULTS = {
  name: '',
  widgets: { clock: true, greeting: true, search: true, weather: true, quote: true, links: true },
  clock: { format24: false, showSeconds: false, showDate: true },
  weather: { city: '', units: 'C' },
  background: { mode: 'gradient', unsplashKey: '', unsplashQuery: 'nature', overlay: 35 },
  quotes: { source: 'api', daily: true, personal: [] },
  links: [
    { name: 'Gmail', url: 'https://mail.google.com' },
    { name: 'Calendar', url: 'https://calendar.google.com' },
    { name: 'YouTube', url: 'https://www.youtube.com' },
  ],
  search: { engine: 'google' },
};

function deepMerge(base, extra) {
  if (extra === null || typeof extra !== 'object' || Array.isArray(extra)) {
    return extra === undefined ? base : extra;
  }
  const out = { ...base };
  for (const key of Object.keys(extra)) {
    out[key] = key in base ? deepMerge(base[key], extra[key]) : extra[key];
  }
  return out;
}

let settings = null;

export function loadSettings() {
  if (!settings) {
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    } catch {
      stored = {};
    }
    settings = deepMerge(structuredClone(DEFAULTS), stored);
  }
  return settings;
}

export function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function resetSettings() {
  localStorage.clear();
  settings = structuredClone(DEFAULTS);
}

export function replaceSettings(obj) {
  settings = deepMerge(structuredClone(DEFAULTS), obj);
  saveSettings();
}

// ---- IndexedDB for uploaded background images ----

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('daybreak', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('images', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, mode) {
  return db.transaction('images', mode).objectStore('images');
}

export async function addImages(files) {
  const db = await openDb();
  const store = tx(db, 'readwrite');
  for (const file of files) {
    store.add({ name: file.name, blob: file });
  }
  return new Promise((resolve, reject) => {
    store.transaction.oncomplete = resolve;
    store.transaction.onerror = () => reject(store.transaction.error);
  });
}

export async function getImages() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = tx(db, 'readonly').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteImage(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = tx(db, 'readwrite').delete(id);
    req.onsuccess = resolve;
    req.onerror = () => reject(req.error);
  });
}
