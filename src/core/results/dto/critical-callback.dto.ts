import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CriticalCallbackDto {
  @ApiPropertyOptional({ description: 'Analyte key for the critical value; omit if the result has one critical value.' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  analyteKey?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  contactedName!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactedRole?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactedPhone?: string;

  @ApiProperty({ enum: ['CALLED', 'CONFIRMED', 'UNSUCCESSFUL'] })
  @IsIn(['CALLED', 'CONFIRMED', 'UNSUCCESSFUL'])
  outcome!: 'CALLED' | 'CONFIRMED' | 'UNSUCCESSFUL';

  @ApiPropertyOptional({ description: 'Name of the person who confirmed receipt.' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  confirmedByName?: string;

  @ApiPropertyOptional({ example: '2026-12-18T09:30:00.000Z' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}T/, { message: 'confirmedAt must be an ISO timestamp.' })
  confirmedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
