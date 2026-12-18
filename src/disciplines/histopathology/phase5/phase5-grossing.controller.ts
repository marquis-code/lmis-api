import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/auth.decorators';
import { Phase5GrossingService } from './phase5-grossing.service';

const H = ['SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST', 'GROSSER'] as const;

@ApiTags('Histopathology grossing')
@ApiBearerAuth()
@Controller('histopathology')
export class Phase5GrossingController {
  constructor(private readonly grossing: Phase5GrossingService) {}

  @Get('gross-templates') @Roles(...H) templates() { return this.grossing.templates(); }
  @Get('gross-templates/:code/versions') @Roles(...H) versions(@Param('code') code: string) { return this.grossing.templateVersions(code); }
  @Post('gross-templates') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') createTemplate(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.createTemplate(body, user.id); }
  @Post('gross-templates/seed') @Roles('SUPER_ADMIN', 'LAB_ADMIN') seed(@CurrentUser() user: AuthenticatedUser) { return this.grossing.seedTemplates(user.id); }
  @Post('gross-templates/:id/approve') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') approveTemplate(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.grossing.approveTemplate(id, user.id); }
  @Post('gross-templates/:id/versions') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') updateTemplate(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.updateTemplate(id, body, user.id); }

  @Get('gross-records') @Roles(...H) records(@Query('caseId') caseId?: string) { return this.grossing.records(caseId); }
  @Get('gross-records/:id') @Roles(...H) record(@Param('id') id: string) { return this.grossing.getRecord(id); }
  @Post('gross-records') @Roles(...H) createRecord(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.createRecord(body, user.id); }
  @Post('gross-records/:id/update') @Roles(...H) updateRecord(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.updateRecord(id, body, user.id); }
  @Post('gross-records/:id/complete') @Roles(...H) complete(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.completeRecord(id, body, user.id); }
  @Post('gross-records/:id/dictation') @Roles(...H) dictation(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.setDictation(id, body, user.id); }
  @Post('gross-records/:id/dictation/review') @Roles('PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN') review(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.reviewDictation(id, body, user.id); }
  @Post('gross-records/:id/sign-out')
  @Roles('PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN')
  signOut(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.grossing.signOutRecord(id, user.id); }

  @Post('gross-records/:id/addendum')
  @Roles('PATHOLOGIST', 'LAB_ADMIN', 'SUPER_ADMIN')
  addendum(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.addendumRecord(id, body, user.id); }

  @Post('gross-records/:id/photos') @Roles(...H) photo(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.grossing.attachPhoto(id, body, user.id); }
}
