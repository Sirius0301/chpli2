-- Travel v2 greenfield rebuild. The old Travel module was never used for real
-- data; the user explicitly allowed deleting its test data and keeping no
-- compatibility layer. Only Travel-owned rows/tables are touched.

-- Remove old calendar projections and outbox events produced by Travel.
DELETE FROM "CalendarEvent" WHERE "sourceModule" = 'travel';
DELETE FROM "OutboxEvent" WHERE "type" LIKE 'Transport%';

-- Drop legacy Travel model (the old algorithm had no server trip list and only
-- Trip + Transport). Country/City/Location were Travel-only reference tables.
DROP TABLE IF EXISTS "Transport" CASCADE;
DROP TABLE IF EXISTS "Trip" CASCADE;
DROP TABLE IF EXISTS "Location" CASCADE;
DROP TABLE IF EXISTS "City" CASCADE;
DROP TABLE IF EXISTS "Country" CASCADE;

-- CreateTable
CREATE TABLE "Trip" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "travelers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "budgetMinor" INTEGER,
    "budgetCurrency" VARCHAR(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Trip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripPlace" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "parentId" TEXT,
    "level" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timezone" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "address" TEXT,
    "category" TEXT,
    "openHours" TEXT,
    "bookingUrl" TEXT,
    "status" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TripPlace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripDay" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "cityPlaceId" TEXT,
    "title" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TripDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transport" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "code" TEXT,
    "originPlaceId" TEXT NOT NULL,
    "destinationPlaceId" TEXT NOT NULL,
    "plannedDepartureAt" TIMESTAMP(3),
    "plannedArrivalAt" TIMESTAMP(3),
    "actualDepartureAt" TIMESTAMP(3),
    "actualArrivalAt" TIMESTAMP(3),
    "originTimezone" TEXT,
    "destinationTimezone" TEXT,
    "bookingPlatform" TEXT,
    "confirmationCode" TEXT,
    "priceMinor" INTEGER,
    "priceCurrency" VARCHAR(3),
    "notes" TEXT,
    "syncToCalendar" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Trip_userId_idx" ON "Trip"("userId");
CREATE INDEX "Trip_userId_status_idx" ON "Trip"("userId", "status");
CREATE INDEX "TripPlace_tripId_idx" ON "TripPlace"("tripId");
CREATE INDEX "TripPlace_tripId_level_idx" ON "TripPlace"("tripId", "level");
CREATE INDEX "TripDay_tripId_idx" ON "TripDay"("tripId");
CREATE UNIQUE INDEX "TripDay_tripId_date_key" ON "TripDay"("tripId", "date");
CREATE INDEX "Transport_tripId_idx" ON "Transport"("tripId");
CREATE INDEX "Transport_tripId_plannedDepartureAt_idx" ON "Transport"("tripId", "plannedDepartureAt");

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TripPlace" ADD CONSTRAINT "TripPlace_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TripPlace" ADD CONSTRAINT "TripPlace_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "TripPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TripDay" ADD CONSTRAINT "TripDay_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TripDay" ADD CONSTRAINT "TripDay_cityPlaceId_fkey" FOREIGN KEY ("cityPlaceId") REFERENCES "TripPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_originPlaceId_fkey" FOREIGN KEY ("originPlaceId") REFERENCES "TripPlace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_destinationPlaceId_fkey" FOREIGN KEY ("destinationPlaceId") REFERENCES "TripPlace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
