import test from 'node:test';
import assert from 'node:assert/strict';
import { embedAiProvenanceMetadata, extractAiProvenanceMetadata } from './provenance';

// Minimal valid 1x1 PNG header + IHDR + IDAT + IEND
const MINIMAL_PNG = Buffer.from(
  '89504e470d0a1a0a' + // PNG signature
    '0000000d4948445200000001000000010802000000907753de' + // IHDR
    '0000000c4944415408d763f8ffff3f0005fe02fea7358184' + // IDAT
    '0000000049454e44ae426082', // IEND
  'hex'
);

// Minimal valid JPEG SOI + APP0 + EOI
const MINIMAL_JPEG = Buffer.from('ffd8ffe000104a46494600010101004800480000ffd9', 'hex');

test('embedAiProvenanceMetadata injects lossless PNG tEXt chunk and extracts it cleanly', () => {
  const res = embedAiProvenanceMetadata(MINIMAL_PNG, 'image/png', {
    provider: 'Fashn.ai',
    category: 'dress_abaya',
  });
  assert.equal(res.embedded, true);
  const extracted = extractAiProvenanceMetadata(res.buffer);
  assert.ok(extracted);
  const parsed = JSON.parse(extracted);
  assert.equal(parsed.aiGenerated, true);
  assert.equal(parsed.provider, 'Fashn.ai');
  assert.equal(parsed.category, 'dress_abaya');
});

test('embedAiProvenanceMetadata injects JPEG COM marker and extracts it cleanly', () => {
  const res = embedAiProvenanceMetadata(MINIMAL_JPEG, 'image/jpeg', {
    provider: 'fal.ai IDM-VTON',
    category: 'upper',
  });
  assert.equal(res.embedded, true);
  const extracted = extractAiProvenanceMetadata(res.buffer);
  assert.ok(extracted);
  const parsed = JSON.parse(extracted);
  assert.equal(parsed.aiGenerated, true);
  assert.equal(parsed.provider, 'fal.ai IDM-VTON');
});
