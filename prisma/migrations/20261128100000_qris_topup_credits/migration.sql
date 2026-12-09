-- CreateEnum
CREATE TYPE "TopupStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'CANCELLED');

-- CreateTable
CREATE TABLE "topup_transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "providerRef" TEXT,
    "amount" INTEGER NOT NULL,
    "credits" INTEGER NOT NULL DEFAULT 0,
    "uniqueCode" INTEGER NOT NULL DEFAULT 0,
    "totalAmount" INTEGER NOT NULL,
    "status" "TopupStatus" NOT NULL DEFAULT 'PENDING',
    "qrisString" TEXT,
    "qrImageUrl" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topup_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "topup_transactions_orderId_key" ON "topup_transactions"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "topup_transactions_providerRef_key" ON "topup_transactions"("providerRef");

-- CreateIndex
CREATE INDEX "topup_transactions_userId_createdAt_idx" ON "topup_transactions"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "topup_transactions" ADD CONSTRAINT "topup_transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
