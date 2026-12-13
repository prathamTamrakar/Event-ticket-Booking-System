import { PrismaClient } from '@prisma/client';
import { env } from './env';

function resolveDatabaseUrl(): string {
  if (env.nodeEnv === 'test') {
    if (!env.testDatabaseUrl) {
      throw new Error('TEST_DATABASE_URL must be configured when NODE_ENV=test');
    }
    return env.testDatabaseUrl;
  }
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL must be configured');
  }
  return env.databaseUrl;
}

export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: resolveDatabaseUrl(),
    },
  },
});
