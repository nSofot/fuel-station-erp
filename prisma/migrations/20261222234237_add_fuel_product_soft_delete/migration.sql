-- AlterTable
ALTER TABLE "FuelProduct" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "FuelProduct_status_idx" ON "FuelProduct"("status");

-- CreateIndex
CREATE INDEX "FuelProduct_isDeleted_idx" ON "FuelProduct"("isDeleted");
