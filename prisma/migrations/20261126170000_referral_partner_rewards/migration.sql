ALTER TABLE "users"
    ADD COLUMN "referralCode" TEXT,
    ADD COLUMN "referredByUserId" TEXT;

UPDATE "users"
SET "referralCode" = 'AK-' || upper("id")
WHERE "referralCode" IS NULL;

CREATE UNIQUE INDEX "users_referralCode_key" ON "users"("referralCode");
CREATE INDEX "users_referredByUserId_idx" ON "users"("referredByUserId");
ALTER TABLE "users"
    ADD CONSTRAINT "users_referredByUserId_fkey"
    FOREIGN KEY ("referredByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP INDEX "wallet_transactions_downloadOrderId_type_key";
CREATE UNIQUE INDEX "wallet_transactions_userId_downloadOrderId_type_key"
    ON "wallet_transactions"("userId", "downloadOrderId", "type");

CREATE TABLE "referral_program_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "referralBonusCredits" INTEGER NOT NULL DEFAULT 0,
    "partnerCommissionPct" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "referral_program_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "referral_program_settings_bonus_check" CHECK ("referralBonusCredits" >= 0),
    CONSTRAINT "referral_program_settings_commission_check" CHECK ("partnerCommissionPct" BETWEEN 0 AND 100)
);

INSERT INTO "referral_program_settings" ("id", "isActive", "referralBonusCredits", "partnerCommissionPct")
VALUES ('default', false, 0, 0)
ON CONFLICT ("id") DO NOTHING;

CREATE TABLE "referral_rewards" (
    "id" TEXT NOT NULL,
    "referredUserId" TEXT NOT NULL,
    "referrerUserId" TEXT NOT NULL,
    "downloadOrderId" TEXT NOT NULL,
    "bonusCredits" INTEGER NOT NULL,
    "referrerCredits" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "referral_rewards_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "referral_rewards_bonus_check" CHECK ("bonusCredits" >= 0 AND "referrerCredits" >= 0)
);

CREATE UNIQUE INDEX "referral_rewards_referredUserId_key" ON "referral_rewards"("referredUserId");
CREATE UNIQUE INDEX "referral_rewards_downloadOrderId_key" ON "referral_rewards"("downloadOrderId");
CREATE INDEX "referral_rewards_referrerUserId_createdAt_idx" ON "referral_rewards"("referrerUserId", "createdAt");

CREATE TABLE "partner_commissions" (
    "id" TEXT NOT NULL,
    "partnerUserId" TEXT NOT NULL,
    "downloadOrderId" TEXT NOT NULL,
    "commissionCredits" INTEGER NOT NULL,
    "commissionPct" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "partner_commissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "partner_commissions_credit_check" CHECK ("commissionCredits" >= 0),
    CONSTRAINT "partner_commissions_percent_check" CHECK ("commissionPct" BETWEEN 0 AND 100)
);

CREATE UNIQUE INDEX "partner_commissions_downloadOrderId_key" ON "partner_commissions"("downloadOrderId");
CREATE INDEX "partner_commissions_partnerUserId_createdAt_idx" ON "partner_commissions"("partnerUserId", "createdAt");

ALTER TABLE "referral_rewards"
    ADD CONSTRAINT "referral_rewards_referredUserId_fkey" FOREIGN KEY ("referredUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "referral_rewards_referrerUserId_fkey" FOREIGN KEY ("referrerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "referral_rewards_downloadOrderId_fkey" FOREIGN KEY ("downloadOrderId") REFERENCES "download_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "partner_commissions"
    ADD CONSTRAINT "partner_commissions_partnerUserId_fkey" FOREIGN KEY ("partnerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "partner_commissions_downloadOrderId_fkey" FOREIGN KEY ("downloadOrderId") REFERENCES "download_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
