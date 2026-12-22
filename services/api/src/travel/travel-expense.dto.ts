import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { EXPENSE_CATEGORIES, type ExpenseDto } from '@chpli2/shared';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

class ExpenseFields {
  @ApiProperty({ type: 'string', enum: EXPENSE_CATEGORIES })
  @IsString()
  @IsIn(EXPENSE_CATEGORIES)
  category!: ExpenseDto['category'];

  @ApiProperty({ type: 'integer', minimum: 0 })
  @IsInt()
  @Min(0)
  amountMinor!: number;

  @ApiProperty({ type: 'string', example: 'CNY' })
  @IsString()
  @Matches(CURRENCY)
  currency!: string;

  @ApiProperty({ type: 'string', example: '2026-06-27' })
  @IsString()
  @Matches(DATE_KEY)
  date!: string;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class CreateExpenseBody extends ExpenseFields {
  @ApiProperty({ type: 'string' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;
}

export class UpdateExpenseBody {
  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ type: 'string', enum: EXPENSE_CATEGORIES })
  @IsOptional()
  @IsString()
  @IsIn(EXPENSE_CATEGORIES)
  category?: ExpenseDto['category'];

  @ApiPropertyOptional({ type: 'integer', minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  amountMinor?: number;

  @ApiPropertyOptional({ type: 'string', example: 'CNY' })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY)
  currency?: string;

  @ApiPropertyOptional({ type: 'string', example: '2026-06-27' })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  date?: string;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class ExpenseDtoSchema implements ExpenseDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) title!: string;
  @ApiProperty({ type: 'string', enum: EXPENSE_CATEGORIES }) category!: ExpenseDto['category'];
  @ApiProperty({ type: 'integer' }) amountMinor!: number;
  @ApiProperty({ type: 'string' }) currency!: string;
  @ApiProperty({ type: 'string' }) date!: string;
  @ApiProperty({ type: 'string', nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) baseCurrency!: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) baseAmountMinor!: number | null;
  @ApiProperty({ type: 'number', nullable: true }) exchangeRate!: number | null;
  @ApiProperty({ type: 'string', nullable: true }) rateSource!: ExpenseDto['rateSource'];
  @ApiProperty({ type: 'string', nullable: true }) rateAt!: string | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}
