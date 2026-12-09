import type { CookieOptions, Request, Response } from 'express';
import { env } from '@server/config/env';
import { sendSuccess } from '@server/utils/apiResponse';
import { loginUser, registerUser } from './auth.service';
import type { LoginInput, RegisterInput } from './auth.schema';

function getCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  };
}

export async function register(req: Request, res: Response): Promise<void> {
  const { user, token } = await registerUser(req.body as RegisterInput);
  res.cookie(env.COOKIE_NAME, token, getCookieOptions());
  sendSuccess(res, { user }, 'Registration successful', 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const { user, token } = await loginUser(req.body as LoginInput);
  res.cookie(env.COOKIE_NAME, token, getCookieOptions());
  sendSuccess(res, { user }, 'Login successful');
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
  sendSuccess(res, null, 'Logged out successfully');
}

export async function me(req: Request, res: Response): Promise<void> {
  sendSuccess(res, { user: req.user }, 'Current user retrieved');
}
