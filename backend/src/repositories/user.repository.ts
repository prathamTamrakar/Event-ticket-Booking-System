import { Prisma, type User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError } from '../errors/AppError';

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
}

/**
 * Persistence operations for User records.
 */
export const userRepository = {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  async createUser(data: CreateUserData): Promise<User> {
    try {
      return await prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: 'USER',
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Email already in use');
      }
      throw error;
    }
  },
};
