import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  AttendanceListQueryDto,
  BulkAttendanceDto,
  CreateAttendanceDto,
  UpdateAttendanceDto,
} from './attendance.dto.js';

const employeeId = '10000000-0000-4000-8000-000000000001';

describe('attendance DTO validation', () => {
  it('rejects invalid date, status, and time values', async () => {
    const input = plainToInstance(CreateAttendanceDto, {
      employeeId,
      attendanceDate: '2026-02-31',
      status: 'NOT_MARKED',
      checkInTime: '25:30',
    });

    const errors = await validate(input);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['attendanceDate', 'status', 'checkInTime']),
    );
  });

  it('validates daily roster status filters, sorting, and pagination', async () => {
    const query = plainToInstance(AttendanceListQueryDto, {
      status: 'UNKNOWN',
      sortBy: 'createdBy',
      page: '0',
      pageSize: '101',
    });

    const errors = await validate(query);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['status', 'sortBy', 'page', 'pageSize']),
    );
  });

  it('requires a correction reason and explicit nullable time fields', async () => {
    const missing = plainToInstance(UpdateAttendanceDto, {
      attendanceDate: '2026-12-24',
      status: 'PRESENT',
      checkInTime: null,
      checkOutTime: null,
    });
    const complete = plainToInstance(UpdateAttendanceDto, {
      attendanceDate: '2026-12-24',
      status: 'PRESENT',
      checkInTime: null,
      checkOutTime: null,
      reason: 'Corrected after supervisor review',
    });

    expect((await validate(missing)).map((error) => error.property)).toContain('reason');
    await expect(validate(complete)).resolves.toHaveLength(0);
  });

  it('rejects duplicate employee IDs in bulk payloads', async () => {
    const input = plainToInstance(BulkAttendanceDto, {
      attendanceDate: '2026-12-24',
      employeeIds: [employeeId, employeeId],
      status: 'PRESENT',
    });

    const errors = await validate(input);

    expect(errors.map((error) => error.property)).toContain('employeeIds');
  });
});
