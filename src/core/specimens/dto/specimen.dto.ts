import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class SpecimenListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  caseId?: string;
}

export class RejectSpecimenDto {
  @ApiPropertyOptional({
    enum: [
      'MISLABELLED',
      'WRONG_CONTAINER',
      'FIXATION_DELAY',
      'INSUFFICIENT_TISSUE',
      'CONTAMINATION',
      'BROKEN_SLIDE',
      'LOST_IN_PROCESSING',
      'UNREPRESENTATIVE',
      'OTHER',
    ],
  })
  @IsOptional()
  @IsEnum([
    'MISLABELLED',
    'WRONG_CONTAINER',
    'FIXATION_DELAY',
    'INSUFFICIENT_TISSUE',
    'CONTAMINATION',
    'BROKEN_SLIDE',
    'LOST_IN_PROCESSING',
    'UNREPRESENTATIVE',
    'OTHER',
  ])
  reasonCode?: string;

  @ApiPropertyOptional({ example: 'Container leaked; tissue uninterpretable.' })
  @IsString()
  @MinLength(5)
  @MaxLength(1_000)
  reason!: string;
}


export class StoreSpecimenDto {
  @ApiProperty({ example: 'Archive room A / Shelf 3 / Box 12' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  location!: string;

  @ApiPropertyOptional({ example: '2031-12-31' })
  @IsOptional()
  @IsString()
  retentionUntil?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RetrieveSpecimenDto {
  @ApiPropertyOptional({ example: 'Requested for review by pathologist' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class DisposeSpecimenDto {
  @ApiProperty({ example: 'Retention period expired; approved by laboratory manager.' })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;
}
