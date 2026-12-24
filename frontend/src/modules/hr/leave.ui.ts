import { keycloak } from '../../App';
import { getEmployees } from './api/employee.api';
import type { EmployeeListQuery, EmployeeRecord } from './types/employee.types';

export async function leaveAccessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export function formatLeaveDate(value: string): string {
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

export async function findEligibleEmployees(token: string, search = ''): Promise<EmployeeRecord[]> {
  const query = (status: 'ACTIVE' | 'ON_LEAVE'): EmployeeListQuery => ({
    search: search.trim() || undefined,
    status,
    page: 1,
    pageSize: 100,
    sortBy: 'lastName',
    sortOrder: 'asc',
  });
  const [active, onLeave] = await Promise.all([
    getEmployees(token, query('ACTIVE')),
    getEmployees(token, query('ON_LEAVE')),
  ]);
  return [...active.data, ...onLeave.data]
    .filter((employee, index, values) => values.findIndex((value) => value.id === employee.id) === index)
    .sort((left, right) => left.lastName.localeCompare(right.lastName) || left.firstName.localeCompare(right.firstName));
}
