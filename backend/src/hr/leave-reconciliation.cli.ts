import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { LeaveService } from './leave.service.js';

async function main(): Promise<void> {
  const application = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const result = await application.get(LeaveService).reconcileApprovedLeaves();
    console.log(JSON.stringify(result));
    if (result.conflicts > 0) process.exitCode = 1;
  } finally {
    await application.close();
  }
}

void main().catch((error: unknown) => {
  console.error('Leave attendance reconciliation failed:', error);
  process.exitCode = 1;
});
