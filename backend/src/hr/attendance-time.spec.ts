import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addCalendarDays,
  attendanceTimeZone,
  localTimeToUtc,
  parseDateKey,
  todayInTimeZone,
} from './attendance-time.js';

describe('attendance timezone helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('uses Asia/Kolkata by default and derives its local calendar day', () => {
    vi.stubEnv('ATTENDANCE_TIME_ZONE', '');
    vi.setSystemTime(new Date('2026-12-24T20:00:00.000Z'));

    expect(attendanceTimeZone()).toBe('Asia/Kolkata');
    expect(todayInTimeZone('Asia/Kolkata')).toBe('2026-12-25');
  });

  it('converts configured local time to UTC and carries overnight dates', () => {
    const checkIn = localTimeToUtc('2026-12-24', '20:00', 'Asia/Kolkata');
    const checkOut = localTimeToUtc(addCalendarDays('2026-12-24', 1), '06:00', 'Asia/Kolkata');

    expect(checkIn.toISOString()).toBe('2026-12-24T14:30:00.000Z');
    expect(checkOut.toISOString()).toBe('2026-12-25T00:30:00.000Z');
  });

  it('rejects invalid calendar dates', () => {
    expect(() => parseDateKey('2026-02-31')).toThrow(BadRequestException);
  });

  it('rejects an invalid configured IANA timezone', () => {
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Not/A_Timezone');

    expect(() => attendanceTimeZone()).toThrow('ATTENDANCE_TIME_ZONE is not a valid IANA timezone.');
  });
});
