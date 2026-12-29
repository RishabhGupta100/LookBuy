const asDate = (iso) => new Date(`${iso}T00:00:00Z`);
const format = (options) => {
  const formatter = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options });
  return (iso) => formatter.format(asDate(iso));
};
const full = format({ day: 'numeric', month: 'short', year: 'numeric' });
const monthYear = format({ month: 'short', year: 'numeric' });
export const monthShort = format({ month: 'short' });
export const dayMonth = format({ day: 'numeric', month: 'short' });
export const fullDate = full;

/** Shows only what the pack printed: month and year, or the full date. */
export const packDate = (iso, precision) => (iso ? (precision === 'month' ? monthYear(iso) : full(iso)) : '');
export const formValue = (iso, precision) => (iso ? (precision === 'month' ? iso.slice(0, 7) : iso) : '');

export function daysLeftText(days) {
  if (days < 0) return days === -1 ? 'Expired yesterday' : `Expired ${-days} days ago`;
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  if (days <= 90) return `${days} days left`;
  const months = Math.floor(days / 30.44);
  return months < 24 ? `${months} months left` : `${Math.floor(months / 12)} years left`;
}

export const bucketOf = (days) => (days < 0 ? 'expired' : days < 30 ? 'soon' : days <= 90 ? 'watch' : 'safe');

export const BUCKETS = [
  { id: 'expired', label: 'Expired' },
  { id: 'soon', label: 'Under 30 days' },
  { id: 'watch', label: '30 to 90 days' },
  { id: 'safe', label: 'Over 90 days' },
];

export function nextMonths(today, count) {
  const [year, month] = today.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - 1 + i, 1)).toISOString().slice(0, 7));
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function timeAgo(value) {
  if (!value) return 'Never';
  const minutes = Math.round((new Date(value) - Date.now()) / 60_000);
  if (minutes > -1) return 'Just now';
  if (minutes > -60) return relative.format(minutes, 'minute');
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour');
  if (minutes > -43_200) return relative.format(Math.round(minutes / 1440), 'day');
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}
export const dateTime = (value) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
