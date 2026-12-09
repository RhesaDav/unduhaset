import { z } from 'zod';

export const roleIdParamSchema = z.object({
  id: z.string().min(1, 'Role ID is required'),
});

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(50)
    .toLowerCase(),
  description: z.string().trim().max(255).optional().default(''),
  permissionIds: z.array(z.string().min(1)).default([]),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(50)
    .toLowerCase()
    .optional(),
  description: z.string().trim().max(255).optional(),
  permissionIds: z.array(z.string().min(1)).optional(),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
