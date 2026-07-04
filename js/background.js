// Background: uploaded images (IndexedDB), Unsplash, or curated gradients.

import { loadSettings, getImages } from './store.js';

const GRADIENTS = [
  ['#0f2027', '#203a43', '#2c5364'],
  ['#232526', '#414345'],
  ['#1a2a6c', '#b21f1f', '#fdbb2d'],
  ['#355c7d', '#6c5b7b', '#c06c84'],
  ['#141e30', '#243b55'],
  ['#2c3e50', '#4ca1af'],
  ['#000428', '#004e92'],
  ['#3a1c71', '#d76d77', '#ffaf7b'],
  ['#0f0c29', '#302b63', '#24243e'],
  ['#134e5e', '#71b280'],
  ['#373b44', '#4286f4'],
  ['#1f1c2c', '#928dab'],
];

const UNSPLASH_CACHE_KEY = 'daybreak-unsplash';
let objectUrl = null;

function el(id) {
  return document.getElementById(id);
}

function setGradient() {
  const g = GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)];
  el('background').style.backgroundImage = `linear-gradient(135deg, ${g.join(', ')})`;
}

async function setUploads() {
  const images = await getImages();
  if (!images.length) {
    setGradient();
    return;
  }
  const pick = images[Math.floor(Math.random() * images.length)];
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(pick.blob);
  el('background').style.backgroundImage = `url("${objectUrl}")`;
}

async function fetchUnsplash(settings) {
  const { unsplashKey, unsplashQuery } = settings.background;
  const params = new URLSearchParams({ orientation: 'landscape' });
  if (unsplashQuery) params.set('query', unsplashQuery);
  const resp = await fetch(`https://api.unsplash.com/photos/random?${params}`, {
    headers: { Authorization: `Client-ID ${unsplashKey}` },
  });
  if (!resp.ok) throw new Error(`Unsplash ${resp.status}`);
  const photo = await resp.json();
  return {
    url: `${photo.urls.raw}&w=2400&q=80&fm=jpg&fit=max`,
    credit: photo.user?.name || 'Unsplash',
    creditUrl: `${photo.links?.html || 'https://unsplash.com'}?utm_source=daybreak&utm_medium=referral`,
  };
}

function showUnsplashImage(cached) {
  el('background').style.backgroundImage = `url("${cached.url}")`;
  const credit = el('bg-credit');
  credit.textContent = `Photo: ${cached.credit} / Unsplash`;
  credit.href = cached.creditUrl;
  credit.hidden = false;
}

async function setUnsplash(settings) {
  if (!settings.background.unsplashKey) {
    setGradient();
    return;
  }
  // Show the pre-fetched photo instantly, then fetch the next one for the next tab.
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(UNSPLASH_CACHE_KEY));
  } catch { /* ignore */ }

  if (cached?.url) {
    showUnsplashImage(cached);
  } else {
    setGradient();
  }

  try {
    const next = await fetchUnsplash(settings);
    localStorage.setItem(UNSPLASH_CACHE_KEY, JSON.stringify(next));
    if (!cached?.url) showUnsplashImage(next);
  } catch {
    // Offline or bad key: keep whatever is showing.
  }
}

export function initBackground() {
  const settings = loadSettings();
  el('overlay').style.opacity = settings.background.overlay / 100;
  el('bg-credit').hidden = true;

  switch (settings.background.mode) {
    case 'uploads':
      setUploads();
      break;
    case 'unsplash':
      setUnsplash(settings);
      break;
    default:
      setGradient();
  }
}
