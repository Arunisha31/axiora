import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');

const pool = new Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const departments = [
  ['Human Resources', 'HR'], ['Administration', 'ADM'], ['General Medicine', 'MED'],
  ['Emergency', 'EMR'], ['Nursing', 'NUR'], ['Cardiology', 'CAR'], ['Pediatrics', 'PED'],
  ['Pharmacy', 'PHA'], ['Laboratory', 'LAB'], ['Finance', 'FIN'], ['IT and Support', 'IT'],
];
const statuses = ['ACTIVE', 'ACTIVE', 'ACTIVE', 'ACTIVE', 'ON_LEAVE', 'INACTIVE', 'ACTIVE'];
const types = ['FULL_TIME', 'FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'];

try {
  const organization = await prisma.organization.upsert({
    where: { slug: 'axiora-general-hospital' },
    update: { name: 'AXIORA General Hospital' },
    create: { name: 'AXIORA General Hospital', slug: 'axiora-general-hospital' },
  });
  const departmentRecords = [];
  for (const [name, code] of departments) {
    departmentRecords.push(await prisma.department.upsert({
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
    await prisma.employee.upsert({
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

  const hrKeycloakId = process.env.AXIORA_HR_KEYCLOAK_ID;
  if (hrKeycloakId) {
    const hrUser = await prisma.user.upsert({
      where: { keycloakId: hrKeycloakId },
      update: { email: process.env.AXIORA_HR_EMAIL ?? 'axiora.hr@example.local' },
      create: { keycloakId: hrKeycloakId, email: process.env.AXIORA_HR_EMAIL ?? 'axiora.hr@example.local', name: 'AXIORA HR' },
    });
    await prisma.membership.upsert({
      where: { userId_organizationId: { userId: hrUser.id, organizationId: organization.id } },
      update: { role: 'HR' },
      create: { userId: hrUser.id, organizationId: organization.id, role: 'HR' },
    });
  }
  console.log('Seeded AXIORA General Hospital HR foundation.');
} finally {
  await prisma.$disconnect();
  await pool.end();
}
