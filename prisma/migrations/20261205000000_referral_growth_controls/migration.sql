CREATE TYPE "ReferralType" AS ENUM ('MEMBER', 'MERCHANT');

ALTER TABLE "users"
ADD COLUMN "partnerCommissionRemainderRupiah" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "referralType" "ReferralType";

UPDATE "users" AS referred
SET "referralType" = CASE WHEN referrer_role."name" = 'merchant' THEN 'MERCHANT'::"ReferralType" ELSE 'MEMBER'::"ReferralType" END
FROM "users" AS referrer
JOIN "roles" AS referrer_role ON referrer_role."id" = referrer."roleId"
WHERE referred."referredByUserId" = referrer."id";

ALTER TABLE "referral_program_settings"
ADD COLUMN "newMemberBonusCredits" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN "memberReferrerBonusCredits" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN "minimumTopupRupiah" INTEGER NOT NULL DEFAULT 10000,
ADD COLUMN "merchantAttributionDays" INTEGER NOT NULL DEFAULT 90;

UPDATE "referral_program_settings"
SET "newMemberBonusCredits" = "referralBonusCredits",
    "memberReferrerBonusCredits" = "referralBonusCredits";

ALTER TABLE "referral_program_settings" DROP COLUMN "referralBonusCredits";

ALTER TABLE "referral_program_settings"
RENAME COLUMN "partnerCommissionPct" TO "merchantCommissionPct";

ALTER TABLE "referral_program_settings"
ADD CONSTRAINT "referral_program_settings_new_member_bonus_check"
  CHECK ("newMemberBonusCredits" BETWEEN 0 AND 1000000),
ADD CONSTRAINT "referral_program_settings_referrer_bonus_check"
  CHECK ("memberReferrerBonusCredits" BETWEEN 0 AND 1000000),
ADD CONSTRAINT "referral_program_settings_minimum_topup_check"
  CHECK ("minimumTopupRupiah" BETWEEN 0 AND 10000000),
ADD CONSTRAINT "referral_program_settings_merchant_commission_check"
  CHECK ("merchantCommissionPct" BETWEEN 0 AND 100),
ADD CONSTRAINT "referral_program_settings_merchant_attribution_check"
  CHECK ("merchantAttributionDays" BETWEEN 0 AND 3650);

ALTER TABLE "partner_commissions"
ADD COLUMN "commissionRupiah" INTEGER NOT NULL DEFAULT 0;

UPDATE "partner_commissions"
SET "commissionRupiah" = "commissionCredits" * 100;
