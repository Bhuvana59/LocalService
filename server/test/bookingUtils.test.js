const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getAvailableSlots,
  isValidDate,
  parseTimeToMinutes,
} = require('../utils/bookingUtils');

test('parses database times and existing AM/PM booking labels', () => {
  assert.equal(parseTimeToMinutes('09:30:00'), 570);
  assert.equal(parseTimeToMinutes('9:30 AM - 10:30 AM'), 570);
  assert.equal(parseTimeToMinutes('12:15 PM'), 735);
  assert.equal(parseTimeToMinutes('25:00'), null);
});

test('generates service-duration slots and removes overlapping bookings', () => {
  const slots = getAvailableSlots(
    [{ start_time: '09:00:00', end_time: '12:00:00' }],
    [{ scheduled_slot: '9:30 AM - 10:30 AM', duration_mins: 60 }],
    60
  );

  assert.deepEqual(slots, [
    { start_time: '10:30', end_time: '11:30' },
    { start_time: '11:00', end_time: '12:00' },
  ]);
});

test('rejects invalid calendar dates', () => {
  assert.equal(isValidDate('2026-12-15'), true);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('15-12-2026'), false);
});
