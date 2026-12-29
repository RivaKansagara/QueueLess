export const INDIA_TIMEZONE = 'Asia/Kolkata';

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: INDIA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const dateDisplayFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: INDIA_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const timeDisplayFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: INDIA_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const clockPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: INDIA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Returns YYYY-MM-DD in Asia/Kolkata for a given Date.
 */
export const getISTDateKey = (date = new Date()) => dateKeyFormatter.format(new Date(date));

/**
 * Returns IST calendar date key shifted by N days from today.
 */
export const getISTDateKeyOffset = (daysOffset = 0) => {
  const base = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
  return getISTDateKey(base);
};

/**
 * Returns current time parts in Asia/Kolkata.
 */
export const getISTClockParts = (date = new Date()) => {
  const parts = clockPartsFormatter.formatToParts(new Date(date));
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
    totalMinutes: hour * 60 + map.minute,
  };
};

/**
 * Convert an IST dateKey (YYYY-MM-DD) and minutes since midnight into a UTC Date.
 */
export const istDateTimeToUtcDate = (dateKey, totalMinutes) => {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mins = String(totalMinutes % 60).padStart(2, '0');
  return new Date(`${dateKey}T${hours}:${mins}:00+05:30`);
};

export const formatMinutesToISTLabel = (totalMinutes) => {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
};

export const formatISTDate = (date) => {
  if (!date) return '';
  return dateDisplayFormatter.format(new Date(date));
};

export const formatISTTime = (date) => {
  if (!date) return '';
  return `${timeDisplayFormatter.format(new Date(date)).toUpperCase()} IST`;
};

export const formatISTDateTime = (date) => {
  if (!date) return '';
  return `${formatISTDate(date)} • ${formatISTTime(date)}`;
};

export const formatINR = (amount, feeType = 'fixed') => {
  const numeric = Number(amount || 0);
  if (feeType === 'free' || numeric === 0) {
    return 'Free';
  }
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);

  return feeType === 'starting_from' ? `From ${formatted}` : formatted;
};

export const isValidDateKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '').trim());
