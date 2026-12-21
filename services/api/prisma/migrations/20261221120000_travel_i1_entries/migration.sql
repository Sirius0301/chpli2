-- Travel I1: typed itinerary entries. Dates are local day keys stored as DATE;
-- planned/actual values stay separate so the recall view can fall back in code.

-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT,
    "date" DATE NOT NULL,
    "timeSlot" TEXT,
    "durationMinutes" INTEGER,
    "locationPlaceId" TEXT,
    "bookingUrl" TEXT,
    "participants" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "costMinor" INTEGER,
    "costCurrency" VARCHAR(3),
    "actualDate" DATE,
    "actualTimeSlot" TEXT,
    "rating" DOUBLE PRECISION,
    "notes" TEXT,
    "actualNotes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meal" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "restaurant" TEXT NOT NULL,
    "mealType" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "timeSlot" TEXT,
    "locationPlaceId" TEXT,
    "address" TEXT,
    "bookingUrl" TEXT,
    "dishes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pricePerPersonMinor" INTEGER,
    "priceCurrency" VARCHAR(3),
    "peopleCount" INTEGER,
    "actualDate" DATE,
    "actualTimeSlot" TEXT,
    "rating" DOUBLE PRECISION,
    "notes" TEXT,
    "actualNotes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Meal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripNote" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "date" DATE,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "locationPlaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TripNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Activity_tripId_date_idx" ON "Activity"("tripId", "date");
CREATE INDEX "Activity_tripId_sortOrder_idx" ON "Activity"("tripId", "sortOrder");
CREATE INDEX "Meal_tripId_date_idx" ON "Meal"("tripId", "date");
CREATE INDEX "Meal_tripId_sortOrder_idx" ON "Meal"("tripId", "sortOrder");
CREATE INDEX "TripNote_tripId_date_idx" ON "TripNote"("tripId", "date");

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_locationPlaceId_fkey" FOREIGN KEY ("locationPlaceId") REFERENCES "TripPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Meal" ADD CONSTRAINT "Meal_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Meal" ADD CONSTRAINT "Meal_locationPlaceId_fkey" FOREIGN KEY ("locationPlaceId") REFERENCES "TripPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TripNote" ADD CONSTRAINT "TripNote_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TripNote" ADD CONSTRAINT "TripNote_locationPlaceId_fkey" FOREIGN KEY ("locationPlaceId") REFERENCES "TripPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
