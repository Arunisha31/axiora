import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { EmployeeListQueryDto, CreateEmployeeDto } from './employee.dto.js';

describe('employee DTO validation', () => {
  it('rejects malformed email and impossible dates', async () => {
    const input = plainToInstance(CreateEmployeeDto, {
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'not-an-email',
      employeeCode: 'AX-1',
      departmentId: '10000000-0000-4000-8000-000000000001',
      designation: 'Analyst',
      employmentType: 'FULL_TIME',
      joiningDate: '2026-02-30',
      employmentStatus: 'ACTIVE',
    });

    const errors = await validate(input);

    expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining(['email', 'joiningDate']));
  });

  it('rejects invalid pagination and sort parameters after query transformation', async () => {
    const query = plainToInstance(EmployeeListQueryDto, {
      page: '0',
      pageSize: '101',
      sortBy: 'organizationId',
      sortOrder: 'sideways',
    });

    const errors = await validate(query);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['page', 'pageSize', 'sortBy', 'sortOrder']),
    );
  });
});
