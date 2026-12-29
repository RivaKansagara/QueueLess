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

export const getISTTodayKey = () => dateKeyFormatter.format(new Date());

export const getISTDateOptions = (days = 7) => {
  const options = [];
  for (let i = 0; i < days; i++) {
    const dt = new Date(Date.now() + i * 24 * 60 * 60 * 1000);
    const key = dateKeyFormatter.format(dt);
    const label =
      i === 0
        ? `Today (${dateDisplayFormatter.format(dt)})`
        : i === 1
        ? `Tomorrow (${dateDisplayFormatter.format(dt)})`
        : dateDisplayFormatter.format(dt);
    options.push({ key, label });
  }
  return options;
};

export const formatISTDate = (value) => {
  if (!value) return '';
  return dateDisplayFormatter.format(new Date(value));
};

export const formatISTTime = (value) => {
  if (!value) return '';
  return `${timeDisplayFormatter.format(new Date(value)).toUpperCase()} IST`;
};

export const formatISTDateTime = (value) => {
  if (!value) return '';
  return `${formatISTDate(value)} • ${formatISTTime(value)}`;
};
