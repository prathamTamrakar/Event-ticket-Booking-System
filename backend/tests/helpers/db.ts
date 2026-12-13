import { env } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';

/**
 * Clears all tables in the isolated test database between integration tests.
 */
export async function resetDatabase(): Promise<void> {
  if (env.nodeEnv !== 'test' || !env.testDatabaseUrl.includes('eventora_test')) {
    throw new Error('Refusing to reset database outside the isolated eventora_test database');
  }

  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE',
  );
}

/**
 * Closes the shared Prisma client connection after test suites complete.
 */
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
