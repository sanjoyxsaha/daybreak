// Settings panel: binds inputs to the settings object and live-refreshes widgets.

import {
  loadSettings, saveSettings, resetSettings, replaceSettings,
  addImages, getImages, deleteImage,
} from './store.js';
import { initBackground } from './background.js';
import { initClock, initGreeting, initWeather, initLinks, initSearch } from './widgets.js';
import { initQuote } from './quotes.js';

function el(id) {
  return document.getElementById(id);
}

function refreshAll() {
  initClock();
  initGreeting();
  initSearch();
  initLinks();
  initWeather();
  initQuote();
  initBackground();
}

// bind(elementId, get value from settings, apply value to settings, refresh fn)
function bindText(id, get, set, refresh) {
  const input = el(id);
  input.value = get();
  input.addEventListener('change', () => {
    set(input.value);
    saveSettings();
    refresh();
  });
}

function bindCheck(id, get, set, refresh) {
  const input = el(id);
  input.checked = get();
  input.addEventListener('change', () => {
    set(input.checked);
    saveSettings();
    refresh();
  });
}

// ---- background sub-panels ----

function updateBgSubPanels(mode) {
  el('bg-uploads-opts').hidden = mode !== 'uploads';
  el('bg-unsplash-opts').hidden = mode !== 'unsplash';
}

async function renderThumbs() {
  const container = el('bg-thumbs');
  container.textContent = '';
  const images = await getImages();
  for (const image of images) {
    const div = document.createElement('div');
    div.className = 'thumb';
    const img = document.createElement('img');
    img.src = URL.createObjectURL(image.blob);
    const del = document.createElement('button');
    del.textContent = '×';
    del.title = `Remove ${image.name}`;
    del.addEventListener('click', async () => {
      await deleteImage(image.id);
      renderThumbs();
      initBackground();
    });
    div.append(img, del);
    container.appendChild(div);
  }
}

// ---- personal quotes ----

function parsePersonalQuotes(raw) {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [text, author = ''] = line.split('|').map((s) => s.trim());
      return { text, author };
    })
    .filter((q) => q.text);
}

function personalQuotesToText(list) {
  return list.map((q) => (q.author ? `${q.text} | ${q.author}` : q.text)).join('\n');
}

// ---- quick links editor ----

function renderLinksEditor() {
  const settings = loadSettings();
  const container = el('links-editor');
  container.textContent = '';

  settings.links.forEach((link, i) => {
    const row = document.createElement('div');
    row.className = 'link-row';

    const name = document.createElement('input');
    name.className = 'link-name';
    name.placeholder = 'Name';
    name.value = link.name;

    const url = document.createElement('input');
    url.className = 'link-url';
    url.placeholder = 'https://…';
    url.value = link.url;

    const save = () => {
      settings.links[i] = { name: name.value.trim(), url: url.value.trim() };
      saveSettings();
      initLinks();
    };
    name.addEventListener('change', save);
    url.addEventListener('change', save);

    const del = document.createElement('button');
    del.textContent = '×';
    del.title = 'Remove link';
    del.addEventListener('click', () => {
      settings.links.splice(i, 1);
      saveSettings();
      renderLinksEditor();
      initLinks();
    });

    row.append(name, url, del);
    container.appendChild(row);
  });
}

// ---- panel ----

export function initSettingsPanel() {
  const settings = loadSettings();
  const panel = el('settings-panel');

  if (window.location.hash === '#settings') panel.classList.add('open');
  el('settings-toggle').addEventListener('click', () => panel.classList.toggle('open'));
  el('settings-close').addEventListener('click', () => panel.classList.remove('open'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') panel.classList.remove('open');
  });

  // General
  bindText('set-name', () => settings.name, (v) => { settings.name = v.trim(); }, initGreeting);
  const widgetRefresh = {
    clock: initClock, greeting: initGreeting, search: initSearch,
    weather: initWeather, quote: initQuote, links: initLinks,
  };
  for (const [key, refresh] of Object.entries(widgetRefresh)) {
    bindCheck(`set-w-${key}`, () => settings.widgets[key], (v) => { settings.widgets[key] = v; }, refresh);
  }

  // Clock
  bindCheck('set-clock-24h', () => settings.clock.format24, (v) => { settings.clock.format24 = v; }, initClock);
  bindCheck('set-clock-seconds', () => settings.clock.showSeconds, (v) => { settings.clock.showSeconds = v; }, initClock);
  bindCheck('set-clock-date', () => settings.clock.showDate, (v) => { settings.clock.showDate = v; }, initClock);

  // Background
  const bgMode = el('set-bg-mode');
  bgMode.value = settings.background.mode;
  updateBgSubPanels(settings.background.mode);
  bgMode.addEventListener('change', () => {
    settings.background.mode = bgMode.value;
    saveSettings();
    updateBgSubPanels(bgMode.value);
    initBackground();
  });

  el('set-bg-files').addEventListener('change', async (e) => {
    if (!e.target.files.length) return;
    await addImages(e.target.files);
    e.target.value = '';
    renderThumbs();
    initBackground();
  });
  renderThumbs();

  bindText('set-unsplash-key', () => settings.background.unsplashKey,
    (v) => { settings.background.unsplashKey = v.trim(); localStorage.removeItem('daybreak-unsplash'); }, initBackground);
  bindText('set-unsplash-query', () => settings.background.unsplashQuery,
    (v) => { settings.background.unsplashQuery = v.trim(); localStorage.removeItem('daybreak-unsplash'); }, initBackground);

  const overlay = el('set-overlay');
  const overlayVal = el('set-overlay-val');
  overlay.value = settings.background.overlay;
  overlayVal.textContent = `${settings.background.overlay}%`;
  overlay.addEventListener('input', () => {
    settings.background.overlay = Number(overlay.value);
    overlayVal.textContent = `${overlay.value}%`;
    document.getElementById('overlay').style.opacity = overlay.value / 100;
    saveSettings();
  });

  // Weather
  bindText('set-weather-city', () => settings.weather.city,
    (v) => { settings.weather.city = v.trim(); }, () => initWeather(true));
  const units = el('set-weather-units');
  units.value = settings.weather.units;
  units.addEventListener('change', () => {
    settings.weather.units = units.value;
    saveSettings();
    initWeather(true);
  });

  // Quotes
  const quoteSource = el('set-quote-source');
  quoteSource.value = settings.quotes.source;
  el('quote-personal-opts').hidden = settings.quotes.source !== 'personal';
  quoteSource.addEventListener('change', () => {
    settings.quotes.source = quoteSource.value;
    el('quote-personal-opts').hidden = quoteSource.value !== 'personal';
    saveSettings();
    localStorage.removeItem('daybreak-quote');
    initQuote(true);
  });

  bindCheck('set-quote-daily', () => settings.quotes.daily,
    (v) => { settings.quotes.daily = v; }, () => initQuote());

  const personal = el('set-quote-personal');
  const personalCount = el('quote-personal-count');
  personal.value = personalQuotesToText(settings.quotes.personal);
  personalCount.textContent = `${settings.quotes.personal.length} quote(s) saved.`;
  personal.addEventListener('change', () => {
    settings.quotes.personal = parsePersonalQuotes(personal.value);
    personalCount.textContent = `${settings.quotes.personal.length} quote(s) saved.`;
    saveSettings();
    localStorage.removeItem('daybreak-quote');
    initQuote(true);
  });

  // Quick links
  renderLinksEditor();
  el('links-add').addEventListener('click', () => {
    settings.links.push({ name: '', url: '' });
    saveSettings();
    renderLinksEditor();
  });

  // Search
  const engine = el('set-search-engine');
  engine.value = settings.search.engine;
  engine.addEventListener('change', () => {
    settings.search.engine = engine.value;
    saveSettings();
  });

  // Backup
  el('settings-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'daybreak-settings.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  el('settings-import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      replaceSettings(JSON.parse(await file.text()));
      window.location.reload();
    } catch {
      alert('Could not read that file — it must be a daybreak-settings.json export.');
    }
  });

  el('settings-reset').addEventListener('click', () => {
    if (!confirm('Reset all Daybreak settings to defaults? Uploaded images are kept.')) return;
    resetSettings();
    window.location.reload();
  });

  return refreshAll;
}
