import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';

export type AttendanceDateParts = { year: number; month: number; day: number };

export function attendanceTimeZone(): string {
  const timeZone = process.env.ATTENDANCE_TIME_ZONE?.trim() || 'Asia/Kolkata';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
  } catch {
    throw new ServiceUnavailableException('ATTENDANCE_TIME_ZONE is not a valid IANA timezone.');
  }
  return timeZone;
}

export function datePartsInTimeZone(value: Date, timeZone: string): AttendanceDateParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const numberPart = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value);
  return { year: numberPart('year'), month: numberPart('month'), day: numberPart('day') };
}

export function dateKey({ year, month, day }: AttendanceDateParts): string {
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

export function todayInTimeZone(timeZone: string, now = new Date()): string {
  return dateKey(datePartsInTimeZone(now, timeZone));
}

export function parseDateKey(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new BadRequestException('Attendance date must use YYYY-MM-DD format.');
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new BadRequestException('Attendance date is invalid.');
  }
  return date;
}

export function addCalendarDays(value: string, amount: number): string {
  const date = parseDateKey(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return dateKey({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() });
}

function localDateTimeParts(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  return { year: part('year'), month: part('month'), day: part('day'), hour: part('hour'), minute: part('minute') };
}

export function localTimeToUtc(date: string, time: string, timeZone: string): Date {
  const dateParts = parseDateKey(date);
  const [hour, minute] = time.split(':').map(Number);
  const targetEpoch = Date.UTC(
    dateParts.getUTCFullYear(),
    dateParts.getUTCMonth(),
    dateParts.getUTCDate(),
    hour,
    minute,
  );
  let candidate = targetEpoch;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = localDateTimeParts(new Date(candidate), timeZone);
    const representedEpoch = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute);
    candidate += targetEpoch - representedEpoch;
  }
  const result = new Date(candidate);
  const resolved = localDateTimeParts(result, timeZone);
  if (
    resolved.year !== dateParts.getUTCFullYear() ||
    resolved.month !== dateParts.getUTCMonth() + 1 ||
    resolved.day !== dateParts.getUTCDate() ||
    resolved.hour !== hour ||
    resolved.minute !== minute
  ) {
    throw new BadRequestException('The selected local time does not exist in the configured timezone.');
  }
  return result;
}

export function dateKeyFromDatabaseDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function dateKeyIsAfter(first: string, second: string): boolean {
  return first > second;
}

export function monthDateKey(year: number, month: number, day: number): string {
  return dateKey({ year, month, day });
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
