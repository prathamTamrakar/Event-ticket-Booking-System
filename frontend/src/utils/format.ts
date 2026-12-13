/**
 * Formats a numeric price amount as USD/currency with two decimal places.
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats an ISO UTC datetime string into a readable local date and time string.
 */
export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Returns true if the event start timestamp is in the past or right now.
 */
export function isEventPast(isoString: string): boolean {
  const timestamp = Date.parse(isoString);
  return !Number.isNaN(timestamp) && timestamp <= Date.now();
}
