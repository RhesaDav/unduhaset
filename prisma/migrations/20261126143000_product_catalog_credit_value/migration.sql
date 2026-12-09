CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "category" TEXT,
    "priceCredits" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "products_priceCredits_check" CHECK ("priceCredits" > 0)
);

CREATE UNIQUE INDEX "products_providerId_key" ON "products"("providerId");

CREATE TABLE "credit_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "rupiahPerCredit" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "credit_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "credit_settings_rupiahPerCredit_check" CHECK ("rupiahPerCredit" IS NULL OR "rupiahPerCredit" > 0)
);

ALTER TABLE "download_quote_options"
    ADD COLUMN "productName" TEXT,
    ADD COLUMN "priceRupiah" INTEGER,
    ADD COLUMN "rupiahPerCredit" INTEGER,
    ADD COLUMN "productUpdatedAt" TIMESTAMP(3);

ALTER TABLE "download_orders"
    ADD COLUMN "priceRupiah" INTEGER,
    ADD COLUMN "rupiahPerCredit" INTEGER;
