import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  CreateLeaveRequestDto,
  CreateLeaveTypeDto,
  LeaveBalanceAdjustDto,
  LeaveRequestListQueryDto,
  RejectLeaveDto,
} from './leave.dto.js';

const employeeId = '10000000-0000-4000-8000-000000000001';
const leaveTypeId = '20000000-0000-4000-8000-000000000001';

describe('leave DTO validation', () => {
  it('rejects invalid leave type codes, colors, and decimal precision', async () => {
    const dto = plainToInstance(CreateLeaveTypeDto, {
      name: 'Sick leave',
      code: 'sick leave',
      color: 'red',
      annualAllocationDays: 2.333,
      isPaid: true,
      allowHalfDay: true,
      allowCarryForward: false,
      maxCarryForwardDays: 0,
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['code', 'color', 'annualAllocationDays']),
    );
  });

  it('rejects malformed dates, inconsistent half-day requests and invalid statuses', async () => {
    const dto = plainToInstance(CreateLeaveRequestDto, {
      employeeId,
      leaveTypeId,
      startDate: '2026-02-31',
      endDate: '2026-03-01',
      isHalfDay: 'true',
      halfDaySession: 'EVENING',
      reason: 'Reason provided',
    });
    const query = plainToInstance(LeaveRequestListQueryDto, {
      status: 'WAITING',
      fromDate: 'not-a-date',
      toDate: '2026-01-01',
      page: '0',
      pageSize: '101',
    });

    expect((await validate(dto)).map((error) => error.property)).toEqual(
      expect.arrayContaining(['startDate', 'halfDaySession']),
    );
    expect((await validate(query)).map((error) => error.property)).toEqual(
      expect.arrayContaining(['status', 'fromDate', 'page', 'pageSize']),
    );
  });

  it('requires a reason for rejection and balance adjustments', async () => {
    const reject = plainToInstance(RejectLeaveDto, { reason: '  ' });
    const adjustment = plainToInstance(LeaveBalanceAdjustDto, {
      employeeId,
      leaveTypeId,
      year: '2026',
      field: 'pendingDays',
      direction: 'ADD',
      days: 0.25,
      reason: 'Valid adjustment reason',
    });

    expect((await validate(reject)).map((error) => error.property)).toContain('reason');
    expect((await validate(adjustment)).map((error) => error.property)).toContain('field');
  });
});
