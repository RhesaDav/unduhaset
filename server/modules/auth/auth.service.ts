import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '@server/config/env';
import { prisma } from '@server/lib/prisma';
import { AppError } from '@server/utils/AppError';
import type { LoginInput, RegisterInput } from './auth.schema';

function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function formatUserResponse(user: {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: Date;
  role: {
    id: string;
    name: string;
    permissions: Array<{ permission: { name: string } }>;
  };
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    createdAt: user.createdAt,
    role: {
      id: user.role.id,
      name: user.role.name,
    },
    permissions: user.role.permissions.map((rp) => rp.permission.name),
  };
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError('Email is already registered', 409);
  }

  const defaultRole = await prisma.role.findUnique({ where: { name: 'member' } });
  if (!defaultRole) {
    throw new AppError('Default user role not found. Please run database seed.', 500);
  }

  let referrer: { id: string; referralType: 'MEMBER' | 'MERCHANT' } | null = null;
  const referralCode = input.referralCode?.trim().toUpperCase();
  if (referralCode) {
    const referralOwner = await prisma.user.findUnique({
      where: { referralCode },
      select: { id: true, role: { select: { name: true } } },
    });
    if (!referralOwner || referralOwner.role.name === 'admin') {
      throw new AppError('Kode referral tidak valid.', 400);
    }
    referrer = {
      id: referralOwner.id,
      referralType: referralOwner.role.name === 'merchant' ? 'MERCHANT' : 'MEMBER',
    };
  }

  const hashedPassword = await bcrypt.hash(input.password, 12);
  const newReferralCode = `AK-${randomBytes(6).toString('hex').toUpperCase()}`;

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        password: hashedPassword,
        roleId: defaultRole.id,
        referralCode: newReferralCode,
        referredByUserId: referrer?.id,
        referralType: referrer?.referralType,
      },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });
    await tx.wallet.create({ data: { userId: createdUser.id } });
    return createdUser;
  });

  const token = signToken(user.id);
  return { user: formatUserResponse(user), token };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: {
      role: {
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      },
    },
  });

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated', 403);
  }

  const isValidPassword = await bcrypt.compare(input.password, user.password);
  if (!isValidPassword) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user.id);
  return { user: formatUserResponse(user), token };
}
