import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ROUTE_LEVELS,
  TRANSPORT_MODES,
  TRIP_PLACE_STATUSES,
  TRIP_STATUSES,
  type ActivityDto,
  type CalendarSyncStateDto,
  type ExpenseDto,
  type MealDto,
  type PhotoDto,
  type RouteEndpointDto,
  type StayDto,
  type RouteEndpointRef,
  type TransportDto,
  type TransportMode,
  type TripDayDto,
  type TripDto,
  type TripNoteDto,
  type TripPlaceDto,
  type TripPlaceStatus,
  type TripStatus,
  type TripSummaryDto,
} from '@chpli2/shared';
import {
  ActivityDtoSchema,
  MealDtoSchema,
  TripNoteDtoSchema,
} from './travel-itinerary.dto';
import { StayDtoSchema } from './travel-stay.dto';
import { PhotoDtoSchema } from './travel-photo.dto';
import { ExpenseDtoSchema } from './travel-expense.dto';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

export class ListTripsQuery {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @ApiPropertyOptional({ type: 'string', enum: TRIP_STATUSES })
  @IsOptional()
  @IsIn(TRIP_STATUSES as string[])
  status?: TripStatus;
}

export class CreateTripBody {
  @ApiProperty({ type: 'string', example: '2026 欧洲之旅' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ type: 'string', example: '2026-06-26' })
  @IsString()
  @Matches(DATE_KEY)
  startDate!: string;

  @ApiProperty({ type: 'string', example: '2026-07-15' })
  @IsString()
  @Matches(DATE_KEY)
  endDate!: string;

  @ApiPropertyOptional({ type: 'string', enum: TRIP_STATUSES, default: 'PLANNED' })
  @IsOptional()
  @IsIn(TRIP_STATUSES as string[])
  status?: TripStatus;

  @ApiPropertyOptional({ type: [String], default: [] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  travelers?: string[];

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  budgetMinor?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'EUR' })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  budgetCurrency?: string | null;
}

export class UpdateTripBody {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ type: 'string', example: '2026-06-26' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  startDate?: string;

  @ApiPropertyOptional({ type: 'string', example: '2026-07-15' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  endDate?: string;

  @ApiPropertyOptional({ type: 'string', enum: TRIP_STATUSES })
  @IsOptional()
  @IsIn(TRIP_STATUSES as string[])
  status?: TripStatus;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  travelers?: string[];

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  budgetMinor?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'EUR' })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  budgetCurrency?: string | null;
}

export class CreateTripPlaceBody {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  parentId?: string | null;

  @ApiProperty({ type: 'string', enum: ROUTE_LEVELS })
  @IsIn(ROUTE_LEVELS as string[])
  level!: RouteEndpointRef['level'];

  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'Europe/Berlin' })
  @IsOptional()
  @IsString()
  timezone?: string | null;

  @ApiPropertyOptional({ type: 'number', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number | null;

  @ApiPropertyOptional({ type: 'number', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  category?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  openHours?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingUrl?: string | null;

  @ApiPropertyOptional({ type: 'string', enum: TRIP_PLACE_STATUSES, nullable: true })
  @IsOptional()
  @IsIn(TRIP_PLACE_STATUSES as string[])
  status?: TripPlaceStatus | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class UpdateTripPlaceBody {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  parentId?: string | null;

  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'Europe/Berlin' })
  @IsOptional()
  @IsString()
  timezone?: string | null;

  @ApiPropertyOptional({ type: 'number', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number | null;

  @ApiPropertyOptional({ type: 'number', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  category?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  openHours?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingUrl?: string | null;

  @ApiPropertyOptional({ type: 'string', enum: TRIP_PLACE_STATUSES, nullable: true })
  @IsOptional()
  @IsIn(TRIP_PLACE_STATUSES as string[])
  status?: TripPlaceStatus | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class RouteEndpointRefBody implements RouteEndpointRef {
  @ApiProperty({ type: 'string', enum: ROUTE_LEVELS })
  @IsIn(ROUTE_LEVELS as string[])
  level!: RouteEndpointRef['level'];

  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  id!: string;
}

class TransportTimes {
  @ApiPropertyOptional({ type: 'string', nullable: true, example: '2026-12-01T09:30:00+01:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  plannedDepartureAt?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsISO8601({ strict: true })
  plannedArrivalAt?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsISO8601({ strict: true })
  actualDepartureAt?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsISO8601({ strict: true })
  actualArrivalAt?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'Europe/Berlin' })
  @IsOptional()
  @IsString()
  originTimezone?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'Europe/Zurich' })
  @IsOptional()
  @IsString()
  destinationTimezone?: string | null;
}

class TransportDetails extends TransportTimes {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  code?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingPlatform?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  confirmationCode?: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  priceMinor?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: 'EUR' })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  priceCurrency?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ type: 'boolean', default: true })
  @IsOptional()
  @IsBoolean()
  syncToCalendar?: boolean;
}

export class CreateTransportBody extends TransportDetails {
  @ApiProperty({ type: 'string', enum: TRANSPORT_MODES })
  @IsIn(TRANSPORT_MODES as string[])
  mode!: TransportMode;

  @ApiProperty({ type: RouteEndpointRefBody })
  @ValidateNested()
  @Type(() => RouteEndpointRefBody)
  origin!: RouteEndpointRefBody;

  @ApiProperty({ type: RouteEndpointRefBody })
  @ValidateNested()
  @Type(() => RouteEndpointRefBody)
  destination!: RouteEndpointRefBody;
}

export class UpdateTransportBody extends TransportDetails {
  @ApiPropertyOptional({ type: 'string', enum: TRANSPORT_MODES })
  @IsOptional()
  @IsIn(TRANSPORT_MODES as string[])
  mode?: TransportMode;

  @ApiPropertyOptional({ type: RouteEndpointRefBody })
  @IsOptional()
  @ValidateNested()
  @Type(() => RouteEndpointRefBody)
  origin?: RouteEndpointRefBody;

  @ApiPropertyOptional({ type: RouteEndpointRefBody })
  @IsOptional()
  @ValidateNested()
  @Type(() => RouteEndpointRefBody)
  destination?: RouteEndpointRefBody;
}

// ---------------------------------------------------------------------------
// Response schemas for OpenAPI
// ---------------------------------------------------------------------------

export class CalendarSyncStateDtoSchema implements CalendarSyncStateDto {
  @ApiProperty({ type: 'string' }) eventId!: string;
  @ApiProperty({ type: 'string' }) syncKey!: string;
  @ApiProperty({ type: 'string' }) syncedAt!: string;
  @ApiProperty({ type: 'string', enum: ['SYNCED', 'PENDING_DELETE'] })
  status!: CalendarSyncStateDto['status'];
}

export class RouteEndpointDtoSchema implements RouteEndpointDto {
  @ApiProperty({ type: 'string', enum: ROUTE_LEVELS }) level!: RouteEndpointDto['level'];
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) name!: string;
  @ApiPropertyOptional({ type: 'string', nullable: true }) cityId?: string;
  @ApiPropertyOptional({ type: 'string', nullable: true }) timezone?: string | null;
}

export class TripPlaceDtoSchema implements TripPlaceDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string', nullable: true }) parentId!: string | null;
  @ApiProperty({ type: 'string', enum: ROUTE_LEVELS }) level!: TripPlaceDto['level'];
  @ApiProperty({ type: 'string' }) name!: string;
  @ApiProperty({ type: 'string', nullable: true }) timezone!: string | null;
  @ApiProperty({ type: 'number', nullable: true }) latitude!: number | null;
  @ApiProperty({ type: 'number', nullable: true }) longitude!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) address!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) category!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) openHours!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) bookingUrl!: string | null;
  @ApiProperty({ type: 'string', enum: TRIP_PLACE_STATUSES, nullable: true })
  status!: TripPlaceStatus | null;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}

export class TripDayDtoSchema implements TripDayDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) date!: string;
  @ApiProperty({ type: 'string', nullable: true }) cityPlaceId!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) title!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
}

export class TripSummaryDtoSchema implements TripSummaryDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) title!: string;
  @ApiProperty({ type: 'string' }) startDate!: string;
  @ApiProperty({ type: 'string' }) endDate!: string;
  @ApiProperty({ type: 'string', enum: TRIP_STATUSES }) status!: TripStatus;
  @ApiProperty({ type: [String] }) travelers!: string[];
  @ApiProperty({ type: 'integer', nullable: true }) budgetMinor!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) budgetCurrency!: string | null;
  @ApiProperty({ type: 'integer' }) placeCount!: number;
  @ApiProperty({ type: 'integer' }) transportCount!: number;
  @ApiProperty({ type: 'integer' }) dayCount!: number;
  @ApiProperty({ type: 'integer' }) photoCount!: number;
  @ApiProperty({ type: 'string', nullable: true }) coverPhotoId!: string | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}

export class TransportDtoSchema implements TransportDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string', enum: TRANSPORT_MODES }) mode!: TransportMode;
  @ApiProperty({ type: 'string', nullable: true }) code!: string | null;
  @ApiProperty({ type: RouteEndpointDtoSchema }) origin!: RouteEndpointDto;
  @ApiProperty({ type: RouteEndpointDtoSchema }) destination!: RouteEndpointDto;
  @ApiProperty({ type: 'string', nullable: true }) plannedDepartureAt!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) plannedArrivalAt!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualDepartureAt!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualArrivalAt!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) originTimezone!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) destinationTimezone!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) bookingPlatform!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) confirmationCode!: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) priceMinor!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) priceCurrency!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'boolean' }) syncToCalendar!: boolean;
  @ApiProperty({
    nullable: true,
    type: CalendarSyncStateDtoSchema,
  })
  calendarSync!: CalendarSyncStateDto | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}

export class TripDtoSchema extends TripSummaryDtoSchema implements TripDto {
  @ApiProperty({ type: [TripDayDtoSchema] }) days!: TripDayDto[];
  @ApiProperty({ type: [TripPlaceDtoSchema] }) places!: TripPlaceDto[];
  @ApiProperty({ type: [TransportDtoSchema] }) transports!: TransportDto[];
  @ApiProperty({ type: [ActivityDtoSchema] }) activities!: ActivityDto[];
  @ApiProperty({ type: [MealDtoSchema] }) meals!: MealDto[];
  @ApiProperty({ type: [TripNoteDtoSchema] }) notes!: TripNoteDto[];
  @ApiProperty({ type: [StayDtoSchema] }) stays!: StayDto[];
  @ApiProperty({ type: [PhotoDtoSchema] }) photos!: PhotoDto[];
  @ApiProperty({ type: [ExpenseDtoSchema] }) expenses!: ExpenseDto[];
}
