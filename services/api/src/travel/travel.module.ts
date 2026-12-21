import { Module } from '@nestjs/common';
import { CalendarModule } from '../calendar/calendar.module';
import { TravelController } from './travel.controller';
import { TravelMapper } from './travel.mapper';
import { TravelPlacesService } from './travel-places.service';
import { TravelTransportsService } from './travel-transports.service';
import { TravelTripsService } from './travel-trips.service';

@Module({
  imports: [CalendarModule], // read-only CalendarSyncStatusService access
  controllers: [TravelController],
  providers: [TravelTripsService, TravelPlacesService, TravelTransportsService, TravelMapper],
})
export class TravelModule {}
