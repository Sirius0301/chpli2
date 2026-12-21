-- Travel I3: photo metadata only. Image bodies stay in object storage.

CREATE TABLE "Photo" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "caption" TEXT,
    "takenAt" TIMESTAMP(3),
    "date" DATE,
    "locationPlaceId" TEXT,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "uploadBatchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Photo_tripId_updatedAt_idx" ON "Photo"("tripId", "updatedAt");
CREATE INDEX "Photo_tripId_createdAt_idx" ON "Photo"("tripId", "createdAt");
CREATE INDEX "Photo_tripId_isCover_idx" ON "Photo"("tripId", "isCover");
CREATE INDEX "Photo_uploadBatchId_idx" ON "Photo"("uploadBatchId");

ALTER TABLE "Photo" ADD CONSTRAINT "Photo_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_locationPlaceId_fkey" FOREIGN KEY ("locationPlaceId") REFERENCES "TripPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
