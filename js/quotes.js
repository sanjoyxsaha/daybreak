// Quote widget: built-in APIs with fallback chain, personal list, or offline bundle.
// Daily mode caches one quote per calendar day.

import { loadSettings } from './store.js';
import { BUNDLED_QUOTES } from './quotes-data.js';

const QUOTE_CACHE_KEY = 'daybreak-quote';

function el(id) {
  return document.getElementById(id);
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Deterministic index for "one per day" from a local list, offset lets the
// "new quote" button step through the list without repeating.
function dailyIndex(length, offset = 0) {
  const key = todayKey();
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (hash + offset) % length;
}

async function fromDummyJson() {
  const resp = await fetch('https://dummyjson.com/quotes/random');
  const data = await resp.json();
  if (!data.quote) throw new Error('bad response');
  return { text: data.quote, author: data.author || 'Unknown' };
}

async function fromZenQuotes() {
  const resp = await fetch('https://zenquotes.io/api/random');
  const data = await resp.json();
  if (!data?.[0]?.q) throw new Error('bad response');
  return { text: data[0].q, author: data[0].a || 'Unknown' };
}

function fromList(list, offset) {
  if (!list.length) return null;
  const settings = loadSettings();
  const i = settings.quotes.daily
    ? dailyIndex(list.length, offset)
    : Math.floor(Math.random() * list.length);
  return list[i];
}

async function pickQuote(offset) {
  const settings = loadSettings();
  const source = settings.quotes.source;

  if (source === 'personal') {
    const q = fromList(settings.quotes.personal, offset);
    if (q) return q;
    // Empty personal list: fall back to the bundle so the widget never blanks.
    return fromList(BUNDLED_QUOTES, offset);
  }

  if (source === 'bundled') {
    return fromList(BUNDLED_QUOTES, offset);
  }

  // Built-in APIs with fallback chain, ending at the offline bundle.
  for (const fetcher of [fromDummyJson, fromZenQuotes]) {
    try {
      return await fetcher();
    } catch { /* try next source */ }
  }
  return fromList(BUNDLED_QUOTES, offset);
}

function render(q) {
  el('quote-text').textContent = `“${q.text}”`;
  el('quote-author').textContent = q.author ? `— ${q.author}` : '';
}

let quoteBound = false;
let dayOffset = 0;

export async function initQuote(forceNew = false) {
  const settings = loadSettings();
  const root = el('quote');
  root.hidden = !settings.widgets.quote;
  if (root.hidden) return;

  if (!quoteBound) {
    quoteBound = true;
    el('quote-next').addEventListener('click', () => {
      dayOffset += 1;
      initQuote(true);
    });
  }

  const cacheId = `${settings.quotes.source}|${todayKey()}`;

  if (settings.quotes.daily && !forceNew) {
    let cached = null;
    try {
      cached = JSON.parse(localStorage.getItem(QUOTE_CACHE_KEY));
    } catch { /* ignore */ }
    if (cached && cached.id === cacheId) {
      render(cached.quote);
      return;
    }
  }

  const quote = await pickQuote(dayOffset);
  if (!quote) return;
  render(quote);
  if (settings.quotes.daily) {
    localStorage.setItem(QUOTE_CACHE_KEY, JSON.stringify({ id: cacheId, quote }));
  }
}
