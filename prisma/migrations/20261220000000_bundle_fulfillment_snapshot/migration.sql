ALTER TABLE "bundle_purchases" ADD COLUMN "fulfillmentSnapshot" JSONB;

-- Preserve the current bundle definition for outstanding legacy invoices.
UPDATE "bundle_purchases" AS p
SET "fulfillmentSnapshot" = jsonb_build_object(
  'name', b."name",
  'validDays', b."validDays",
  'items', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('productId', i."productId", 'quota', i."quota"))
    FROM "product_bundle_items" AS i WHERE i."bundleId" = b."id"
  ), '[]'::jsonb)
)
FROM "product_bundles" AS b
WHERE p."bundleId" = b."id" AND p."status" = 'PENDING';
