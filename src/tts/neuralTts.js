/**
 * Free Hindi + Indian-English TTS service using Google Translate's public TTS endpoint
 * with chunking (<= 180 chars), in-memory LRU caching, and request deduplication.
 * No API key required.
 */
const MAX_CACHE_ENTRIES = 160;
const FETCH_TIMEOUT_MS = 5500;

const audioCache = new Map();
const inFlight = new Map();

function normalizeLang(lang = 'hi-IN') {
  const lower = String(lang || 'hi-IN').toLowerCase();
  if (lower.startsWith('hi')) return 'hi';
  if (lower.startsWith('en-in')) return 'en-IN';
  return 'en-IN';
}

function splitTextChunks(text, maxLen = 180) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks = [];
  let remaining = clean;
  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf(' ', maxLen);
    if (splitIdx <= 0) splitIdx = maxLen;
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function setCached(key, buffer) {
  if (audioCache.has(key)) audioCache.delete(key);
  audioCache.set(key, buffer);
  if (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    audioCache.delete(oldestKey);
  }
}

async function fetchChunkMp3(chunkText, tl) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const url =
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob` +
      `&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunkText)}`;

    const resp = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      signal: controller.signal,
    });

    if (!resp.ok) {
      throw new Error(`TTS HTTP ${resp.status}`);
    }
    const arrBuf = await resp.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    if (buf.length < 100) {
      throw new Error('Empty audio buffer');
    }
    return buf;
  } finally {
    clearTimeout(tid);
  }
}

async function synthesizeSpeech({ text, lang = 'hi-IN' }) {
  const chunks = splitTextChunks(text, 180);
  if (chunks.length === 0) {
    throw new Error('Text is required.');
  }

  const tl = normalizeLang(lang);
  const cacheKey = `${tl}|${chunks.join(' ')}`;

  if (audioCache.has(cacheKey)) {
    const cached = audioCache.get(cacheKey);
    audioCache.delete(cacheKey);
    audioCache.set(cacheKey, cached);
    return cached;
  }

  if (inFlight.has(cacheKey)) {
    return inFlight.get(cacheKey);
  }

  const promise = (async () => {
    const buffers = [];
    for (const chunk of chunks) {
      buffers.push(await fetchChunkMp3(chunk, tl));
    }
    const combined = Buffer.concat(buffers);
    setCached(cacheKey, combined);
    return combined;
  })();

  inFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(cacheKey);
  }
}

module.exports = {
  synthesizeSpeech,
  normalizeLang,
  splitTextChunks,
};
