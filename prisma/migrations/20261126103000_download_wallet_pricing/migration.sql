CREATE TABLE "wallets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "wallets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "wallets_balance_nonnegative_check" CHECK ("balance" >= 0)
);

CREATE TABLE "wallet_transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "downloadOrderId" TEXT,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "pricing_rules" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "productId" TEXT NOT NULL DEFAULT '*',
    "creditsPerProviderUnit" DECIMAL(14,6) NOT NULL DEFAULT 1,
    "markupCredits" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "pricing_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "download_quotes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "thumbnail" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "download_quotes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "download_quote_options" (
    "id" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "providerCharge" DECIMAL(14,4) NOT NULL,
    "priceCredits" INTEGER,
    "pricingRuleUpdatedAt" TIMESTAMP(3),
    "selected" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "download_quote_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "download_orders" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "quoteId" TEXT,
    "quoteOptionId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "providerTaskId" TEXT,
    "url" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "thumbnail" TEXT,
    "productId" TEXT NOT NULL,
    "optionDescription" TEXT NOT NULL,
    "providerCharge" DECIMAL(14,4) NOT NULL,
    "priceCredits" INTEGER NOT NULL,
    "isDuplicated" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'submitting',
    "providerStatus" INTEGER,
    "output" JSONB,
    "failureMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "download_orders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "wallets_userId_key" ON "wallets"("userId");
CREATE UNIQUE INDEX "wallet_transactions_downloadOrderId_type_key" ON "wallet_transactions"("downloadOrderId", "type");
CREATE INDEX "wallet_transactions_userId_createdAt_idx" ON "wallet_transactions"("userId", "createdAt");
CREATE UNIQUE INDEX "pricing_rules_source_productId_key" ON "pricing_rules"("source", "productId");
CREATE INDEX "download_quotes_userId_createdAt_idx" ON "download_quotes"("userId", "createdAt");
CREATE UNIQUE INDEX "download_quote_options_quoteId_productId_key" ON "download_quote_options"("quoteId", "productId");
CREATE UNIQUE INDEX "download_orders_idempotencyKey_key" ON "download_orders"("idempotencyKey");
CREATE UNIQUE INDEX "download_orders_providerTaskId_key" ON "download_orders"("providerTaskId");
CREATE INDEX "download_orders_userId_createdAt_idx" ON "download_orders"("userId", "createdAt");

ALTER TABLE "wallets" ADD CONSTRAINT "wallets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "download_quotes" ADD CONSTRAINT "download_quotes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "download_quote_options" ADD CONSTRAINT "download_quote_options_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "download_quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "download_orders" ADD CONSTRAINT "download_orders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "download_orders" ADD CONSTRAINT "download_orders_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "download_quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "download_orders" ADD CONSTRAINT "download_orders_quoteOptionId_fkey" FOREIGN KEY ("quoteOptionId") REFERENCES "download_quote_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_downloadOrderId_fkey" FOREIGN KEY ("downloadOrderId") REFERENCES "download_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "wallets" ("id", "userId", "balance", "createdAt", "updatedAt")
SELECT 'wallet_' || "id", "id", 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "users"
ON CONFLICT ("userId") DO NOTHING;

INSERT INTO "pricing_rules" ("id", "source", "productId", "creditsPerProviderUnit", "markupCredits", "isActive", "createdAt", "updatedAt") VALUES
    ('pricing_freepik_default', 'freepik', '*', 1, 0, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('pricing_shutterstock_default', 'shutterstock', '*', 1, 0, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('pricing_envato_default', 'envato', '*', 1, 0, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("source", "productId") DO NOTHING;
