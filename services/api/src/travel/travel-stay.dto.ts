import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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
import type { StayDto } from '@chpli2/shared';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

class StayFields {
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
  @MaxLength(80)
  roomType?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingPlatform?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  confirmationCode?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  bookingUrl?: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  priceMinor?: number | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  priceCurrency?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  cancellationPolicy?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  actualCheckInDate?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  actualCheckOutDate?: string | null;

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

export class CreateStayBody extends StayFields {
  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ type: 'string', example: '2026-06-27' })
  @IsString()
  @Matches(DATE_KEY)
  checkInDate!: string;

  @ApiProperty({ type: 'string', example: '2026-06-30' })
  @IsString()
  @Matches(DATE_KEY)
  checkOutDate!: string;

  @ApiPropertyOptional({ type: 'integer', default: 0 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateStayBody extends StayFields {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ type: 'string', example: '2026-06-27' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  checkInDate?: string;

  @ApiPropertyOptional({ type: 'string', example: '2026-06-30' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  checkOutDate?: string;

  @ApiPropertyOptional({ type: 'integer' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class StayDtoSchema implements StayDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) name!: string;
  @ApiProperty({ type: 'string', nullable: true }) locationPlaceId!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) address!: string | null;
  @ApiProperty({ type: 'string' }) checkInDate!: string;
  @ApiProperty({ type: 'string' }) checkOutDate!: string;
  @ApiProperty({ type: 'string', nullable: true }) roomType!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) bookingPlatform!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) confirmationCode!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) bookingUrl!: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) priceMinor!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) priceCurrency!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) cancellationPolicy!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualCheckInDate!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualCheckOutDate!: string | null;
  @ApiProperty({ type: 'number', nullable: true }) rating!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) actualNotes!: string | null;
  @ApiProperty({ type: 'integer' }) sortOrder!: number;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}
