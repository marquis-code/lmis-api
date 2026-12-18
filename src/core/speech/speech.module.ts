import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { SpeechController } from './speech.controller';
import { SpeechService } from './speech.service';

@Module({
  imports: [AuditModule],
  controllers: [SpeechController],
  providers: [SpeechService],
})
export class SpeechModule {}
