import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { categoryIcon } from '@/features/requests/categoryIcon';
import { createRequestSchema } from '@/features/requests/schemas';
import { URGENCY_LABELS, URGENCY_OPTIONS } from '@/features/requests/urgencyOptions';
import { deriveTitle } from '@/features/requests/utils';

describe('features/requests/schemas', () => {
  it('validates createRequestSchema constraints', () => {
    const ok = createRequestSchema.safeParse({
      categoryId: '1',
      description: 'Leaking kitchen pipe under sink',
      address: '12 Galle Road',
      urgency: 'high',
    });
    assert.equal(ok.success, true);

    assert.equal(
      createRequestSchema.safeParse({
        categoryId: '1',
        description: 'Too short',
        address: '12 Galle Road',
        urgency: 'medium',
      }).success,
      false,
    );

    assert.equal(
      createRequestSchema.safeParse({
        categoryId: '1',
        description: 'Valid description over ten chars',
        address: '1234',
        urgency: 'medium',
      }).success,
      false,
    );
  });
});

describe('features/requests/utils', () => {
  it('derives concise titles from first sentence and enforces truncation', () => {
    assert.equal(
      deriveTitle('Plumbing', '  Kitchen pipe is leaking badly.   Second sentence ignored. '),
      'Plumbing: Kitchen pipe is leaking badly',
    );
    const longSentence = 'a'.repeat(80);
    const title = deriveTitle('Electrical', longSentence);
    assert.equal(title, `Electrical: ${'a'.repeat(57)}…`);
    assert.ok(title.length <= 200);
  });
});

describe('features/requests/categoryIcon & urgencyOptions', () => {
  it('maps category keywords to expected icons with default fallback', () => {
    assert.equal(categoryIcon('Electrical Wiring'), 'electrical');
    assert.equal(categoryIcon('Plumbing Repair'), 'plumbing');
    assert.equal(categoryIcon('AC Maintenance'), 'hvac');
    assert.equal(categoryIcon('Aluminium & Glass'), 'aluminium-glass');
    assert.equal(categoryIcon('Unknown Custom Service'), 'service-request');
  });

  it('exposes standard urgency options and all four urgency labels', () => {
    assert.deepEqual(
      URGENCY_OPTIONS.map((o) => o.value),
      ['medium', 'high', 'emergency'],
    );
    assert.equal(URGENCY_LABELS.low, 'Flexible');
    assert.equal(URGENCY_LABELS.emergency, 'Emergency');
  });
});
