-- AlterEnum
ALTER TYPE "PromoType" ADD VALUE 'PRODUCT_FREE';
ALTER TYPE "PromoType" ADD VALUE 'PRODUCT_PERCENT';

-- AlterTable
ALTER TABLE "promo_codes" ADD COLUMN "productId" TEXT;

-- AlterTable
ALTER TABLE "download_orders" ADD COLUMN "discountCredits" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "promoCodeId" TEXT;

-- AlterTable
ALTER TABLE "promo_redemptions" ALTER COLUMN "topupTransactionId" DROP NOT NULL,
ADD COLUMN "downloadOrderId" TEXT;

-- CreateIndex
CREATE INDEX "promo_codes_productId_idx" ON "promo_codes"("productId");

-- CreateIndex
CREATE INDEX "download_orders_promoCodeId_idx" ON "download_orders"("promoCodeId");

-- CreateIndex
CREATE UNIQUE INDEX "promo_redemptions_downloadOrderId_key" ON "promo_redemptions"("downloadOrderId");

-- AddForeignKey
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_orders" ADD CONSTRAINT "download_orders_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "promo_codes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_downloadOrderId_fkey" FOREIGN KEY ("downloadOrderId") REFERENCES "download_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
