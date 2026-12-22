import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { hashPassword } from '../utils/passwordUtils';
import type { CreateStaffDTO } from '../validators/auth';
import type { SafeUser } from './authService';
import { toSafeUser } from './authService';

export const userService = {
  async getProfileById(userId: string): Promise<SafeUser> {
    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new AppError(404, 'User not found');
    }

    return toSafeUser(user);
  },

  async createStaff(dto: CreateStaffDTO): Promise<SafeUser> {
    const emailTaken = await prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } });
    if (emailTaken) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const phoneTaken = await prisma.user.findUnique({ where: { phone: dto.phone }, select: { id: true } });
    if (phoneTaken) {
      throw new AppError(409, 'An account with this phone number already exists');
    }

    const passwordHash = await hashPassword(dto.password);

    const staff = await prisma.user.create({
      data: {
        fullName: dto.fullName,
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        role: dto.role,
      },
    });

    return toSafeUser(staff);
  },
};