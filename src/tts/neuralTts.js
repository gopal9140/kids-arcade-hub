/**
 * Free Hindi + Indian-English Female Neural TTS service powered by Microsoft Edge
 * Neural voices (hi-IN-SwaraNeural & en-IN-NeerjaNeural), LRU caching, and
 * request deduplication. If Edge TTS fails, the caller handles a female-only fallback.
 */
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const MAX_CACHE_ENTRIES = 160;
const EDGE_CONNECT_TIMEOUT_MS = 6500;
const EDGE_SYNTH_TIMEOUT_MS = 12000;

const FEMALE_VOICE_BY_LANG = {
  hi: 'hi-IN-SwaraNeural',
  'en-IN': 'en-IN-NeerjaNeural',
};

const VOICE_PROSODY = {
  rate: '+0%',
  pitch: '+0Hz',
  volume: '+12%',
};

const audioCache = new Map();
const inFlight = new Map();

function normalizeLang(lang = 'hi-IN') {
  const lower = String(lang || 'hi-IN').toLowerCase();
  if (lower.startsWith('hi')) return 'hi';
  if (lower.startsWith('en-in')) return 'en-IN';
  return 'en-IN';
}

function cleanTextForTts(text) {
  const normalized = String(text || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[<>]/g, ' ')
    .trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(normalized);
  return normalized.replace(/\s*&\s*/g, hasDevanagari ? ' और ' : ' and ');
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

async function synthesizeWithEdgeFemale(text, tl) {
  const voice = FEMALE_VOICE_BY_LANG[tl] || FEMALE_VOICE_BY_LANG.hi;
  const formattedText = cleanTextForTts(text);
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: EDGE_CONNECT_TIMEOUT_MS,
    synthesisTimeoutMs: EDGE_SYNTH_TIMEOUT_MS,
  });

  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(formattedText, VOICE_PROSODY);
    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (buf.length < 100) {
      throw new Error('Empty Edge TTS audio buffer');
    }
    return buf;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore socket cleanup errors
    }
  }
}

async function synthesizeSpeech({ text, lang = 'hi-IN' }) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) {
    throw new Error('Text is required.');
  }

  const tl = normalizeLang(lang);
  const voice = FEMALE_VOICE_BY_LANG[tl] || FEMALE_VOICE_BY_LANG.hi;
  const cacheKey = `edge-female-v1|${voice}|${clean}`;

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
    const edgeBuf = await synthesizeWithEdgeFemale(clean, tl);
    setCached(cacheKey, edgeBuf);
    return edgeBuf;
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
  FEMALE_VOICE_BY_LANG,
  VOICE_PROSODY,
};
