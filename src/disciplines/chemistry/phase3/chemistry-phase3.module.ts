import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { QcMaterialModelName, QcMaterialSchema, QcRunModelName, QcRunSchema } from '../../../core/qc/qc.schema';
import { TestRequestModelName, TestRequestSchema } from '../../../core/test-requests/test-request.schema';
import { ResultSetModelName, ResultSetSchema } from '../../../core/results/result.schema';
import { SpecimenModelName, SpecimenSchema } from '../../../core/specimens/specimen.schema';
import { ChemistryQualityControlController, ChemistryPhase3Controller } from './chemistry-phase3.controller';
import { ChemistryPhase3Service } from './chemistry-phase3.service';
import {
  AnalyzerOutageModelName, AnalyzerOutageSchema,
  AnalyzerRouteModelName, AnalyzerRouteSchema,
  ChemistryDilutionModelName, ChemistryDilutionSchema,
  ChemistryEqaModelName, ChemistryEqaSchema,
  ChemistryInterferenceModelName, ChemistryInterferenceSchema,
  ChemistryReagentLotChangeModelName, ChemistryReagentLotChangeSchema,
  ChemistryReflexLinkModelName, ChemistryReflexLinkSchema,
  ChemistryRerunModelName, ChemistryRerunSchema,
  ChemistryTestConfigModelName, ChemistryTestConfigSchema,
  ChemistryTestConfigVersionModelName, ChemistryTestConfigVersionSchema,
  PoctDeviceModelName, PoctDeviceSchema,
  PoctImportModelName, PoctImportSchema,
  TimedCollectionEventModelName, TimedCollectionEventSchema,
  TimedCollectionModelName, TimedCollectionSchema,
  UrinalysisImportModelName, UrinalysisImportSchema,
  UrinalysisReportModelName, UrinalysisReportSchema,
} from './chemistry-phase3.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ChemistryTestConfigModelName, schema: ChemistryTestConfigSchema },
      { name: ChemistryTestConfigVersionModelName, schema: ChemistryTestConfigVersionSchema },
      { name: ChemistryInterferenceModelName, schema: ChemistryInterferenceSchema },
      { name: ChemistryDilutionModelName, schema: ChemistryDilutionSchema },
      { name: ChemistryRerunModelName, schema: ChemistryRerunSchema },
      { name: ChemistryReflexLinkModelName, schema: ChemistryReflexLinkSchema },
      { name: ChemistryEqaModelName, schema: ChemistryEqaSchema },
      { name: ChemistryReagentLotChangeModelName, schema: ChemistryReagentLotChangeSchema },
      { name: UrinalysisImportModelName, schema: UrinalysisImportSchema },
      { name: UrinalysisReportModelName, schema: UrinalysisReportSchema },
      { name: PoctDeviceModelName, schema: PoctDeviceSchema },
      { name: PoctImportModelName, schema: PoctImportSchema },
      { name: TimedCollectionModelName, schema: TimedCollectionSchema },
      { name: TimedCollectionEventModelName, schema: TimedCollectionEventSchema },
      { name: AnalyzerRouteModelName, schema: AnalyzerRouteSchema },
      { name: AnalyzerOutageModelName, schema: AnalyzerOutageSchema },
      { name: QcMaterialModelName, schema: QcMaterialSchema },
      { name: QcRunModelName, schema: QcRunSchema },
      { name: TestRequestModelName, schema: TestRequestSchema },
      { name: ResultSetModelName, schema: ResultSetSchema },
      { name: SpecimenModelName, schema: SpecimenSchema },
    ]),
  ],
  controllers: [ChemistryPhase3Controller, ChemistryQualityControlController],
  providers: [ChemistryPhase3Service],
  exports: [ChemistryPhase3Service],
})
export class ChemistryPhase3Module {}
