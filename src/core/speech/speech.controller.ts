import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/auth.decorators';
import { currentActor } from '../../common/utils/actor';
import { SpeechService } from './speech.service';
import { TranscribeDto } from './speech.dto';

@ApiTags('Speech')
@ApiBearerAuth()
@Controller('speech')
export class SpeechController {
  constructor(private readonly speech: SpeechService) {}

  @Post('transcribe')
  @Roles(
    'SUPER_ADMIN',
    'LAB_ADMIN',
    'PATHOLOGIST',
    'SCIENTIST',
    'TECHNOLOGIST',
    'RECEPTIONIST',
    'GROSSER',
    'PHLEBOTOMIST',
    'REFERRER',
  )
  transcribe(@Body() dto: TranscribeDto) {
    return this.speech.transcribe(dto, currentActor());
  }
}
