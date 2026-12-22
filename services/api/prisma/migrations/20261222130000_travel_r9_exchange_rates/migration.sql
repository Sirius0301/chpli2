-- Travel R9: per-trip manual exchange rates and saved expense conversion snapshots.

CREATE TABLE "TripExchangeRate" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "baseCurrency" VARCHAR(3) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "rate" DECIMAL(18,8) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TripExchangeRate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TripExchangeRate_tripId_baseCurrency_currency_key" ON "TripExchangeRate"("tripId", "baseCurrency", "currency");
CREATE INDEX "TripExchangeRate_tripId_baseCurrency_idx" ON "TripExchangeRate"("tripId", "baseCurrency");

ALTER TABLE "TripExchangeRate" ADD CONSTRAINT "TripExchangeRate_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Expense" ADD COLUMN "baseCurrency" VARCHAR(3),
ADD COLUMN "baseAmountMinor" INTEGER,
ADD COLUMN "exchangeRate" DECIMAL(18,8),
ADD COLUMN "rateSource" TEXT,
ADD COLUMN "rateAt" TIMESTAMP(3);
