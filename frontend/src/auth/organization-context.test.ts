import { describe, expect, it } from 'vitest';
import { resolveActiveOrganization, type OrganizationMembership } from './organization-context';

const organizations: OrganizationMembership[] = [
  { id: 'org-a', name: 'Hospital A' },
  { id: 'org-b', name: 'Hospital B' },
];

describe('active organization initialization', () => {
  it('automatically selects a single verified membership', () => {
    expect(resolveActiveOrganization([organizations[0]], null)).toBe('org-a');
  });

  it('restores a saved selection only if it remains a verified membership', () => {
    expect(resolveActiveOrganization(organizations, 'org-b')).toBe('org-b');
    expect(resolveActiveOrganization(organizations, 'org-not-authorized')).toBeNull();
  });

  it('requires a selection when multiple memberships have no valid saved selection', () => {
    expect(resolveActiveOrganization(organizations, null)).toBeNull();
  });
});
