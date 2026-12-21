-- CreateEnum
CREATE TYPE "HomepageSlidePlacement" AS ENUM ('HERO', 'COMMUNITY_BELT');

-- CreateTable
CREATE TABLE "HomepageSlide" (
    "id" TEXT NOT NULL,
    "placement" "HomepageSlidePlacement" NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mediaAssetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomepageSlide_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HomepageSlide_placement_isActive_sortOrder_idx" ON "HomepageSlide"("placement", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "HomepageSlide_placement_mediaAssetId_key" ON "HomepageSlide"("placement", "mediaAssetId");

-- AddForeignKey
ALTER TABLE "HomepageSlide" ADD CONSTRAINT "HomepageSlide_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
