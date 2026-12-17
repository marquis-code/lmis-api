import { Body, Controller, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Discipline } from '../../core/discipline/discipline.decorator';
import { Roles } from '../../common/decorators/auth.decorators';
import { currentActor } from '../../common/utils/actor';
import { MicrobiologyService } from './microbiology.service';

@ApiTags('Microbiology')
@ApiBearerAuth()
@Discipline('MICROBIOLOGY')
@Controller('micro')
export class MicrobiologyController {
  constructor(private readonly micro: MicrobiologyService) {}

  @Get('organisms')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  organisms() {
    return this.micro.organisms();
  }

  @Post('organisms')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  createOrganism(@Body() body: unknown) {
    return this.micro.createOrganism(body, currentActor());
  }

  @Get('antibiotics')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  antibiotics() {
    return this.micro.antibiotics();
  }

  @Post('antibiotics')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  createAntibiotic(@Body() body: unknown) {
    return this.micro.createAntibiotic(body, currentActor());
  }

  @Get('breakpoints')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  breakpoints(@Query('organism') organism?: string, @Query('antibiotic') antibiotic?: string) {
    return this.micro.breakpoints(organism, antibiotic);
  }

  @Post('breakpoints')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  createBreakpoint(@Body() body: unknown) {
    return this.micro.createBreakpoint(body, currentActor());
  }

  @Post('breakpoints/import')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  importBreakpoints(@Body() body: unknown) {
    return this.micro.importBreakpoints(body, currentActor());
  }

  @Post('breakpoints/:id/approve')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  approveBreakpoint(@Param('id') id: string) {
    return this.micro.approveBreakpoint(id, currentActor());
  }

  @Get('cultures')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  cultures(@Query('status') status?: string) {
    return this.micro.cultures(status);
  }

  @Post('cultures')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST')
  createCulture(@Body() body: unknown) {
    return this.micro.createCulture(body, currentActor());
  }

  @Post('specimens/receive')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST')
  receiveSpecimen(@Body() body: unknown) {
    return this.micro.receiveSpecimen(body, currentActor());
  }

  @Get('cultures/:id')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  culture(@Param('id') id: string) {
    return this.micro.culture(id);
  }

  @Get('cultures/:id/report')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  cultureReport(@Param('id') id: string) {
    return this.micro.report(id);
  }

  @Post('cultures/:id/approve')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST')
  approveCulture(@Param('id') id: string, @Body() body: unknown) {
    return this.micro.approveCulture(id, body, currentActor());
  }

  @Get('rules')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  rules() {
    return this.micro.rules();
  }

  @Post('rules')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST')
  createRule(@Body() body: unknown) {
    return this.micro.createRule(body, currentActor());
  }

  @Post('rules/:id/approve')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST')
  approveRule(@Param('id') id: string) {
    return this.micro.approveRule(id, currentActor());
  }

  @Patch('cultures/:id')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST', 'PATHOLOGIST')
  updateCulture(@Param('id') id: string, @Body() body: unknown) {
    return this.micro.updateCulture(id, body, currentActor());
  }

  @Post('cultures/:id/isolates')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST')
  addIsolate(@Param('id') id: string, @Body() body: unknown) {
    return this.micro.addIsolate(id, body, currentActor());
  }

  @Post('cultures/:id/ast')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST')
  ast(@Param('id') id: string, @Body() body: unknown) {
    return this.micro.susceptibility(id, body, currentActor());
  }

  @Get('antibiogram')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST', 'TECHNOLOGIST')
  antibiogram(@Query('from') from?: string, @Query('to') to?: string, @Query('ward') ward?: string) {
    return this.micro.antibiogram(from, to, ward);
  }

  @Post('whonet/approvals')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  approveWhonet(@Body() body: unknown) {
    return this.micro.approveWhonet(body, currentActor());
  }

  @Get('whonet/export/:approvalId')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST')
  async whonetLineList(
    @Param('approvalId') approvalId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const csv = await this.micro.whonetLineList(approvalId);
    response.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="whonet-line-list-anonymized.csv"',
    });
    return csv;
  }

  @Get('whonet')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'SCIENTIST')
  async whonet(
    @Res({ passthrough: true }) response: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('ward') ward?: string,
  ) {
    const csv = await this.micro.whonet(from, to, ward);
    response.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="whonet-export.csv"',
    });
    return csv;
  }
}
