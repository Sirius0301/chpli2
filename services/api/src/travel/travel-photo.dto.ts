import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import type { PhotoDto, RecentPhotoDto } from '@chpli2/shared';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export class UploadPhotoBody {
  @ApiProperty({ type: 'string', format: 'uuid', description: 'Client-generated id (idempotent upload)' })
  @IsString()
  @IsNotEmpty()
  id!: string;

  @ApiPropertyOptional({ type: 'string' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  uploadBatchId?: string;
}

export class UpdatePhotoBody {
  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  caption?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true, format: 'date-time' })
  @IsOptional()
  @IsString()
  @IsISO8601()
  takenAt?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(DATE_KEY)
  date?: string | null;

  @ApiPropertyOptional({ type: 'string', nullable: true })
  @IsOptional()
  @IsString()
  locationPlaceId?: string | null;

  @ApiPropertyOptional({ type: 'boolean' })
  @IsOptional()
  @IsBoolean()
  isCover?: boolean;

  @ApiPropertyOptional({ type: 'boolean' })
  @IsOptional()
  @IsBoolean()
  hidden?: boolean;
}

export class PhotoDtoSchema implements PhotoDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) fileName!: string;
  @ApiProperty({ type: 'string' }) mimeType!: string;
  @ApiProperty({ type: 'integer' }) sizeBytes!: number;
  @ApiProperty({ type: 'string', nullable: true }) caption!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) takenAt!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) date!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) locationPlaceId!: string | null;
  @ApiProperty({ type: 'boolean' }) isCover!: boolean;
  @ApiProperty({ type: 'boolean' }) hidden!: boolean;
  @ApiProperty({ type: 'string', nullable: true }) uploadBatchId!: string | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}

export class RecentPhotoDtoSchema extends PhotoDtoSchema implements RecentPhotoDto {
  @ApiProperty({ type: 'string' }) tripTitle!: string;
  @ApiProperty({ type: 'string' }) tripStartDate!: string;
  @ApiProperty({ type: 'string' }) tripEndDate!: string;
}
