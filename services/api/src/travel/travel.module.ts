import { Module } from '@nestjs/common';
import { CalendarModule } from '../calendar/calendar.module';
import { TravelController } from './travel.controller';
import { TravelMapper } from './travel.mapper';
import { TravelActivitiesService } from './travel-activities.service';
import { TravelMealsService } from './travel-meals.service';
import { TravelNotesService } from './travel-notes.service';
import { TravelStaysService } from './travel-stays.service';
import { TravelPhotosService } from './travel-photos.service';
import { TravelExpensesService } from './travel-expenses.service';
import { TravelExchangeRatesService } from './travel-exchange-rates.service';
import { TravelImportsService } from './travel-imports.service';
import { TravelExportsService } from './travel-exports.service';
import { TravelPlacesService } from './travel-places.service';
import { TravelTransportsService } from './travel-transports.service';
import { TravelTripsService } from './travel-trips.service';

@Module({
  imports: [CalendarModule], // read-only CalendarSyncStatusService access
  controllers: [TravelController],
  providers: [
    TravelTripsService,
    TravelPlacesService,
    TravelTransportsService,
    TravelActivitiesService,
    TravelMealsService,
    TravelNotesService,
    TravelStaysService,
    TravelPhotosService,
    TravelExpensesService,
    TravelExchangeRatesService,
    TravelImportsService,
    TravelExportsService,
    TravelMapper,
  ],
})
export class TravelModule {}
