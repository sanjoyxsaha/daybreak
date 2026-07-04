// Clock, greeting, weather, quick links, and search widgets.

import { loadSettings } from './store.js';

function el(id) {
  return document.getElementById(id);
}

// ---- clock ----

let clockTimer = null;

export function initClock() {
  const settings = loadSettings();
  const root = el('clock');
  clearInterval(clockTimer);
  root.hidden = !settings.widgets.clock;
  if (root.hidden) return;

  const { format24, showSeconds, showDate } = settings.clock;

  function tick() {
    const now = new Date();
    const opts = { hour: 'numeric', minute: '2-digit', hour12: !format24 };
    if (showSeconds) opts.second = '2-digit';
    let time = now.toLocaleTimeString(undefined, opts);
    if (!format24) time = time.replace(/\s?[AP]M$/i, ''); // keep it clean like Tabliss
    el('clock-time').textContent = time;
    el('clock-date').textContent = showDate
      ? now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
      : '';
  }

  tick();
  clockTimer = setInterval(tick, showSeconds ? 1000 : 5000);
}

// ---- greeting ----

export function initGreeting() {
  const settings = loadSettings();
  const root = el('greeting');
  root.hidden = !settings.widgets.greeting;
  if (root.hidden) return;

  const hour = new Date().getHours();
  let phase = 'Good evening';
  if (hour >= 5 && hour < 12) phase = 'Good morning';
  else if (hour >= 12 && hour < 17) phase = 'Good afternoon';
  root.textContent = settings.name ? `${phase}, ${settings.name}.` : `${phase}.`;
}

// ---- search ----

const ENGINES = {
  google: 'https://www.google.com/search?q=',
  bing: 'https://www.bing.com/search?q=',
  duckduckgo: 'https://duckduckgo.com/?q=',
};

let searchBound = false;

export function initSearch() {
  const settings = loadSettings();
  const root = el('search');
  root.hidden = !settings.widgets.search;
  if (root.hidden) return;

  if (!searchBound) {
    searchBound = true;
    root.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = el('search-input').value.trim();
      if (!q) return;
      const engine = ENGINES[loadSettings().search.engine] || ENGINES.google;
      window.location.href = engine + encodeURIComponent(q);
    });
  }
}

// ---- quick links ----

export function initLinks() {
  const settings = loadSettings();
  const root = el('links');
  root.hidden = !settings.widgets.links || settings.links.length === 0;
  root.textContent = '';
  if (root.hidden) return;

  for (const link of settings.links) {
    if (!link.url) continue;
    const a = document.createElement('a');
    a.href = link.url;
    let host = '';
    try {
      host = new URL(link.url).hostname;
    } catch { /* leave blank */ }
    if (host) {
      const img = document.createElement('img');
      img.src = `https://www.google.com/s2/favicons?domain=${host}&sz=64`;
      img.alt = '';
      a.appendChild(img);
    }
    a.appendChild(document.createTextNode(link.name || host || link.url));
    root.appendChild(a);
  }
}

// ---- weather ----

const WEATHER_CACHE_KEY = 'daybreak-weather';
const WEATHER_TTL_MS = 30 * 60 * 1000;

const WEATHER_CODES = [
  [[0], '☀️', 'Clear'],
  [[1, 2], '⛅', 'Partly cloudy'],
  [[3], '☁️', 'Overcast'],
  [[45, 48], '🌫️', 'Fog'],
  [[51, 53, 55, 56, 57], '🌦️', 'Drizzle'],
  [[61, 63, 65, 66, 67], '🌧️', 'Rain'],
  [[71, 73, 75, 77], '🌨️', 'Snow'],
  [[80, 81, 82], '🌧️', 'Showers'],
  [[85, 86], '🌨️', 'Snow showers'],
  [[95, 96, 99], '⛈️', 'Thunderstorm'],
];

function describeWeather(code) {
  for (const [codes, icon, label] of WEATHER_CODES) {
    if (codes.includes(code)) return { icon, label };
  }
  return { icon: '🌡️', label: '' };
}

async function geocodeCity(city) {
  const resp = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
  );
  const data = await resp.json();
  const hit = data.results?.[0];
  if (!hit) throw new Error(`City not found: ${city}`);
  return { lat: hit.latitude, lon: hit.longitude, label: hit.name };
}

function browserPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('no geolocation'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: null }),
      reject,
      { timeout: 6000, maximumAge: 3600_000 }
    );
  });
}

async function reverseLabel(lat, lon) {
  try {
    const resp = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
    );
    const data = await resp.json();
    return data.city || data.locality || '';
  } catch {
    return '';
  }
}

async function resolveLocation(settings) {
  const city = settings.weather.city.trim();
  if (city) return geocodeCity(city);
  try {
    const pos = await browserPosition();
    pos.label = await reverseLabel(pos.lat, pos.lon);
    return pos;
  } catch { /* fall through to IP lookup */ }
  const resp = await fetch('https://ipapi.co/json/');
  const data = await resp.json();
  if (!data.latitude) throw new Error('IP lookup failed');
  return { lat: data.latitude, lon: data.longitude, label: data.city || '' };
}

async function fetchWeather(settings) {
  const loc = await resolveLocation(settings);
  const unit = settings.weather.units === 'F' ? 'fahrenheit' : 'celsius';
  const resp = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
      `&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min` +
      `&temperature_unit=${unit}&timezone=auto&forecast_days=1`
  );
  const data = await resp.json();
  return {
    temp: Math.round(data.current.temperature_2m),
    code: data.current.weather_code,
    hi: Math.round(data.daily.temperature_2m_max[0]),
    lo: Math.round(data.daily.temperature_2m_min[0]),
    label: loc.label || '',
    units: settings.weather.units,
  };
}

function renderWeather(w) {
  const { icon, label } = describeWeather(w.code);
  const place = w.label ? ` · ${w.label}` : '';
  el('weather-display').textContent = `${icon} ${w.temp}°${w.units}${place}`;
  el('weather-display').title = `${label} · H ${w.hi}° / L ${w.lo}° — click to refresh`;
}

let weatherBound = false;

export async function initWeather(force = false) {
  const settings = loadSettings();
  const root = el('weather');
  root.hidden = !settings.widgets.weather;
  if (root.hidden) return;

  if (!weatherBound) {
    weatherBound = true;
    el('weather-display').addEventListener('click', () => initWeather(true));
  }

  const cacheId = `${settings.weather.city}|${settings.weather.units}`;
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY));
  } catch { /* ignore */ }

  if (!force && cached && cached.id === cacheId && Date.now() - cached.t < WEATHER_TTL_MS) {
    renderWeather(cached.data);
    return;
  }

  if (cached?.data && cached.id === cacheId) renderWeather(cached.data); // show stale while updating
  else el('weather-display').textContent = '…';

  try {
    const data = await fetchWeather(settings);
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ t: Date.now(), id: cacheId, data }));
    renderWeather(data);
  } catch {
    if (!(cached?.data && cached.id === cacheId)) {
      el('weather-display').textContent = '⚠️ weather unavailable';
      el('weather-display').title = 'Set a city in Settings → Weather, or check your connection';
    }
  }
}
