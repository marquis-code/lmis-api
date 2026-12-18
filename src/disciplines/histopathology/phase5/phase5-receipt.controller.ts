import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/auth.decorators';
import { Phase5ReceiptService } from './phase5-receipt.service';

@ApiTags('Histopathology receipts and fixation')
@ApiBearerAuth()
@Controller('histopathology/receipts')
export class Phase5ReceiptController {
  constructor(private readonly receipts: Phase5ReceiptService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST', 'GROSSER')
  list(@Query('caseId') caseId?: string) { return this.receipts.list(caseId); }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST', 'GROSSER')
  get(@Param('id') id: string) { return this.receipts.get(id); }

  @Post()
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST', 'GROSSER')
  create(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.receipts.create(body, user.id);
  }
}
