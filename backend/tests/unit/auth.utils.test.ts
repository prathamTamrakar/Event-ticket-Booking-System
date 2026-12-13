import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/utils/password';
import { signAccessToken, verifyAccessToken } from '../../src/utils/jwt';
import { UnauthorizedError } from '../../src/errors/AppError';

describe('Password utilities', () => {
  it('hashes passwords with bcrypt and verifies matching passwords', async () => {
    const plain = 'StrongPass123!';
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    expect(hash.startsWith('$2')).toBe(true);
    await expect(verifyPassword(plain, hash)).resolves.toBe(true);
  });

  it('rejects non-matching passwords', async () => {
    const hash = await hashPassword('StrongPass123!');
    await expect(verifyPassword('WrongPass123!', hash)).resolves.toBe(false);
  });
});

describe('JWT utilities', () => {
  it('signs and verifies an access token payload', () => {
    const token = signAccessToken({
      sub: 'user-123',
      email: 'alice@example.com',
      role: 'USER',
    });

    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe('user-123');
    expect(payload.email).toBe('alice@example.com');
    expect(payload.role).toBe('USER');
  });

  it('throws UnauthorizedError for an invalid token', () => {
    expect(() => verifyAccessToken('not-a-valid-jwt')).toThrow(UnauthorizedError);
  });

  it('throws UnauthorizedError for an expired token', () => {
    const expiredToken = signAccessToken(
      { sub: 'user-123', email: 'alice@example.com', role: 'USER' },
      '-1s',
    );
    expect(() => verifyAccessToken(expiredToken)).toThrow(UnauthorizedError);
  });
});
