-- AlterTable
ALTER TABLE "UserRole" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "UserRole_isDeleted_idx" ON "UserRole"("isDeleted");
