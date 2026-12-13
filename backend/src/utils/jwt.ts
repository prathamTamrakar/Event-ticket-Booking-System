import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../errors/AppError';

export type UserRole = 'USER' | 'ADMIN';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

function getJwtSecret(): string {
  if (env.jwtSecret) {
    return env.jwtSecret;
  }
  if (env.nodeEnv === 'test') {
    return 'eventora-test-jwt-secret';
  }
  throw new Error('JWT_SECRET environment variable is not configured');
}

/**
 * Signs a JWT access token for an authenticated user.
 */
export function signAccessToken(
  payload: AccessTokenPayload,
  expiresIn: SignOptions['expiresIn'] = env.jwtExpiresIn as SignOptions['expiresIn'],
): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

/**
 * Verifies a JWT access token and returns its typed payload, or throws UnauthorizedError.
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
    ) {
      throw new UnauthorizedError('Invalid authentication token');
    }
    return {
      sub: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError('Invalid or expired authentication token');
  }
}
