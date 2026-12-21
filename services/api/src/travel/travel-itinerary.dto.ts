import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MEAL_TYPES,
  TRIP_TIME_SLOTS,
  type ActivityDto,
  type MealDto,
  type MealType,
  type TripNoteDto,
  type TripTimeSlot,
} from '@chpli2/shared';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

class ActivityFields {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, enum: TRIP_TIME_SLOTS })
  @IsOptional()
  @IsIn(TRIP_TIME_SLOTS as string[])
  timeSlot?: TripTimeSlot | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10080)
  durationMinutes?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  locationPlaceId?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingUrl?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  participants?: string[];

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  costMinor?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  costCurrency?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  actualDate?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, enum: TRIP_TIME_SLOTS })
  @IsOptional()
  @IsIn(TRIP_TIME_SLOTS as string[])
  actualTimeSlot?: TripTimeSlot | null;

  @ApiPropertyOptional({ type: 'number', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  actualNotes?: string | null;
}

export class CreateActivityBody extends ActivityFields {
  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ type: 'string', example: '2026-06-27' })
  @IsString()
  @Matches(DATE_KEY)
  date!: string;

  @ApiPropertyOptional({ type: 'integer', default: 0 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateActivityBody extends ActivityFields {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ type: 'string', example: '2026-06-27' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  date?: string;

  @ApiPropertyOptional({ type: 'integer' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

class MealFields {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  timeSlot?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  locationPlaceId?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingUrl?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  dishes?: string[];

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  pricePerPersonMinor?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  priceCurrency?: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  peopleCount?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  actualDate?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  actualTimeSlot?: string | null;

  @ApiPropertyOptional({ type: 'number', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  actualNotes?: string | null;
}

export class CreateMealBody extends MealFields {
  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  restaurant!: string;

  @ApiProperty({ type: 'string', enum: MEAL_TYPES })
  @IsIn(MEAL_TYPES as string[])
  mealType!: MealType;

  @ApiProperty({ type: 'string', example: '2026-06-27' })
  @IsString()
  @Matches(DATE_KEY)
  date!: string;

  @ApiPropertyOptional({ type: 'integer', default: 0 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateMealBody extends MealFields {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  restaurant?: string;

  @ApiPropertyOptional({ type: 'string', enum: MEAL_TYPES })
  @IsOptional()
  @IsIn(MEAL_TYPES as string[])
  mealType?: MealType;

  @ApiPropertyOptional({ type: 'string', example: '2026-06-27' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  date?: string;

  @ApiPropertyOptional({ type: 'integer' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

class TripNoteFields {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  date?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  locationPlaceId?: string | null;
}

export class CreateTripNoteBody extends TripNoteFields {
  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ type: 'string', default: '' })
  @IsOptional()
  @IsString()
  @MaxLength(100000)
  body?: string;
}

export class UpdateTripNoteBody extends TripNoteFields {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @MaxLength(100000)
  body?: string;
}

// ---------------------------------------------------------------------------
// Response schemas for OpenAPI
// ---------------------------------------------------------------------------

export class ActivityDtoSchema implements ActivityDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) title!: string;
  @ApiProperty({ type: 'string', nullable: true }) category!: string | null;
  @ApiProperty({ type: 'string' }) date!: string;
  @ApiProperty({ type: 'string', enum: TRIP_TIME_SLOTS, nullable: true })
  timeSlot!: TripTimeSlot | null;
  @ApiProperty({ type: 'integer', nullable: true }) durationMinutes!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) locationPlaceId!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) bookingUrl!: string | null;
  @ApiProperty({ type: [String] }) participants!: string[];
  @ApiProperty({ type: 'integer', nullable: true }) costMinor!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) costCurrency!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualDate!: string | null;
  @ApiProperty({ type: 'string', enum: TRIP_TIME_SLOTS, nullable: true })
  actualTimeSlot!: TripTimeSlot | null;
  @ApiProperty({ type: 'number', nullable: true }) rating!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualNotes!: string | null;
  @ApiProperty({ type: 'integer' }) sortOrder!: number;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}

export class MealDtoSchema implements MealDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) restaurant!: string;
  @ApiProperty({ type: 'string', enum: MEAL_TYPES }) mealType!: MealType;
  @ApiProperty({ type: 'string' }) date!: string;
  @ApiProperty({ type: 'string', nullable: true }) timeSlot!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) locationPlaceId!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) address!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) bookingUrl!: string | null;
  @ApiProperty({ type: [String] }) dishes!: string[];
  @ApiProperty({ type: 'integer', nullable: true }) pricePerPersonMinor!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) priceCurrency!: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) peopleCount!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) actualDate!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualTimeSlot!: string | null;
  @ApiProperty({ type: 'number', nullable: true }) rating!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualNotes!: string | null;
  @ApiProperty({ type: 'integer' }) sortOrder!: number;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}

export class TripNoteDtoSchema implements TripNoteDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) title!: string;
  @ApiProperty({ type: 'string' }) body!: string;
  @ApiProperty({ type: 'string', nullable: true }) date!: string | null;
  @ApiProperty({ type: [String] }) tags!: string[];
  @ApiProperty({ type: 'string', nullable: true }) locationPlaceId!: string | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}
