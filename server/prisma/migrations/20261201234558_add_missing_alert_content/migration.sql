-- CreateEnum
CREATE TYPE "MissingAlertStatus" AS ENUM ('ACTIVE', 'SIGHTED', 'FOUND', 'REUNITED', 'CLOSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ContentType" ADD VALUE 'MISSING_PERSON';
ALTER TYPE "ContentType" ADD VALUE 'MISSING_PET';
ALTER TYPE "ContentType" ADD VALUE 'SAFETY_ALERT';

-- AlterTable
ALTER TABLE "CommunityPost" ADD COLUMN     "alertStatus" "MissingAlertStatus",
ADD COLUMN     "clothingDescription" TEXT,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactName" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "lastSeenAt" TIMESTAMP(3),
ADD COLUMN     "lastSeenLocation" TEXT,
ADD COLUMN     "personAge" INTEGER,
ADD COLUMN     "personDescription" TEXT,
ADD COLUMN     "petBreed" TEXT,
ADD COLUMN     "petColor" TEXT,
ADD COLUMN     "petDescription" TEXT,
ADD COLUMN     "petName" TEXT,
ADD COLUMN     "petSpecies" TEXT;

-- CreateIndex
CREATE INDEX "CommunityPost_alertStatus_idx" ON "CommunityPost"("alertStatus");

-- CreateIndex
CREATE INDEX "CommunityPost_lastSeenAt_idx" ON "CommunityPost"("lastSeenAt");
