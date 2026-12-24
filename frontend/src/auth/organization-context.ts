export type OrganizationMembership = { id: string; name: string };

export function resolveActiveOrganization(
  organizations: readonly OrganizationMembership[],
  storedOrganizationId: string | null,
): string | null {
  if (storedOrganizationId && organizations.some(({ id }) => id === storedOrganizationId)) {
    return storedOrganizationId;
  }
  return organizations.length === 1 ? organizations[0].id : null;
}
