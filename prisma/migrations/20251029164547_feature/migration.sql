-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'locked');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'active';
