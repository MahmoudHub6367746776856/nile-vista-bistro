import { Role, type User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { hashPassword, verifyPassword } from '../utils/passwordUtils';
import { signAccessToken } from '../utils/jwtUtils';
import type { LoginDTO, RegisterDTO } from '../validators/auth';

export type SafeUser = Omit<User, 'passwordHash'>;

export function toSafeUser(user: User): SafeUser {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

export interface AuthResult {
  user: SafeUser;
  accessToken: string;
}

async function assertUniqueCredentials(email: string, phone: string): Promise<void> {
  const emailTaken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (emailTaken) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const phoneTaken = await prisma.user.findUnique({ where: { phone }, select: { id: true } });
  if (phoneTaken) {
    throw new AppError(409, 'An account with this phone number already exists');
  }
}

export const authService = {
  async register(dto: RegisterDTO): Promise<AuthResult> {
    await assertUniqueCredentials(dto.email, dto.phone);

    const passwordHash = await hashPassword(dto.password);

    const user = await prisma.user.create({
      data: {
        fullName: dto.fullName,
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        role: Role.CUSTOMER,
        dietaryNotes: dto.dietaryNotes,
      },
    });

    const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
    return { user: toSafeUser(user), accessToken };
  },

  async login(dto: LoginDTO): Promise<AuthResult> {
    const user = await prisma.user.findUnique({ where: { email: dto.email } });

    if (!user || !(await verifyPassword(dto.password, user.passwordHash))) {
      throw new AppError(401, 'Invalid email or password');
    }

    const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
    return { user: toSafeUser(user), accessToken };
  },
};