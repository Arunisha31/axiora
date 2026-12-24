import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  CreateDepartmentDto,
  DepartmentListQueryDto,
  UpdateDepartmentDto,
} from './department.dto.js';

describe('department DTO validation', () => {
  it('normalizes code and name and rejects malformed status and head IDs', async () => {
    const input = plainToInstance(CreateDepartmentDto, {
      code: ' cardio ',
      name: ' Cardiology ',
      status: 'DISABLED',
      headEmployeeId: 'not-a-uuid',
    });

    const errors = await validate(input);

    expect(input.code).toBe('cardio');
    expect(input.name).toBe('Cardiology');
    expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining(['status', 'headEmployeeId']));
  });

  it('rejects invalid department pagination, status and sort parameters', async () => {
    const query = plainToInstance(DepartmentListQueryDto, {
      page: '0',
      pageSize: '101',
      status: 'DELETED',
      sortBy: 'organizationId',
      sortOrder: 'up',
    });

    const errors = await validate(query);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['page', 'pageSize', 'status', 'sortBy', 'sortOrder']),
    );
  });

  it('allows clearing a department head and description with null values', async () => {
    const input = plainToInstance(UpdateDepartmentDto, {
      headEmployeeId: null,
      description: null,
    });

    await expect(validate(input)).resolves.toHaveLength(0);
  });
});
