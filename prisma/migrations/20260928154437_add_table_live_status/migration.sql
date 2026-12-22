-- CreateEnum
CREATE TYPE "TableStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE');

-- AlterTable
ALTER TABLE "dining_tables" ADD COLUMN     "status" "TableStatus" NOT NULL DEFAULT 'AVAILABLE';
