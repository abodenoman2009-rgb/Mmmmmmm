import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRetryParams,
  ENGINE_COMPARISON,
  estimateScaleCost,
  mapCategoryToFashn,
  mapCategoryToIdmVton,
  mapFreeTryOnCategory,
  sanitizeCustomPrompt,
  validateImageDimensions,
} from './vtonLogic';

test('validateImageDimensions accepts standard studio portrait resolution', () => {
  const res = validateImageDimensions(768, 1024, 420_000, 'person', 'en');
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
  assert.equal(res.warnings.length, 0);
  assert.equal(res.aspectRatio, 0.75);
});

test('validateImageDimensions rejects tiny or oversized files', () => {
  const tiny = validateImageDimensions(200, 240, 25_000, 'person', 'en');
  assert.equal(tiny.valid, false);
  assert.ok(tiny.errors.length >= 1);

  const huge = validateImageDimensions(1000, 1400, 20 * 1024 * 1024, 'garment', 'ar');
  assert.equal(huge.valid, false);
  assert.ok(huge.errors[0].includes('15'));
});

test('validateImageDimensions warns on landscape person framing', () => {
  const res = validateImageDimensions(1400, 800, 300_000, 'person', 'en');
  assert.equal(res.valid, true);
  assert.ok(res.warnings.some((w) => w.includes('Portrait framing')));
});

test('category mappers cover upper, lower, abaya, full suit, and jackets', () => {
  assert.equal(mapCategoryToFashn('upper'), 'tops');
  assert.equal(mapCategoryToFashn('lower'), 'bottoms');
  assert.equal(mapCategoryToFashn('dress_abaya'), 'one-pieces');
  assert.equal(mapCategoryToFashn('suit_full'), 'one-pieces');
  assert.equal(mapCategoryToFashn('jacket_layer'), 'tops');

  assert.equal(mapCategoryToIdmVton('lower'), 'lower_body');
  assert.equal(mapCategoryToIdmVton('dress_abaya'), 'dresses');
  assert.equal(mapCategoryToIdmVton('jacket_layer'), 'upper_body');
});

test('buildRetryParams switches to stricter mask and higher inference steps on attempt 2', () => {
  const first = buildRetryParams(1, 'tailored', 'clean');
  const second = buildRetryParams(2, 'tailored', 'clean');
  assert.equal(first.segmentationFree, true);
  assert.equal(second.segmentationFree, false);
  assert.ok(second.numInferenceSteps > first.numInferenceSteps);
});

test('estimateScaleCost applies volume discounts and scales infra tier accurately', () => {
  const starter = estimateScaleCost(1000, 'fashn');
  const enterprise = estimateScaleCost(120_000, 'replicate_catvton');
  assert.ok(starter.totalMonthlyUsd > 0);
  assert.ok(enterprise.costPerTryOnUsd < starter.costPerTryOnUsd);
  assert.ok(ENGINE_COMPARISON.length >= 5);
});

test('mapFreeTryOnCategory maps HTML form garment_type values accurately', () => {
  assert.equal(mapFreeTryOnCategory('upper'), 'upper');
  assert.equal(mapFreeTryOnCategory('lower'), 'lower');
  assert.equal(mapFreeTryOnCategory('dress'), 'dress_abaya');
  assert.equal(mapFreeTryOnCategory('full'), 'suit_full');
  assert.equal(mapFreeTryOnCategory('unknown'), 'auto');
});

test('sanitizeCustomPrompt strips control characters and normalizes whitespace', () => {
  assert.equal(
    sanitizeCustomPrompt('  فستان\n\tيصل إلى الكاحل  '),
    'فستان يصل إلى الكاحل'
  );
  assert.equal(sanitizeCustomPrompt(undefined), '');
});
