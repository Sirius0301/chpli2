import { ApiProperty } from '@nestjs/swagger';
import type {
  ImportBatchDto,
  ImportPreviewCounts,
  ImportPreviewDto,
  ImportPreviewItem,
} from '@chpli2/shared';

export class ImportPreviewCountsSchema implements ImportPreviewCounts {
  @ApiProperty({ type: 'integer' }) places!: number;
  @ApiProperty({ type: 'integer' }) transports!: number;
  @ApiProperty({ type: 'integer' }) activities!: number;
  @ApiProperty({ type: 'integer' }) meals!: number;
  @ApiProperty({ type: 'integer' }) notes!: number;
  @ApiProperty({ type: 'integer' }) stays!: number;
  @ApiProperty({ type: 'integer' }) photos!: number;
  @ApiProperty({ type: 'integer' }) expenses!: number;
}

export class ImportPreviewItemSchema implements ImportPreviewItem {
  @ApiProperty({ type: 'string' }) type!: ImportPreviewItem['type'];
  @ApiProperty({ type: 'string' }) title!: string;
  @ApiProperty({ type: 'string', nullable: true }) date!: string | null;
}

export class ImportPreviewDtoSchema implements ImportPreviewDto {
  @ApiProperty({ type: ImportPreviewCountsSchema }) counts!: ImportPreviewCountsSchema;
  @ApiProperty({ type: [ImportPreviewItemSchema] }) items!: ImportPreviewItemSchema[];
  @ApiProperty({ type: [String] }) mapping!: string[];
  @ApiProperty({ type: [String] }) warnings!: string[];
  @ApiProperty({ type: 'string', nullable: true }) sourceTextPreview!: string | null;
}

export class ImportBatchDtoSchema implements ImportBatchDto {
  @ApiProperty({ type: 'string' }) id!: string;
  @ApiProperty({ type: 'string' }) tripId!: string;
  @ApiProperty({ type: 'string' }) sourceType!: ImportBatchDto['sourceType'];
  @ApiProperty({ type: 'string' }) fileName!: string;
  @ApiProperty({ type: 'integer' }) sizeBytes!: number;
  @ApiProperty({ type: 'string' }) status!: ImportBatchDto['status'];
  @ApiProperty({ type: ImportPreviewDtoSchema }) preview!: ImportPreviewDtoSchema;
  @ApiProperty({ type: 'string', nullable: true }) importedAt!: string | null;
  @ApiProperty({ type: 'integer' }) importedCount!: number;
  @ApiProperty({ type: 'boolean' }) canUndo!: boolean;
  @ApiProperty({ type: 'string', nullable: true }) error!: string | null;
  @ApiProperty({ type: 'string' }) createdAt!: string;
  @ApiProperty({ type: 'string' }) updatedAt!: string;
}
