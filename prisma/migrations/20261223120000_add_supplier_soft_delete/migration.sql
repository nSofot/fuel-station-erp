ALTER TABLE "Supplier"
ADD COLUMN "isDeleted" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Supplier_isDeleted_idx" ON "Supplier"("isDeleted");
