import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const APPLICATION_ROLES = ['ORG_ADMIN', 'HR', 'RECEPTIONIST', 'DOCTOR', 'NURSE', 'MANAGER'];
const keycloakUrl = (process.env.KEYCLOAK_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const realm = process.env.KEYCLOAK_REALM ?? 'axiora';
const adminUsername = process.env.KEYCLOAK_ADMIN;
const adminPassword = process.env.KEYCLOAK_ADMIN_PASSWORD;
const devPassword = process.env.AXIORA_DEV_PASSWORD;

if (!adminUsername || !adminPassword || !devPassword) {
  throw new Error('KEYCLOAK_ADMIN, KEYCLOAK_ADMIN_PASSWORD and AXIORA_DEV_PASSWORD are required');
}
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

const accounts = [
  { username: 'axiora.admin', email: 'axiora.admin@example.local', role: 'ORG_ADMIN' },
  { username: 'axiora.hr', email: 'axiora.hr@example.local', role: 'HR' },
  { username: 'axiora.receptionist', email: 'axiora.receptionist@example.local', role: 'RECEPTIONIST' },
  { username: 'axiora.doctor', email: 'axiora.doctor@example.local', role: 'DOCTOR' },
  { username: 'axiora.nurse', email: 'axiora.nurse@example.local', role: 'NURSE' },
  { username: 'axiora.manager', email: 'axiora.manager@example.local', role: 'MANAGER' },
];

async function keycloakRequest(path, token, options = {}) {
  const response = await fetch(`${keycloakUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${options.method ?? 'GET'} ${path} failed (${response.status}): ${body}`);
  }
  return response.status === 204 ? null : response.json();
}

async function adminToken() {
  const body = new URLSearchParams({
    grant_type: 'password',
    client_id: 'admin-cli',
    username: adminUsername,
    password: adminPassword,
  });
  const response = await fetch(`${keycloakUrl}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) throw new Error(`Keycloak admin authentication failed (${response.status})`);
  return (await response.json()).access_token;
}

async function provisionAccount(token, account) {
  let users = await keycloakRequest(`/admin/realms/${realm}/users?username=${encodeURIComponent(account.username)}&exact=true`, token);
  let user = users.find((candidate) => candidate.username === account.username);
  if (!user) {
    const createResponse = await fetch(`${keycloakUrl}/admin/realms/${realm}/users`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: account.username,
        email: account.email,
        firstName: 'AXIORA',
        lastName: account.role,
        enabled: true,
        emailVerified: true,
        credentials: [{ type: 'password', value: devPassword, temporary: false }],
      }),
    });
    if (!createResponse.ok) throw new Error(`Unable to create ${account.username} (${createResponse.status})`);
    users = await keycloakRequest(`/admin/realms/${realm}/users?username=${encodeURIComponent(account.username)}&exact=true`, token);
    user = users.find((candidate) => candidate.username === account.username);
  }
  if (!user?.id) throw new Error(`Unable to resolve Keycloak user ${account.username}`);

  const allRoles = await keycloakRequest(`/admin/realms/${realm}/roles`, token);
  const roleRepresentations = allRoles.filter((role) => APPLICATION_ROLES.includes(role.name));
  const assigned = await keycloakRequest(`/admin/realms/${realm}/users/${user.id}/role-mappings/realm`, token);
  const removable = assigned.filter((role) => APPLICATION_ROLES.includes(role.name));
  if (removable.length) {
    await keycloakRequest(`/admin/realms/${realm}/users/${user.id}/role-mappings/realm`, token, {
      method: 'DELETE',
      body: JSON.stringify(removable),
    });
  }
  const target = roleRepresentations.find((role) => role.name === account.role);
  if (!target) throw new Error(`Realm role ${account.role} is missing`);
  await keycloakRequest(`/admin/realms/${realm}/users/${user.id}/role-mappings/realm`, token, {
    method: 'POST',
    body: JSON.stringify([target]),
  });
  return user;
}

const token = await adminToken();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

try {
  const organization = await prisma.organization.upsert({
    where: { slug: 'axiora-general-hospital' },
    update: { name: 'AXIORA General Hospital' },
    create: { name: 'AXIORA General Hospital', slug: 'axiora-general-hospital' },
  });

  for (const account of accounts) {
    const keycloakUser = await provisionAccount(token, account);
    const user = await prisma.user.upsert({
      where: { keycloakId: keycloakUser.id },
      update: { email: account.email, name: account.username },
      create: { keycloakId: keycloakUser.id, email: account.email, name: account.username },
    });
    await prisma.membership.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
      update: { role: account.role },
      create: { userId: user.id, organizationId: organization.id, role: account.role },
    });
  }
  console.log('Seeded AXIORA General Hospital and development role memberships.');
} finally {
  await prisma.$disconnect();
  await pool.end();
}
