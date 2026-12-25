/*
  Warnings:

  - A unique constraint covering the columns `[trackingReferenceHash]` on the table `EventSubmission` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "EventSubmission" ADD COLUMN     "trackingReferenceHash" TEXT;

-- CreateTable
CREATE TABLE "EventSubmissionStatusHistory" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "previousStatus" "EventSubmissionStatus",
    "newStatus" "EventSubmissionStatus" NOT NULL,
    "publicMessage" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventSubmissionStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventSubmissionStatusHistory_submissionId_createdAt_idx" ON "EventSubmissionStatusHistory"("submissionId", "createdAt");

-- CreateIndex
CREATE INDEX "EventSubmissionStatusHistory_changedById_idx" ON "EventSubmissionStatusHistory"("changedById");

-- CreateIndex
CREATE UNIQUE INDEX "EventSubmission_trackingReferenceHash_key" ON "EventSubmission"("trackingReferenceHash");

-- AddForeignKey
ALTER TABLE "EventSubmissionStatusHistory" ADD CONSTRAINT "EventSubmissionStatusHistory_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "EventSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventSubmissionStatusHistory" ADD CONSTRAINT "EventSubmissionStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;
