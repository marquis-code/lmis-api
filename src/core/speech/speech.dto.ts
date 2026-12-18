import { IsBase64, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TranscribeDto {
  @ApiProperty({ description: 'Base64-encoded audio from the browser recorder.' })
  @IsBase64()
  @MaxLength(35_000_000)
  audioBase64!: string;

  @ApiPropertyOptional({ example: 'audio/webm;codecs=opus' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  mimeType?: string;
}
