import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/auth.decorators';
import { Phase5ConfigService } from './phase5-config.service';

@ApiTags('Histopathology Phase 5 configuration')
@ApiBearerAuth()
@Controller('histopathology/config')
export class Phase5ConfigController {
  constructor(private readonly config: Phase5ConfigService) {}

  @Get(':type')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  list(@Param('type') type: string) { return this.config.list(type); }

  @Get(':type/:code/versions')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  versions(@Param('type') type: string, @Param('code') code: string) { return this.config.versions(type, code); }

  @Post(':type')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  create(@Param('type') type: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.config.create(type, body, user.id);
  }

  @Post('checklists/:id/confirm-licence')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  confirmLicence(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.config.confirmLicence(id, body, user.id);
  }

  @Post('checklists/seed')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  seedChecklists() { return this.config.seedChecklists(); }

  @Get('checklists/inactive')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  inactiveChecklists() { return this.config.inactiveChecklists(); }

  @Post('checklists/:id/confirm-staging')
  @Roles('PATHOLOGIST', 'SUPER_ADMIN')
  confirmStaging(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.config.confirmStaging(id, body, user.id); }

  @Post(':id/approve')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  approve(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.config.approve(id, body, user.id); }

  @Post(':id/retire')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  retire(@Param('id') id: string) { return this.config.retire(id); }
}
