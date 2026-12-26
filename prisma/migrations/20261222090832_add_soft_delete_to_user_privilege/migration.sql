-- AlterTable
ALTER TABLE "UserPrivilege" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "UserPrivilege_isDeleted_idx" ON "UserPrivilege"("isDeleted");
