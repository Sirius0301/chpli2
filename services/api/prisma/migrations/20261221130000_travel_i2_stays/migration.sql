-- Travel I2: stays. Planned and actual date ranges stay separate; the recall
-- view can fall back to planned dates in application code.

CREATE TABLE "Stay" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "locationPlaceId" TEXT,
    "address" TEXT,
    "checkInDate" DATE NOT NULL,
    "checkOutDate" DATE NOT NULL,
    "roomType" TEXT,
    "bookingPlatform" TEXT,
    "confirmationCode" TEXT,
    "bookingUrl" TEXT,
    "priceMinor" INTEGER,
    "priceCurrency" VARCHAR(3),
    "cancellationPolicy" TEXT,
    "actualCheckInDate" DATE,
    "actualCheckOutDate" DATE,
    "rating" DOUBLE PRECISION,
    "notes" TEXT,
    "actualNotes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Stay_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Stay_tripId_checkInDate_idx" ON "Stay"("tripId", "checkInDate");
CREATE INDEX "Stay_tripId_sortOrder_idx" ON "Stay"("tripId", "sortOrder");

ALTER TABLE "Stay" ADD CONSTRAINT "Stay_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Stay" ADD CONSTRAINT "Stay_locationPlaceId_fkey" FOREIGN KEY ("locationPlaceId") REFERENCES "TripPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
