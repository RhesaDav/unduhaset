import type { Request, Response } from 'express';
import { sendSuccess } from '@server/utils/apiResponse';
import * as rolesService from './roles.service';
import type { CreateRoleInput, UpdateRoleInput } from './roles.schema';

export async function list(_req: Request, res: Response): Promise<void> {
  const roles = await rolesService.listRoles();
  sendSuccess(res, roles, 'Roles retrieved successfully');
}

export async function listPermissions(_req: Request, res: Response): Promise<void> {
  const permissions = await rolesService.listPermissions();
  sendSuccess(res, permissions, 'Permissions retrieved successfully');
}

export async function create(req: Request, res: Response): Promise<void> {
  const role = await rolesService.createRole(req.body as CreateRoleInput);
  sendSuccess(res, role, 'Role created successfully', 201);
}

export async function update(req: Request, res: Response): Promise<void> {
  const role = await rolesService.updateRole(
    req.params.id as string,
    req.body as UpdateRoleInput,
  );
  sendSuccess(res, role, 'Role updated successfully');
}

export async function remove(req: Request, res: Response): Promise<void> {
  await rolesService.deleteRole(req.params.id as string);
  sendSuccess(res, null, 'Role deleted successfully');
}
