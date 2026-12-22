import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive, Max } from 'class-validator';
import {
  EXCHANGE_RATE_SOURCES,
  type TripExchangeRateDto,
  type TripExchangeRatesDto,
} from '@chpli2/shared';

export class SetExchangeRateBody {
  @ApiProperty({ type: 'number', example: 0.1393 })
  @IsNumber({ maxDecimalPlaces: 8 })
  @IsPositive()
  @Max(1_000_000)
  rate!: number;
}

export class TripExchangeRateDtoSchema implements TripExchangeRateDto {
  @ApiProperty({ type: 'string' }) currency!: string;
  @ApiProperty({ type: 'string', nullable: true }) baseCurrency!: string | null;
  @ApiProperty({ type: 'number', nullable: true }) rate!: number | null;
  @ApiProperty({ type: 'string', enum: EXCHANGE_RATE_SOURCES, nullable: true })
  source!: TripExchangeRateDto['source'];
  @ApiProperty({ type: 'string', nullable: true }) updatedAt!: string | null;
}

export class TripExchangeRatesDtoSchema implements TripExchangeRatesDto {
  @ApiProperty({ type: 'string', nullable: true }) baseCurrency!: string | null;
  @ApiProperty({ type: [TripExchangeRateDtoSchema] }) rates!: TripExchangeRateDto[];
}
