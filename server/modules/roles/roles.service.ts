import { prisma } from '@server/lib/prisma';
import { AppError } from '@server/utils/AppError';
import type { CreateRoleInput, UpdateRoleInput } from './roles.schema';

function formatRole(role: {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
  permissions: Array<{
    permission: {
      id: string;
      name: string;
      description: string | null;
    };
  }>;
  _count?: {
    users: number;
  };
}) {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
    userCount: role._count?.users ?? 0,
    permissions: role.permissions.map((rp) => rp.permission),
  };
}

export async function listRoles() {
  const roles = await prisma.role.findMany({
    include: {
      permissions: {
        include: { permission: true },
      },
      _count: {
        select: { users: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return roles.map(formatRole);
}

export async function listPermissions() {
  return prisma.permission.findMany({
    orderBy: { name: 'asc' },
  });
}

export async function createRole(input: CreateRoleInput) {
  const existing = await prisma.role.findUnique({ where: { name: input.name } });
  if (existing) {
    throw new AppError('Role name already exists', 409);
  }

  const role = await prisma.role.create({
    data: {
      name: input.name,
      description: input.description || null,
      permissions: {
        create: input.permissionIds.map((permissionId) => ({
          permission: { connect: { id: permissionId } },
        })),
      },
    },
    include: {
      permissions: {
        include: { permission: true },
      },
      _count: {
        select: { users: true },
      },
    },
  });

  return formatRole(role);
}

export async function updateRole(id: string, input: UpdateRoleInput) {
  const existing = await prisma.role.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Role not found', 404);
  }

  if (existing.isSystem && input.name && input.name !== existing.name) {
    throw new AppError('System role names cannot be changed', 400);
  }

  if (input.name && input.name !== existing.name) {
    const nameTaken = await prisma.role.findUnique({ where: { name: input.name } });
    if (nameTaken) {
      throw new AppError('Role name already exists', 409);
    }
  }

  const role = await prisma.$transaction(async (tx) => {
    if (input.permissionIds !== undefined) {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      if (input.permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: input.permissionIds.map((permissionId) => ({
            roleId: id,
            permissionId,
          })),
        });
      }
    }

    return tx.role.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
      },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });
  });

  return formatRole(role);
}

export async function deleteRole(id: string) {
  const existing = await prisma.role.findUnique({
    where: { id },
    include: { _count: { select: { users: true } } },
  });

  if (!existing) {
    throw new AppError('Role not found', 404);
  }

  if (existing.isSystem) {
    throw new AppError('System roles cannot be deleted', 400);
  }

  if (existing._count.users > 0) {
    throw new AppError('Cannot delete a role that is assigned to users', 400);
  }

  await prisma.role.delete({ where: { id } });
}
