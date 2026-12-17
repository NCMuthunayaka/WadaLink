import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dateError, localDate, rentalDays } from '@/features/equipment/rentalDates';
import { buildFilterCounts, filterEquipment } from '@/features/equipment/selectors';
import type { Equipment } from '@/types/equipment';

const makeEquip = (id: string, status: Equipment['status']): Equipment => ({
  id,
  name: `Tool ${id}`,
  category: 'Power Tools',
  pricePerDay: 1200,
  status,
});

describe('features/equipment/rentalDates', () => {
  it('formats local dates with offsets and computes exact rentalDays', () => {
    const ref = new Date(2026, 4, 10, 8, 0, 0); // May 10, 2026 08:00 local
    assert.equal(localDate(0, ref), '2026-05-10');
    assert.equal(localDate(2, ref), '2026-05-12');

    assert.equal(rentalDays('2026-05-10', '2026-05-13'), 3);
    assert.equal(rentalDays('2026-05-10', '2026-05-10'), 0);
    assert.equal(rentalDays('2026-05-13', '2026-05-10'), 0);
    // Invalid calendar date (Feb 30)
    assert.equal(rentalDays('2026-02-28', '2026-02-30'), 0);
    // Leap year valid date
    assert.equal(rentalDays('2028-02-28', '2028-03-01'), 2);
  });

  it('validates rental date errors accurately', () => {
    const morning = new Date(2026, 4, 10, 8, 30, 0);
    const late = new Date(2026, 4, 10, 10, 0, 0);

    assert.match(dateError('bad', '2026-05-12', morning), /YYYY-MM-DD/);
    assert.match(dateError('2026-05-09', '2026-05-12', morning), /today or a future/);
    assert.match(dateError('2026-05-10', '2026-05-12', late, '09:00'), /pickup time has passed/);
    assert.match(dateError('2026-05-11', '2026-05-11', morning), /Return must be after pickup/);
    assert.equal(dateError('2026-05-10', '2026-05-12', morning, '09:00'), '');
    assert.equal(dateError('2026-05-11', '2026-05-14', late, '09:00'), '');
  });
});

describe('features/equipment/selectors', () => {
  it('filters equipment by status and builds non-zero filter tab counts', () => {
    const items = [
      makeEquip('1', 'available'),
      makeEquip('2', 'available'),
      makeEquip('3', 'in_rent'),
      makeEquip('4', 'maintenance'),
    ];

    assert.equal(filterEquipment(items, 'all').length, 4);
    assert.deepEqual(
      filterEquipment(items, 'available').map((e) => e.id),
      ['1', '2'],
    );
    assert.deepEqual(filterEquipment(items, 'reserved'), []);

    const tabs = buildFilterCounts(items);
    assert.deepEqual(
      tabs.map((t) => [t.filter, t.count]),
      [
        ['all', 4],
        ['available', 2],
        ['in_rent', 1],
        ['maintenance', 1],
      ],
    );
  });
});
