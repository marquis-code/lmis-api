import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/auth.decorators';
import { Phase5ProcessingService } from './phase5-processing.service';

@ApiTags('Histopathology processing')
@ApiBearerAuth()
@Controller('histopathology')
export class Phase5ProcessingController {
  constructor(private readonly processing: Phase5ProcessingService) {}
  @Post('processing-runs') @Roles('TECHNOLOGIST', 'SCIENTIST', 'PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN')
  create(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.processing.create(body, user.id); }
  @Post('processing-runs/:id/start') @Roles('TECHNOLOGIST', 'SCIENTIST', 'PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN')
  start(@Param('id') id: string) { return this.processing.start(id); }
  @Post('processing-runs/:id/complete') @Roles('TECHNOLOGIST', 'SCIENTIST', 'PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN')
  complete(@Param('id') id: string) { return this.processing.complete(id); }
  @Post('blocks/:id/embed') @Roles('TECHNOLOGIST', 'SCIENTIST', 'PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN')
  embed(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.processing.embed(id, body, user.id); }
}
