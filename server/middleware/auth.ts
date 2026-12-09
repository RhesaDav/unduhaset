import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@server/config/env';
import { prisma } from '@server/lib/prisma';
import { AppError } from '@server/utils/AppError';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: {
    id: string;
    name: string;
  };
  permissions: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      rawBody?: string;
    }
  }
}

interface JwtPayload {
  sub: string;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = req.cookies?.[env.COOKIE_NAME] as string | undefined;

  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
  } catch {
    throw new AppError('Invalid or expired authentication token', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError('User account not found or inactive', 401);
  }

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    role: {
      id: user.role.id,
      name: user.role.name,
    },
    permissions: user.role.permissions.map((rp) => rp.permission.name),
  };

  next();
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const hasAll = requiredPermissions.every((perm) => req.user?.permissions.includes(perm));
    if (!hasAll) {
      throw new AppError('You do not have permission to perform this action', 403);
    }

    next();
  };
}
