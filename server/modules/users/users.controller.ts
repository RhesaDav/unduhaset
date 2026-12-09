import type { Request, Response } from 'express';
import { sendSuccess } from '@server/utils/apiResponse';
import * as usersService from './users.service';
import type { CreateUserInput, UpdateUserInput, UserQueryInput } from './users.schema';

export async function list(req: Request, res: Response): Promise<void> {
  const query = req.query as unknown as UserQueryInput;
  const { users, meta } = await usersService.listUsers(query);
  sendSuccess(res, users, 'Users retrieved successfully', 200, meta);
}

export async function getById(req: Request, res: Response): Promise<void> {
  const user = await usersService.getUserById(req.params.id as string);
  sendSuccess(res, user, 'User retrieved successfully');
}

export async function create(req: Request, res: Response): Promise<void> {
  const user = await usersService.createUser(req.body as CreateUserInput);
  sendSuccess(res, user, 'User created successfully', 201);
}

export async function update(req: Request, res: Response): Promise<void> {
  const user = await usersService.updateUser(req.params.id as string, req.body as UpdateUserInput);
  sendSuccess(res, user, 'User updated successfully');
}

export async function remove(req: Request, res: Response): Promise<void> {
  await usersService.deleteUser(req.params.id as string, req.user!.id);
  sendSuccess(res, null, 'User deleted successfully');
}
