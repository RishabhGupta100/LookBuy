export const MONTHS = [1, 3, 6, 12];
export const monthsText = (months) => `${months} month${months === 1 ? '' : 's'}`;
export const rupees = (value) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
/** Plans end at midnight in India, whatever the time zone of the device. */
export const planDate = (value) => day.format(new Date(value));
/** What the limits of a plan mean, in words. */
export const planLimits = ({ shelfLimit, reminderEmails, whatsapp }) => [
  `Up to ${shelfLimit.toLocaleString('en-IN')} medicine${shelfLimit === 1 ? '' : 's'} on your shelf`,
  reminderEmails > 1 ? `Reminders to ${reminderEmails} email addresses` : 'Reminders by email',
  ...(whatsapp ? ['Reminders on WhatsApp'] : []),
];
