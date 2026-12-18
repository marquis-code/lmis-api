import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/auth.decorators';
import { HaematologyPhase4Service } from './haematology-phase4.service';
import { BloodBankService } from './blood-bank.service';

const CLINICAL = ['SUPER_ADMIN', 'LAB_ADMIN', 'SCIENTIST', 'TECHNOLOGIST', 'PATHOLOGIST'] as const;

@ApiTags('Haematology')
@ApiBearerAuth()
@Controller('haematology')
export class HaematologyPhase4Controller {
  constructor(private readonly haematology: HaematologyPhase4Service) {}

  @Get('test-configs') @Roles(...CLINICAL) configs() { return this.haematology.configs(); }
  @Post('test-configs/:testCode/versions') @Roles('SUPER_ADMIN', 'LAB_ADMIN') publishConfig(@Param('testCode') testCode: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.publishConfig(testCode, body, user.id); }
  @Post('test-configs/:id/approve') @Roles('SUPER_ADMIN', 'LAB_ADMIN') approveConfig(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.haematology.approveConfig(id, user.id); }
  @Get('test-configs/:testCode/versions') @Roles(...CLINICAL) configVersions(@Param('testCode') testCode: string) { return this.haematology.configVersions(testCode); }

  @Get('reference-ranges') @Roles(...CLINICAL) ranges(@Query('testCode') testCode?: string, @Query('analyteKey') analyteKey?: string) { return this.haematology.referenceRanges(testCode, analyteKey); }
  @Post('reference-ranges') @Roles('SUPER_ADMIN', 'LAB_ADMIN') createRange(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createReferenceRange(body, user.id); }
  @Get('clinical-events') @Roles(...CLINICAL) events(@Query('patientId') patientId?: string) { return this.haematology.clinicalEvents(patientId); }
  @Post('clinical-events') @Roles(...CLINICAL) createEvent(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createClinicalEvent(body, user.id); }

  @Get('reagent-lots') @Roles(...CLINICAL) lots() { return this.haematology.reagentLots(); }
  @Post('reagent-lots') @Roles('SUPER_ADMIN', 'LAB_ADMIN') createLot(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createReagentLot(body, user.id); }
  @Post('reagent-lots/:id/approve') @Roles('SUPER_ADMIN', 'LAB_ADMIN') approveLot(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.haematology.approveReagentLot(id, user.id); }
  @Get('coagulation-settings') @Roles(...CLINICAL) coag() { return this.haematology.coagSettings(); }
  @Post('coagulation-settings') @Roles('SUPER_ADMIN', 'LAB_ADMIN') createCoag(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createCoagSetting(body, user.id); }
  @Get('anticoagulation-plans') @Roles(...CLINICAL) plans(@Query('patientId') patientId?: string) { return this.haematology.anticoagulationPlans(patientId); }
  @Post('anticoagulation-plans') @Roles(...CLINICAL) createPlan(@Body() body: Record<string, unknown>) { return this.haematology.createAnticoagulationPlan(body); }
  @Post('calculations/inr') @Roles(...CLINICAL) inr(@Body() body: { ptSeconds?: number; mnptSeconds?: number; isi?: number }) { return this.haematology.inrPreview(body); }

  @Get('results/:resultId/cbc') @Roles(...CLINICAL) cbc(@Param('resultId') resultId: string) { return this.haematology.cbc(resultId); }
  @Post('results/:resultId/cbc') @Roles(...CLINICAL) saveCbc(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>) { return this.haematology.saveCbc(resultId, body); }
  @Post('results/:resultId/cbc/artifacts') @Roles(...CLINICAL) artifact(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>) { return this.haematology.addCbcArtifact(resultId, body); }
  @Get('results/:resultId/manual-differential') @Roles(...CLINICAL) diff(@Param('resultId') resultId: string) { return this.haematology.manualDifferential(resultId); }
  @Post('results/:resultId/manual-differential') @Roles(...CLINICAL) saveDiff(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.saveManualDifferential(resultId, body, user.id); }
  @Get('results/:resultId/smear-reviews') @Roles(...CLINICAL) reviews(@Param('resultId') resultId: string) { return this.haematology.smearReviews(resultId); }
  @Post('results/:resultId/smear-review') @Roles(...CLINICAL) createReview(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createSmearReview(resultId, body, user.id); }
  @Get('results/:resultId/delta-checks') @Roles(...CLINICAL) delta(@Param('resultId') resultId: string) { return this.haematology.deltaChecks(resultId); }
  @Post('results/:resultId/delta-checks') @Roles(...CLINICAL) createDelta(@Param('resultId') resultId: string, @Body() body: Record<string, unknown>) { return this.haematology.createDeltaCheck(resultId, body); }

  @Get('report-templates') @Roles(...CLINICAL) templates() { return this.haematology.templates(); }
  @Post('report-templates') @Roles('SUPER_ADMIN', 'LAB_ADMIN') createTemplate(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createTemplate(body, user.id); }
  @Get('special-reports') @Roles(...CLINICAL) special() { return this.haematology.specialReports(); }
  @Post('special-reports') @Roles(...CLINICAL) createSpecial(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.haematology.createSpecialReport(body, user.id); }
}

@ApiTags('Blood bank')
@ApiBearerAuth()
@Controller('blood-bank')
export class BloodBankController {
  constructor(private readonly bloodBank: BloodBankService) {}

  @Get('donors') @Roles(...CLINICAL) donors() { return this.bloodBank.donors(); }
  @Post('donors') @Roles(...CLINICAL) createDonor(@Body() body: Record<string, unknown>) { return this.bloodBank.createDonor(body); }
  @Get('donors/:id/deferrals') @Roles(...CLINICAL) deferrals(@Param('id') id: string) { return this.bloodBank.deferrals(id); }
  @Post('donors/:id/deferrals') @Roles(...CLINICAL) defer(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createDeferral(id, body, user.id); }
  @Post('donors/expire-deferrals') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') expireDeferrals() { return this.bloodBank.expireDeferrals(); }
  @Get('donations') @Roles(...CLINICAL) donations() { return this.bloodBank.donations(); }
  @Post('donations') @Roles(...CLINICAL) createDonation(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createDonation(body, user.id); }
  @Get('donations/:id/screenings') @Roles(...CLINICAL) screenings(@Param('id') id: string) { return this.bloodBank.screenings(id); }
  @Post('donations/:id/screenings') @Roles(...CLINICAL) screen(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createScreening(id, body, user.id); }
  @Get('units') @Roles(...CLINICAL) units() { return this.bloodBank.units(); }
  @Post('units') @Roles(...CLINICAL) createUnit(@Body() body: Record<string, unknown>) { return this.bloodBank.createUnit(body); }
  @Post('units/:id/processings') @Roles(...CLINICAL) process(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.processUnit(id, body, user.id); }
  @Get('units/:id/events') @Roles(...CLINICAL) unitEvents(@Param('id') id: string) { return this.bloodBank.unitEvents(id); }
  @Post('units/:id/events') @Roles(...CLINICAL) unitEvent(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createUnitEvent(id, body, user.id); }
  @Get('requests') @Roles(...CLINICAL) requests() { return this.bloodBank.requests(); }
  @Post('requests') @Roles(...CLINICAL) createRequest(@Body() body: Record<string, unknown>) { return this.bloodBank.createRequest(body); }
  @Post('requests/:id/type-determinations') @Roles(...CLINICAL) type(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createTypeDetermination(id, body, user.id); }
  @Post('requests/:id/antibody-screens') @Roles(...CLINICAL) antibody(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createAntibodyScreen(id, body, user.id); }
  @Post('requests/:id/crossmatch') @Roles(...CLINICAL) crossmatch(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createCrossmatch(id, body, user.id); }
  @Post('requests/:id/issue') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST', 'TECHNOLOGIST', 'SCIENTIST') issue(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.issue(id, body, user); }
  @Get('transfusions') @Roles(...CLINICAL) transfusions() { return this.bloodBank.transfusions(); }
  @Post('transfusions') @Roles(...CLINICAL) transfusion(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createTransfusion(body, user.id); }
  @Post('transfusions/:id/reaction') @Roles(...CLINICAL) reaction(@Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createReaction(id, body, user.id); }
  @Get('policies') @Roles(...CLINICAL) policies() { return this.bloodBank.policies(); }
  @Post('policies') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') policy(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createPolicy(body, user.id); }
  @Post('policies/:id/approve') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') approvePolicy(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.approvePolicy(id, user.id); }
  @Get('traceability/unit/:unitId') @Roles(...CLINICAL) trace(@Param('unitId') unitId: string) { return this.bloodBank.traceability(unitId); }
  @Get('competencies') @Roles(...CLINICAL) competencies() { return this.bloodBank.competencies(); }
  @Post('competencies') @Roles('SUPER_ADMIN', 'LAB_ADMIN', 'PATHOLOGIST') createCompetency(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) { return this.bloodBank.createCompetency(body, user.id); }
}
