import { formatDistanceToNowStrict, differenceInCalendarDays } from 'date-fns';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatInUserTimezone(
  iso: string | Date,
  timezone: string,
  pattern = 'MMM d, yyyy HH:mm',
): string {
  try {
    return formatInTimeZone(iso, timezone || 'UTC', pattern);
  } catch {
    return formatInTimeZone(iso, 'UTC', pattern);
  }
}

export function getLocalDateString(timezone: string, now = new Date()): string {
  try {
    return formatInTimeZone(now, timezone || 'UTC', 'yyyy-MM-dd');
  } catch {
    return formatInTimeZone(now, 'UTC', 'yyyy-MM-dd');
  }
}

export function formatDueLabel(dueAtIso: string, timezone: string, now = new Date()): string {
  const due = new Date(dueAtIso);
  const zonedDue = toZonedTime(due, timezone || 'UTC');
  const zonedNow = toZonedTime(now, timezone || 'UTC');
  const diffDays = differenceInCalendarDays(zonedDue, zonedNow);

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return abs === 1 ? '1 day overdue' : `${abs} days overdue`;
  }
  if (due.getTime() <= now.getTime()) {
    return 'due now';
  }
  return `next review in ${formatDistanceToNowStrict(due, { unit: diffDays >= 1 ? 'day' : undefined })}`;
}
