import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PRODUCT_CATALOG } from '../server/modules/products/productCatalog';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { name: 'users:read', description: 'Melihat daftar dan detail pengguna.' },
  { name: 'users:create', description: 'Menambahkan pengguna baru.' },
  { name: 'users:update', description: 'Mengubah data dan status pengguna.' },
  { name: 'users:delete', description: 'Menghapus pengguna.' },
  { name: 'roles:read', description: 'Melihat peran dan akses aplikasi.' },
  { name: 'roles:create', description: 'Membuat peran aplikasi.' },
  { name: 'roles:update', description: 'Mengubah peran dan aksesnya.' },
  { name: 'roles:delete', description: 'Menghapus peran khusus.' },
  { name: 'dashboard:read', description: 'Mengakses beranda aplikasi.' },
  { name: 'downloads:create', description: 'Mengecek tautan dan membuat order unduhan.' },
  { name: 'downloads:read', description: 'Melihat riwayat dan status unduhan sendiri.' },
  { name: 'wallet:read', description: 'Melihat saldo dan transaksi credit sendiri.' },
  { name: 'products:manage', description: 'Mengelola katalog produk dan nilai credit.' },
  { name: 'wallet:manage', description: 'Menambahkan credit ke wallet pengguna.' },
  { name: 'referrals:read', description: 'Melihat tautan referral dan reward sendiri.' },
  { name: 'referrals:manage', description: 'Mengatur bonus referral dan komisi partner.' },
  { name: 'promos:manage', description: 'Mengelola kode promo untuk top up.' },
  { name: 'rewards:manage', description: 'Mengatur hadiah harian pengguna.' },
  { name: 'chat:manage', description: 'Menangani percakapan customer service.' },
];

const OBSOLETE_PERMISSIONS = ['pricing:manage'];

// Provider IDs whose reseller cost is not confirmed in the Indofootage pricelist.
// Keep them inactive until the real providerCharge is verified, to avoid selling at a loss.
const UNVERIFIED_PROVIDER_IDS = new Set([
  'pngtree',
  'Lovepik',
  'Designbr',
  'uihut',
  'istockphoto_video_4k',
  'Istock video HDweb (720)',
]);

async function main(): Promise<void> {
  console.log('Seeding database...');

  const isProduction = process.env.NODE_ENV === 'production';
  const adminEmail = process.env.ADMIN_EMAIL ?? process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com';
  const adminPasswordValue = process.env.ADMIN_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME ?? 'Admin Pertama';
  if (
    isProduction &&
    (!adminPasswordValue || !(process.env.ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL))
  ) {
    throw new Error('Production seeding requires ADMIN_EMAIL and ADMIN_PASSWORD.');
  }

  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: perm.name },
      update: { description: perm.description },
      create: perm,
    });
  }

  const obsoletePermissions = await prisma.permission.findMany({
    where: { name: { in: OBSOLETE_PERMISSIONS } },
    select: { id: true },
  });
  if (obsoletePermissions.length) {
    const obsoleteIds = obsoletePermissions.map((permission) => permission.id);
    await prisma.rolePermission.deleteMany({ where: { permissionId: { in: obsoleteIds } } });
    await prisma.permission.deleteMany({ where: { id: { in: obsoleteIds } } });
  }

  const allPermissions = await prisma.permission.findMany();

  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    update: { description: 'Administrator dengan akses penuh ke sistem.', isSystem: true },
    create: {
      name: 'admin',
      description: 'Administrator dengan akses penuh ke sistem.',
      isSystem: true,
    },
  });

  const merchantRole = await prisma.role.upsert({
    where: { name: 'merchant' },
    update: {
      description: 'Partner yang mengajak pengguna dan memperoleh komisi credit.',
      isSystem: true,
    },
    create: {
      name: 'merchant',
      description: 'Partner yang mengajak pengguna dan memperoleh komisi credit.',
      isSystem: true,
    },
  });

  const memberRole = await prisma.role.upsert({
    where: { name: 'member' },
    update: { description: 'Member yang membeli dan mengunduh aset.', isSystem: true },
    create: {
      name: 'member',
      description: 'Member yang membeli dan mengunduh aset.',
      isSystem: true,
    },
  });

  // Migrate accounts created by the earlier starter seed from `user` to `member`.
  const legacyUserRole = await prisma.role.findUnique({ where: { name: 'user' } });
  if (legacyUserRole) {
    await prisma.user.updateMany({
      where: { roleId: legacyUserRole.id },
      data: { roleId: memberRole.id },
    });
    await prisma.rolePermission.deleteMany({ where: { roleId: legacyUserRole.id } });
    await prisma.role.delete({ where: { id: legacyUserRole.id } });
  }

  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRole.id,
          permissionId: perm.id,
        },
      },
      update: {},
      create: {
        roleId: adminRole.id,
        permissionId: perm.id,
      },
    });
  }

  const dashboardPerm = allPermissions.find((p) => p.name === 'dashboard:read');
  const memberPermissions = allPermissions.filter((p) =>
    [
      'dashboard:read',
      'downloads:create',
      'downloads:read',
      'wallet:read',
      'referrals:read',
    ].includes(p.name),
  );
  if (dashboardPerm) {
    for (const role of [merchantRole, memberRole]) {
      for (const permission of memberPermissions) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId: permission.id,
            },
          },
          update: {},
          create: {
            roleId: role.id,
            permissionId: permission.id,
          },
        });
      }
    }
  }

  const categoryNames = new Set<string>([
    ...PRODUCT_CATALOG.map((product) => product.category),
    'Source default',
  ]);
  const categoryByName = new Map<string, string>();
  for (const name of categoryNames) {
    const category = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    categoryByName.set(name, category.id);
  }

  for (const product of PRODUCT_CATALOG) {
    const isActive = !UNVERIFIED_PROVIDER_IDS.has(product.providerId);
    await prisma.product.upsert({
      where: { providerId: product.providerId },
      update: {
        name: product.label,
        categoryId: categoryByName.get(product.category) ?? null,
        priceCredits: product.price,
        isActive,
      },
      create: {
        name: product.label,
        providerId: product.providerId,
        categoryId: categoryByName.get(product.category) ?? null,
        priceCredits: product.price,
        isActive,
      },
    });
  }

  // Source-level fallback prices: the download provider identifies options by
  // opaque UUIDs, so products keyed by source name price every option of that
  // source. "<source>:stable" prices premium/stable variants explicitly.
  for (const product of [
    { providerId: 'freepik', label: 'Freepik', price: 5 },
    { providerId: 'envato', label: 'Envato Elements', price: 17 },
    { providerId: 'shutterstock', label: 'Shutterstock', price: 43 },
    { providerId: 'shutterstock:stable', label: 'Shutterstock (Stable)', price: 255 },
  ]) {
    await prisma.product.upsert({
      where: { providerId: product.providerId },
      update: {
        name: product.label,
        categoryId: categoryByName.get('Source default') ?? null,
        priceCredits: product.price,
        isActive: true,
      },
      create: {
        name: product.label,
        providerId: product.providerId,
        categoryId: categoryByName.get('Source default') ?? null,
        priceCredits: product.price,
        isActive: true,
      },
    });
  }

  await prisma.creditSetting.upsert({
    where: { id: 'default' },
    update: { rupiahPerCredit: 100 },
    create: { id: 'default', rupiahPerCredit: 100 },
  });

  await prisma.referralProgramSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      isActive: true,
      newMemberBonusCredits: 5,
      memberReferrerBonusCredits: 5,
      minimumTopupRupiah: 10_000,
      merchantCommissionPct: 10,
      merchantAttributionDays: 90,
    },
  });

  await prisma.dailyRewardSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      isActive: false,
      credits: 0,
      streakCycleDays: 7,
      streakBonusCredits: 0,
    },
  });

  const adminPassword = adminPasswordValue ?? '12345678';
  const hashedAdminPassword = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      password: hashedAdminPassword,
      roleId: adminRole.id,
      isActive: true,
    },
    create: {
      name: adminName,
      email: adminEmail,
      password: hashedAdminPassword,
      roleId: adminRole.id,
      isActive: true,
    },
  });

  if (!isProduction) {
    const memberEmail = process.env.USER_EMAIL ?? 'user@example.com';
    const memberName = process.env.USER_NAME ?? 'Ini User';
    const memberPassword = await bcrypt.hash(process.env.USER_PASSWORD ?? '12345678', 12);
    await prisma.user.upsert({
      where: { email: memberEmail },
      update: {
        name: memberName,
        password: memberPassword,
        roleId: memberRole.id,
        isActive: true,
      },
      create: {
        name: memberName,
        email: memberEmail,
        password: memberPassword,
        roleId: memberRole.id,
        isActive: true,
      },
    });
  }

  const usersWithoutReferralCode = await prisma.user.findMany({
    where: { referralCode: null },
    select: { id: true },
  });
  for (const user of usersWithoutReferralCode) {
    await prisma.user.update({
      where: { id: user.id },
      data: { referralCode: `AK-${user.id.toUpperCase()}` },
    });
  }

  const usersWithoutWallet = await prisma.user.findMany({
    where: { wallet: null },
    select: { id: true },
  });
  if (usersWithoutWallet.length) {
    await prisma.wallet.createMany({
      data: usersWithoutWallet.map((user) => ({ userId: user.id })),
      skipDuplicates: true,
    });
  }

  console.log('Database seeded successfully.');
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
