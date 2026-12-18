import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/auth.decorators';
import { ChemistryPhase3Service } from './chemistry-phase3.service';
import type { CalculatorInputs } from './calculator-functions';

const CLINICAL_ROLES = ['SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST', 'PATHOLOGIST'] as const;

@ApiTags('Clinical Chemistry')
@ApiBearerAuth()
@Controller('chemistry')
export class ChemistryPhase3Controller {
  constructor(private readonly chemistry: ChemistryPhase3Service) {}

  @Get('test-configs')
  @Roles(...CLINICAL_ROLES)
  configs() { return this.chemistry.configs(); }

  @Get('test-configs/:testCode')
  @Roles(...CLINICAL_ROLES)
  config(@Param('testCode') testCode: string) { return this.chemistry.config(testCode); }

  @Post('test-configs/:testCode/versions')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  publishConfig(@Param('testCode') testCode: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.publishConfig(testCode, body, user.id);
  }

  @Get('test-configs/:testCode/versions')
  @Roles(...CLINICAL_ROLES)
  configVersions(@Param('testCode') testCode: string) { return this.chemistry.configVersions(testCode); }

  @Get('specimens/:specimenId/interference')
  @Roles(...CLINICAL_ROLES)
  interference(@Param('specimenId') specimenId: string) { return this.chemistry.interference(specimenId); }

  @Post('specimens/:specimenId/interference')
  @Roles(...CLINICAL_ROLES)
  recordInterference(@Param('specimenId') specimenId: string, @Body() body: Record<string, unknown>) {
    return this.chemistry.recordInterference(specimenId, body);
  }

  @Get('results/:resultId/dilutions')
  @Roles(...CLINICAL_ROLES)
  dilutions(@Param('resultId') resultId: string) { return this.chemistry.dilutions(resultId); }

  @Post('results/:resultId/dilutions')
  @Roles(...CLINICAL_ROLES)
  createDilution(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createDilution(resultId, body, user.id);
  }

  @Get('results/:resultId/reruns')
  @Roles(...CLINICAL_ROLES)
  reruns(@Param('resultId') resultId: string) { return this.chemistry.reruns(resultId); }

  @Post('results/:resultId/reruns')
  @Roles(...CLINICAL_ROLES)
  createRerun(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createRerun(resultId, body, user.id);
  }

  @Get('results/:resultId/reflexes')
  @Roles(...CLINICAL_ROLES)
  reflexes(@Param('resultId') resultId: string) { return this.chemistry.reflexes(resultId); }

  @Get('calculators')
  @Roles(...CLINICAL_ROLES)
  calculators() { return this.chemistry.calculators(); }

  @Post('calculations/preview')
  @Roles(...CLINICAL_ROLES)
  preview(@Body() body: { code: string; input: CalculatorInputs }) {
    return this.chemistry.preview(body.code, body.input ?? {});
  }

  @Get('eqa')
  @Roles(...CLINICAL_ROLES)
  eqas() { return this.chemistry.eqas(); }

  @Post('eqa')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST')
  createEqa(@Body() body: Record<string, unknown>) { return this.chemistry.createEqa(body); }

  @Post('eqa/:id/submit')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST')
  submitEqa(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.chemistry.submitEqa(id, user.id); }

  @Get('reagent-lot-changes')
  @Roles(...CLINICAL_ROLES)
  lotChanges() { return this.chemistry.lotChanges(); }

  @Post('reagent-lot-changes')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST')
  createLotChange(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createLotChange(body, user.id);
  }

  @Post('reagent-lot-changes/:id/verify')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST')
  verifyLotChange(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.verifyLotChange(id, body, user.id);
  }

  @Get('urinalysis/imports')
  @Roles(...CLINICAL_ROLES)
  urinalysisImports() { return this.chemistry.urinalysisImports(); }

  @Post('urinalysis/imports')
  @Roles(...CLINICAL_ROLES)
  createUrinalysisImport(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createUrinalysisImport(body, user.id);
  }

  @Get('urinalysis/:caseId')
  @Roles(...CLINICAL_ROLES)
  urinalysisReport(@Param('caseId') caseId: string) { return this.chemistry.urinalysisReport(caseId); }

  @Post('urinalysis/:caseId/microscopy')
  @Roles(...CLINICAL_ROLES)
  saveUrinalysisReport(@Param('caseId') caseId: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.saveUrinalysisReport(caseId, body, user.id);
  }

  @Get('poct/devices')
  @Roles(...CLINICAL_ROLES)
  poctDevices() { return this.chemistry.poctDevices(); }

  @Post('poct/devices')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  createPoctDevice(@Body() body: Record<string, unknown>) { return this.chemistry.createPoctDevice(body); }

  @Get('poct/imports')
  @Roles(...CLINICAL_ROLES)
  poctImports() { return this.chemistry.poctImports(); }

  @Post('poct/imports')
  @Roles(...CLINICAL_ROLES)
  createPoctImport(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createPoctImport(body, user.id);
  }

  @Get('timed-collections')
  @Roles(...CLINICAL_ROLES)
  timedCollections() { return this.chemistry.timedCollections(); }

  @Post('timed-collections')
  @Roles(...CLINICAL_ROLES)
  createTimedCollection(@Body() body: Record<string, unknown>) { return this.chemistry.createTimedCollection(body); }

  @Get('timed-collections/:id')
  @Roles(...CLINICAL_ROLES)
  timedCollection(@Param('id') id: string) { return this.chemistry.timedCollection(id); }

  @Post('timed-collections/:id/events')
  @Roles(...CLINICAL_ROLES)
  addTimedEvent(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.addTimedEvent(id, body, user.id);
  }

  @Get('analyzer-routes')
  @Roles(...CLINICAL_ROLES)
  routes() { return this.chemistry.routes(); }

  @Get('analyzer-routes/resolve')
  @Roles(...CLINICAL_ROLES)
  resolveRoute(@Query('primaryProfileId') primaryProfileId: string, @Query('testCode') testCode: string) {
    return this.chemistry.resolveRoute(primaryProfileId, testCode);
  }

  @Post('analyzer-routes')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  createRoute(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createRoute(body, user.id);
  }

  @Get('analyzer-outages')
  @Roles(...CLINICAL_ROLES)
  outages() { return this.chemistry.outages(); }

  @Post('analyzer-outages')
  @Roles(...CLINICAL_ROLES)
  createOutage(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.createOutage(body, user.id);
  }

  @Post('analyzer-outages/:id/resolve')
  @Roles('SUPER_ADMIN', 'LAB_ADMIN')
  resolveOutage(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.chemistry.resolveOutage(id, user.id);
  }
}

@ApiTags('Quality control')
@ApiBearerAuth()
@Controller('quality-control')
export class ChemistryQualityControlController {
  constructor(private readonly chemistry: ChemistryPhase3Service) {}

  @Get('levey-jennings')
  @Roles(...CLINICAL_ROLES)
  leveyJennings(@Query('materialId') materialId: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.chemistry.leveyJennings(materialId, from, to);
  }
}
