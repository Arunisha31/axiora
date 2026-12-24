import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { pathToFileURL } from 'node:url';

const departments = [
  ['Human Resources', 'HR'], ['Administration', 'ADM'], ['General Medicine', 'MED'],
  ['Emergency', 'EMR'], ['Nursing', 'NUR'], ['Cardiology', 'CAR'], ['Pediatrics', 'PED'],
  ['Pharmacy', 'PHA'], ['Laboratory', 'LAB'], ['Finance', 'FIN'], ['IT and Support', 'IT'],
];
const statuses = ['ACTIVE', 'ACTIVE', 'ACTIVE', 'ACTIVE', 'ON_LEAVE', 'INACTIVE', 'ACTIVE'];
const types = ['FULL_TIME', 'FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'];

export async function resolveOrCreateSeedUser(db, keycloakId, email, name) {
  const identityUser = await db.user.findUnique({ where: { keycloakId } });
  const emailUser = await db.user.findUnique({ where: { email } });

  if (identityUser && emailUser && identityUser.id !== emailUser.id) {
    throw new Error(
      `Seed user identity conflict: email ${email} belongs to Keycloak identity ${emailUser.keycloakId}, not ${keycloakId}.`,
    );
  }

  if (identityUser) {
    return db.user.update({
      where: { id: identityUser.id },
      data: { email, name },
    });
  }

  if (emailUser) {
    throw new Error(
      `Seed user email conflict: email ${email} belongs to Keycloak identity ${emailUser.keycloakId}, not ${keycloakId}.`,
    );
  }

  try {
    return await db.user.create({ data: { keycloakId, email, name } });
  } catch (error) {
    if (error?.code !== 'P2002') throw error;
    const racedIdentity = await db.user.findUnique({ where: { keycloakId } });
    if (racedIdentity) return resolveOrCreateSeedUser(db, keycloakId, email, name);
    const racedEmail = await db.user.findUnique({ where: { email } });
    throw new Error(
      racedEmail
        ? `Seed user identity conflict: email ${email} belongs to Keycloak identity ${racedEmail.keycloakId}, not ${keycloakId}.`
        : 'Seed user creation conflicted unexpectedly.',
    );
  }
}

export async function seedHrFoundation(db, environment = process.env) {
  return db.$transaction(async (tx) => {
    const organization = await tx.organization.upsert({
      where: { slug: 'axiora-general-hospital' },
      update: { name: 'AXIORA General Hospital' },
      create: { name: 'AXIORA General Hospital', slug: 'axiora-general-hospital' },
    });

    const departmentRecords = [];
    for (const [name, code] of departments) {
      departmentRecords.push(await tx.department.upsert({
        where: { organizationId_code: { organizationId: organization.id, code } },
        update: { name, isActive: true },
        create: { organizationId: organization.id, name, code, isActive: true },
      }));
    }

    for (let index = 1; index <= 20; index++) {
      const department = departmentRecords[index % departmentRecords.length];
      const joining = new Date();
      joining.setMonth(joining.getMonth() - (index % 14));
      if (index <= 3) joining.setDate(joining.getDate() - index);
      await tx.employee.upsert({
        where: { organizationId_employeeCode: { organizationId: organization.id, employeeCode: `AX-${String(index).padStart(4, '0')}` } },
        update: {},
        create: {
          employeeCode: `AX-${String(index).padStart(4, '0')}`,
          organizationId: organization.id,
          firstName: `Employee${index}`,
          lastName: 'Demo',
          email: `employee${index}@example.local`,
          designation: index % 5 === 0 ? 'Senior Specialist' : 'Healthcare Staff',
          departmentId: department.id,
          employeeRole: 'EMPLOYEE',
          employmentType: types[index % types.length],
          employmentStatus: statuses[index % statuses.length],
          joiningDate: joining,
        },
      });
    }

    const hrKeycloakId = environment.AXIORA_HR_KEYCLOAK_ID;
    if (hrKeycloakId) {
      const hrEmail = environment.AXIORA_HR_EMAIL ?? 'axiora.hr@example.local';
      const hrUser = await resolveOrCreateSeedUser(tx, hrKeycloakId, hrEmail, 'AXIORA HR');
      await tx.membership.upsert({
        where: { userId_organizationId: { userId: hrUser.id, organizationId: organization.id } },
        update: { role: 'HR' },
        create: { userId: hrUser.id, organizationId: organization.id, role: 'HR' },
      });
    }
  });
}

const isMain = process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMain) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    await seedHrFoundation(prisma);
    console.log('Seeded AXIORA General Hospital HR foundation.');
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}
