/*
  Warnings:

  - You are about to drop the column `memberReferrerBonusCredits` on the `referral_program_settings` table. All the data in the column will be lost.
  - You are about to drop the column `merchantAttributionDays` on the `referral_program_settings` table. All the data in the column will be lost.
  - You are about to drop the column `merchantCommissionPct` on the `referral_program_settings` table. All the data in the column will be lost.
  - You are about to drop the column `minimumTopupRupiah` on the `referral_program_settings` table. All the data in the column will be lost.
  - You are about to drop the column `newMemberBonusCredits` on the `referral_program_settings` table. All the data in the column will be lost.
  - You are about to drop the column `partnerCommissionRemainderRupiah` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `referralType` on the `users` table. All the data in the column will be lost.
  - You are about to drop the `partner_commissions` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `referral_rewards` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "BundlePaymentMethod" AS ENUM ('WALLET', 'QRIS');

-- CreateEnum
CREATE TYPE "BundlePurchaseStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "partner_commissions" DROP CONSTRAINT "partner_commissions_downloadOrderId_fkey";

-- DropForeignKey
ALTER TABLE "partner_commissions" DROP CONSTRAINT "partner_commissions_partnerUserId_fkey";

-- DropForeignKey
ALTER TABLE "referral_rewards" DROP CONSTRAINT "referral_rewards_downloadOrderId_fkey";

-- DropForeignKey
ALTER TABLE "referral_rewards" DROP CONSTRAINT "referral_rewards_referredUserId_fkey";

-- DropForeignKey
ALTER TABLE "referral_rewards" DROP CONSTRAINT "referral_rewards_referrerUserId_fkey";

-- AlterTable
ALTER TABLE "download_orders" ADD COLUMN     "bundleEntitlementId" TEXT;

-- AlterTable
ALTER TABLE "referral_program_settings" DROP COLUMN "memberReferrerBonusCredits",
DROP COLUMN "merchantAttributionDays",
DROP COLUMN "merchantCommissionPct",
DROP COLUMN "minimumTopupRupiah",
DROP COLUMN "newMemberBonusCredits",
ADD COLUMN     "firstTopupBonusPct" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "minFirstTopupRupiah" INTEGER NOT NULL DEFAULT 10000,
ADD COLUMN     "referrerMonthlyCapCredits" INTEGER,
ADD COLUMN     "referrerTopupPct" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "users" DROP COLUMN "partnerCommissionRemainderRupiah",
DROP COLUMN "referralType",
ADD COLUMN     "referralBonusRemainderRupiah" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "referralDisqualifiedAt" TIMESTAMP(3),
ADD COLUMN     "referralQualifiedAt" TIMESTAMP(3);

-- DropTable
DROP TABLE "partner_commissions";

-- DropTable
DROP TABLE "referral_rewards";

-- DropEnum
DROP TYPE "ReferralType";

-- CreateTable
CREATE TABLE "referral_topup_rewards" (
    "id" TEXT NOT NULL,
    "topupTransactionId" TEXT NOT NULL,
    "referredUserId" TEXT NOT NULL,
    "referrerUserId" TEXT,
    "rewardType" TEXT NOT NULL,
    "bonusCredits" INTEGER NOT NULL,
    "bonusRupiah" INTEGER NOT NULL DEFAULT 0,
    "percentage" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referral_topup_rewards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_bundles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceCredits" INTEGER NOT NULL,
    "validDays" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_bundles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_bundle_items" (
    "id" TEXT NOT NULL,
    "bundleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quota" INTEGER NOT NULL,

    CONSTRAINT "product_bundle_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bundle_purchases" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bundleId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "providerRef" TEXT,
    "paymentMethod" "BundlePaymentMethod" NOT NULL,
    "status" "BundlePurchaseStatus" NOT NULL DEFAULT 'PENDING',
    "priceCredits" INTEGER NOT NULL,
    "amountRupiah" INTEGER NOT NULL DEFAULT 0,
    "uniqueCode" INTEGER NOT NULL DEFAULT 0,
    "totalAmount" INTEGER NOT NULL DEFAULT 0,
    "qrisString" TEXT,
    "qrImageUrl" TEXT,
    "expiresAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bundle_purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bundle_entitlements" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bundlePurchaseId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quotaTotal" INTEGER NOT NULL,
    "quotaUsed" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bundle_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "referral_topup_rewards_topupTransactionId_key" ON "referral_topup_rewards"("topupTransactionId");

-- CreateIndex
CREATE INDEX "referral_topup_rewards_referredUserId_createdAt_idx" ON "referral_topup_rewards"("referredUserId", "createdAt");

-- CreateIndex
CREATE INDEX "referral_topup_rewards_referrerUserId_createdAt_idx" ON "referral_topup_rewards"("referrerUserId", "createdAt");

-- CreateIndex
CREATE INDEX "product_bundle_items_productId_idx" ON "product_bundle_items"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "product_bundle_items_bundleId_productId_key" ON "product_bundle_items"("bundleId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "bundle_purchases_orderId_key" ON "bundle_purchases"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "bundle_purchases_providerRef_key" ON "bundle_purchases"("providerRef");

-- CreateIndex
CREATE INDEX "bundle_purchases_userId_createdAt_idx" ON "bundle_purchases"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "bundle_purchases_bundleId_idx" ON "bundle_purchases"("bundleId");

-- CreateIndex
CREATE INDEX "bundle_entitlements_userId_productId_idx" ON "bundle_entitlements"("userId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "bundle_entitlements_bundlePurchaseId_productId_key" ON "bundle_entitlements"("bundlePurchaseId", "productId");

-- CreateIndex
CREATE INDEX "download_orders_bundleEntitlementId_idx" ON "download_orders"("bundleEntitlementId");

-- AddForeignKey
ALTER TABLE "download_orders" ADD CONSTRAINT "download_orders_bundleEntitlementId_fkey" FOREIGN KEY ("bundleEntitlementId") REFERENCES "bundle_entitlements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral_topup_rewards" ADD CONSTRAINT "referral_topup_rewards_topupTransactionId_fkey" FOREIGN KEY ("topupTransactionId") REFERENCES "topup_transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral_topup_rewards" ADD CONSTRAINT "referral_topup_rewards_referredUserId_fkey" FOREIGN KEY ("referredUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral_topup_rewards" ADD CONSTRAINT "referral_topup_rewards_referrerUserId_fkey" FOREIGN KEY ("referrerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_bundle_items" ADD CONSTRAINT "product_bundle_items_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "product_bundles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_bundle_items" ADD CONSTRAINT "product_bundle_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle_purchases" ADD CONSTRAINT "bundle_purchases_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle_purchases" ADD CONSTRAINT "bundle_purchases_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "product_bundles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle_entitlements" ADD CONSTRAINT "bundle_entitlements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle_entitlements" ADD CONSTRAINT "bundle_entitlements_bundlePurchaseId_fkey" FOREIGN KEY ("bundlePurchaseId") REFERENCES "bundle_purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle_entitlements" ADD CONSTRAINT "bundle_entitlements_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
