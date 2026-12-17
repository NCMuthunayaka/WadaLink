import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_FILTERS,
  applyMatchFilters,
  badgesFor,
  matchPercent,
} from '@/features/matching/filters';
import { describeWeights } from '@/features/matching/labels';
import type { MatchedProvider } from '@/types/provider';

const makeProvider = (overrides: Partial<MatchedProvider>): MatchedProvider => ({
  providerId: '1',
  name: 'Provider',
  experienceYears: 5,
  rating: 4.5,
  reviewCount: 10,
  verified: true,
  distanceKm: 3,
  responseMinutes: 20,
  estimatedPrice: 3000,
  rank: 1,
  score: { total: 82.4, rating: 90, proximity: 80, response: 80, price: 75, experience: 85 },
  ...overrides,
});

describe('features/matching/filters', () => {
  it('filters by distance, rating, and verified status, and sorts by best or price', () => {
    const p1 = makeProvider({ providerId: '1', rank: 1, distanceKm: 6, rating: 4.9, verified: true, estimatedPrice: 4000 });
    const p2 = makeProvider({ providerId: '2', rank: 2, distanceKm: 2, rating: 4.6, verified: true, estimatedPrice: 2500 });
    const p3 = makeProvider({ providerId: '3', rank: 3, distanceKm: 1, rating: 4.2, verified: false, estimatedPrice: 1800 });
    const p4 = makeProvider({ providerId: '4', rank: 4, distanceKm: 4, rating: 4.7, verified: true, estimatedPrice: undefined });

    assert.deepEqual(
      applyMatchFilters([p3, p1, p2], DEFAULT_FILTERS).map((p) => p.providerId),
      ['1', '2', '3'],
    );
    assert.deepEqual(
      applyMatchFilters([p1, p2, p3], { ...DEFAULT_FILTERS, within5km: true }).map((p) => p.providerId),
      ['2', '3'],
    );
    assert.deepEqual(
      applyMatchFilters([p1, p2, p3], { ...DEFAULT_FILTERS, topRated: true, verifiedOnly: true }).map((p) => p.providerId),
      ['1', '2'],
    );
    assert.deepEqual(
      applyMatchFilters([p1, p2, p4], { ...DEFAULT_FILTERS, sort: 'price' }).map((p) => p.providerId),
      ['2', '1', '4'],
    );
  });

  it('rounds matchPercent and computes Fastest Response and Best Value badges', () => {
    const p1 = makeProvider({ providerId: '1', responseMinutes: 10, rating: 4.8, estimatedPrice: 4500 });
    const p2 = makeProvider({ providerId: '2', responseMinutes: 30, rating: 4.6, estimatedPrice: 2800 });
    const p3 = makeProvider({ providerId: '3', responseMinutes: 25, rating: 3.9, estimatedPrice: 1500 });

    assert.equal(matchPercent(p1), 82);
    assert.equal(badgesFor([p1]).size, 0);

    const badges = badgesFor([p1, p2, p3]);
    assert.deepEqual(badges.get('1'), ['Fastest Response']);
    // Best Value picks cheapest among rating >= 4.5 (p2, not lower-rated p3)
    assert.deepEqual(badges.get('2'), ['Best Value']);
    assert.equal(badges.get('3'), undefined);
  });
});

describe('features/matching/labels', () => {
  it('describes positive weights sorted largest-first', () => {
    const text = describeWeights({
      rating: 0.35,
      proximity: 0.25,
      response: 0.15,
      price: 0.25,
      experience: 0,
    });
    assert.equal(text, '35% rating, 25% proximity, 25% price, 15% response time');
  });
});
