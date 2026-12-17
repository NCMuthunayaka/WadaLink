import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { User } from '@/types/user';
import { getAccessState } from '@/utils/access';
import {
  formatCurrency,
  formatCurrencyRange,
  formatDistance,
  formatDurationRange,
  formatResponse,
  formatShortDate,
} from '@/utils/format';
import {
  JOB_TRANSITIONS,
  RESERVATION_TRANSITIONS,
  canTransition,
  nextStatus,
} from '@/utils/statusFlow';

const makeUser = (overrides: Partial<User>): User => ({
  id: '1',
  name: 'Test User',
  email: 'test@example.com',
  role: 'customer',
  accountStatus: 'active',
  ...overrides,
});

describe('utils/access', () => {
  it('maps user role and account status to the correct access state', () => {
    assert.equal(getAccessState(makeUser({ role: 'customer', accountStatus: 'active' })), 'customer');
    assert.equal(getAccessState(makeUser({ role: 'provider', accountStatus: 'active' })), 'provider');
    assert.equal(getAccessState(makeUser({ role: 'provider', accountStatus: 'pending' })), 'provider_pending');
    assert.equal(getAccessState(makeUser({ role: 'admin', accountStatus: 'active' })), 'admin');
    assert.equal(getAccessState(makeUser({ role: 'admin', accountStatus: 'suspended' })), 'suspended');
    assert.equal(getAccessState(makeUser({ role: 'provider', accountStatus: 'suspended' })), 'suspended');
  });
});

describe('utils/format', () => {
  it('formats currency, ranges, distances, durations, response time, and short dates', () => {
    assert.equal(formatCurrency(1500), 'LKR 1,500');
    assert.equal(formatCurrency(1250.456), 'LKR 1,250.46');
    assert.equal(formatCurrencyRange(500, 1500), 'LKR 500 - LKR 1,500');
    assert.equal(formatDistance(3.456), '3.5 km');
    assert.equal(formatDurationRange(1, 3), '1 - 3 hrs');
    assert.equal(formatResponse(14.6), '~15 min');
    assert.equal(formatShortDate('2026-10-24T10:00:00Z'), 'Oct 24');
    assert.equal(formatShortDate('not-a-date'), '');
  });
});

describe('utils/statusFlow', () => {
  it('validates allowed and disallowed job transitions', () => {
    assert.equal(canTransition(JOB_TRANSITIONS, 'requested', 'provider_selected'), true);
    assert.equal(canTransition(JOB_TRANSITIONS, 'requested', 'completed'), false);
    assert.equal(canTransition(JOB_TRANSITIONS, 'completed', 'cancelled'), false);
    assert.equal(nextStatus(JOB_TRANSITIONS, 'requested'), 'provider_selected');
    assert.equal(nextStatus(JOB_TRANSITIONS, 'on_site'), 'completed');
    assert.equal(nextStatus(JOB_TRANSITIONS, 'completed'), null);
    assert.equal(nextStatus(JOB_TRANSITIONS, 'cancelled'), null);
  });

  it('validates reservation transitions and skips cancel/decline for forward nextStatus', () => {
    assert.equal(canTransition(RESERVATION_TRANSITIONS, 'pending', 'approved'), true);
    assert.equal(canTransition(RESERVATION_TRANSITIONS, 'pending', 'completed'), false);
    assert.equal(canTransition(RESERVATION_TRANSITIONS, 'active', 'cancelled'), false);
    assert.equal(nextStatus(RESERVATION_TRANSITIONS, 'pending'), 'approved');
    assert.equal(nextStatus(RESERVATION_TRANSITIONS, 'approved'), 'active');
    assert.equal(nextStatus(RESERVATION_TRANSITIONS, 'active'), 'return_pending');
    assert.equal(nextStatus(RESERVATION_TRANSITIONS, 'return_pending'), 'completed');
    assert.equal(nextStatus(RESERVATION_TRANSITIONS, 'completed'), null);
    assert.equal(nextStatus(RESERVATION_TRANSITIONS, 'declined'), null);
  });
});
