const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLang, splitTextChunks } = require('../src/tts/neuralTts');

test('TTS helpers normalize Hindi/English languages and split long text cleanly', () => {
  assert.equal(normalizeLang('hi-IN'), 'hi');
  assert.equal(normalizeLang('hi'), 'hi');
  assert.equal(normalizeLang('en-IN'), 'en-IN');
  assert.equal(normalizeLang('en'), 'en-IN');

  const short = splitTextChunks('Hello KBC!', 180);
  assert.deepEqual(short, ['Hello KBC!']);

  const longText = 'word '.repeat(60).trim();
  const chunks = splitTextChunks(longText, 180);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) {
    assert.ok(c.length <= 180);
  }
});
