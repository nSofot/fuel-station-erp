-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'PDF', 'VIDEO');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "profileImage" TEXT;
