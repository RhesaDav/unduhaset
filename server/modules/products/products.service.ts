import { Prisma } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { getCreditSetting } from '@server/modules/credit-settings/credit-settings.service';
import { AppError } from '@server/utils/AppError';
import type { CategoryInput, ProductInput, ProductQueryInput } from './products.schema';

const productInclude = {
  category: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

function rethrowProductError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new AppError('Provider ID sudah digunakan produk lain.', 409);
  }
  throw error;
}

const SORTABLE_FIELDS = {
  name: 'name',
  priceCredits: 'priceCredits',
  createdAt: 'createdAt',
} as const;

export async function listProducts(query: ProductQueryInput) {
  const { page, limit, search, categoryId, status, sortBy, sortDir } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ProductWhereInput = {
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { providerId: { contains: search, mode: 'insensitive' as const } },
            { category: { name: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
      : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(status === 'active' ? { isActive: true } : {}),
    ...(status === 'archived' ? { isActive: false } : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    sortBy === 'name'
      ? [{ name: sortDir }, { id: 'asc' }]
      : [{ [SORTABLE_FIELDS[sortBy]]: sortDir }, { name: 'asc' }, { id: 'asc' }];

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy,
      skip,
      take: Number(limit),
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Public price list for the landing page. Only exposes active products and
 * never any admin-only fields; includes the current rupiah-per-credit rate so
 * visitors can see an approximate price in rupiah.
 */
export async function listPublicProducts() {
  const [products, creditSetting] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        providerId: true,
        priceCredits: true,
        category: { select: { id: true, name: true } },
      },
      orderBy: [{ category: { name: 'asc' } }, { name: 'asc' }],
    }),
    getCreditSetting(),
  ]);

  return {
    products,
    rupiahPerCredit: creditSetting.rupiahPerCredit,
  };
}

export async function listCategories() {
  return prisma.category.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: true } } },
  });
}

export async function createCategory(input: CategoryInput) {
  try {
    return await prisma.category.create({ data: input });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('Kategori dengan nama ini sudah ada.', 409);
    }
    throw error;
  }
}

export async function updateCategory(id: string, input: CategoryInput) {
  try {
    return await prisma.category.update({ where: { id }, data: input });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('Kategori dengan nama ini sudah ada.', 409);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new AppError('Kategori tidak ditemukan.', 404);
    }
    throw error;
  }
}

export async function deleteCategory(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!category) throw new AppError('Kategori tidak ditemukan.', 404);
  if (category._count.products > 0) {
    throw new AppError(
      `Kategori masih dipakai ${category._count.products} produk. Pindahkan atau arsipkan produk dulu.`,
      409,
    );
  }
  await prisma.category.delete({ where: { id } });
}

export async function createProduct(input: ProductInput) {
  try {
    return await prisma.product.create({
      data: {
        name: input.name,
        providerId: input.providerId,
        categoryId: input.categoryId ?? null,
        priceCredits: input.priceCredits,
        isActive: input.isActive,
      },
      include: productInclude,
    });
  } catch (error) {
    rethrowProductError(error);
  }
}

export async function updateProduct(id: string, input: ProductInput) {
  try {
    return await prisma.product.update({
      where: { id },
      data: {
        name: input.name,
        providerId: input.providerId,
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        priceCredits: input.priceCredits,
        isActive: input.isActive,
      },
      include: productInclude,
    });
  } catch (error) {
    rethrowProductError(error);
  }
}

export async function archiveProduct(id: string) {
  try {
    return await prisma.product.update({
      where: { id },
      data: { isActive: false },
      include: productInclude,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new AppError('Produk tidak ditemukan.', 404);
    }
    throw error;
  }
}
