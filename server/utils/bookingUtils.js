const SLOT_STEP_MINUTES = 30;

function parseTimeToMinutes(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const timeRange = text.match(/^(.+?)\s*[-–]\s*(.+)$/);
  const timeText = timeRange ? timeRange[1].trim() : text;
  const military = timeText.match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/);
  if (military) return Number(military[1]) * 60 + Number(military[2]);

  const twelveHour = timeText.match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i);
  if (!twelveHour) return null;

  const hour = Number(twelveHour[1]);
  if (hour < 1 || hour > 12) return null;
  const normalizedHour = hour % 12 + (twelveHour[3].toUpperCase() === 'PM' ? 12 : 0);
  return normalizedHour * 60 + Number(twelveHour[2]);
}

function formatTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function getAvailableSlots(availability, bookings, durationMinutes) {
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) return [];

  const bookedIntervals = bookings.flatMap((booking) => {
    const start = parseTimeToMinutes(booking.scheduled_slot);
    if (start === null || !Number.isInteger(booking.duration_mins)) return [];
    return [{ start, end: start + booking.duration_mins }];
  });
  const slots = new Map();

  for (const window of availability) {
    const start = parseTimeToMinutes(window.start_time);
    const end = parseTimeToMinutes(window.end_time);
    if (start === null || end === null || end <= start) continue;

    for (
      let slotStart = start;
      slotStart + durationMinutes <= end;
      slotStart += SLOT_STEP_MINUTES
    ) {
      const slotEnd = slotStart + durationMinutes;
      const overlapsBooking = bookedIntervals.some(
        (booking) => slotStart < booking.end && slotEnd > booking.start
      );
      if (!overlapsBooking) {
        slots.set(slotStart, {
          start_time: formatTime(slotStart),
          end_time: formatTime(slotEnd),
        });
      }
    }
  }

  return [...slots.values()];
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

module.exports = {
  getAvailableSlots,
  isValidDate,
  parseTimeToMinutes,
};
