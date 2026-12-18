import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CALCULATORS } from './calculators';
import { runCalculator, type CalculatorInputs } from './calculator-functions';
import { evaluateSerumIndices } from './serum-index';
import { resolveBackupProfile } from './backup-route';
import {
  AnalyzerOutageModelName,
  AnalyzerRouteModelName,
  ChemistryDilutionModelName,
  ChemistryEqaModelName,
  ChemistryInterferenceModelName,
  ChemistryReagentLotChangeModelName,
  ChemistryReflexLinkModelName,
  ChemistryRerunModelName,
  ChemistryTestConfigModelName,
  ChemistryTestConfigVersionModelName,
  PoctDeviceModelName,
  PoctImportModelName,
  TimedCollectionEventModelName,
  TimedCollectionModelName,
  UrinalysisImportModelName,
  UrinalysisReportModelName,
} from './chemistry-phase3.schema';
import { QcMaterialModelName, QcRunModelName } from '../../../core/qc/qc.schema';
import { TestRequestModelName } from '../../../core/test-requests/test-request.schema';
import { ResultSetModelName } from '../../../core/results/result.schema';
import { SpecimenModelName } from '../../../core/specimens/specimen.schema';

@Injectable()
export class ChemistryPhase3Service {
  constructor(
    @InjectModel(ChemistryTestConfigModelName) private readonly configModel: Model<any>,
    @InjectModel(ChemistryTestConfigVersionModelName) private readonly configVersionModel: Model<any>,
    @InjectModel(ChemistryInterferenceModelName) private readonly interferenceModel: Model<any>,
    @InjectModel(ChemistryDilutionModelName) private readonly dilutionModel: Model<any>,
    @InjectModel(ChemistryRerunModelName) private readonly rerunModel: Model<any>,
    @InjectModel(ChemistryReflexLinkModelName) private readonly reflexModel: Model<any>,
    @InjectModel(ChemistryEqaModelName) private readonly eqaModel: Model<any>,
    @InjectModel(ChemistryReagentLotChangeModelName) private readonly lotChangeModel: Model<any>,
    @InjectModel(UrinalysisImportModelName) private readonly urinalysisImportModel: Model<any>,
    @InjectModel(UrinalysisReportModelName) private readonly urinalysisReportModel: Model<any>,
    @InjectModel(PoctDeviceModelName) private readonly poctDeviceModel: Model<any>,
    @InjectModel(PoctImportModelName) private readonly poctImportModel: Model<any>,
    @InjectModel(TimedCollectionModelName) private readonly timedModel: Model<any>,
    @InjectModel(TimedCollectionEventModelName) private readonly timedEventModel: Model<any>,
    @InjectModel(AnalyzerRouteModelName) private readonly routeModel: Model<any>,
    @InjectModel(AnalyzerOutageModelName) private readonly outageModel: Model<any>,
    @InjectModel(QcRunModelName) private readonly qcRunModel: Model<any>,
    @InjectModel(QcMaterialModelName) private readonly qcMaterialModel: Model<any>,
    @InjectModel(TestRequestModelName) private readonly requestModel: Model<any>,
    @InjectModel(ResultSetModelName) private readonly resultModel: Model<any>,
    @InjectModel(SpecimenModelName) private readonly specimenModel: Model<any>,
  ) {}

  async configs() {
    return this.configModel.find({ active: true }).sort({ testCode: 1, version: -1 }).exec();
  }

  async config(testCode: string) {
    const row = await this.configModel
      .findOne({ testCode: testCode.toUpperCase(), active: true })
      .sort({ version: -1 })
      .exec();
    if (!row) throw new NotFoundException('Chemistry configuration not found.');
    return row;
  }

  async publishConfig(testCode: string, body: Record<string, unknown>, userId: string | null) {
    if (!Array.isArray(body.analyteConfigs) || body.analyteConfigs.length === 0) {
      throw new BadRequestException('analyteConfigs is required.');
    }
    const previous = await this.configModel
      .findOne({ testCode: testCode.toUpperCase(), active: true })
      .sort({ version: -1 })
      .exec();
    const version = (previous?.version ?? 0) + 1;
    if (previous) {
      previous.active = false;
      await previous.save();
    }
    const config = await this.configModel.create({
      testCode: testCode.toUpperCase(),
      testVersionId: body.testVersionId ?? null,
      version,
      active: true,
      effectiveFrom: body.effectiveFrom ? new Date(String(body.effectiveFrom)) : null,
      approvedBy: userId ? new Types.ObjectId(userId) : null,
      approvedAt: userId ? new Date() : null,
      analyteConfigs: body.analyteConfigs,
    });
    await this.configVersionModel.create({
      testCode: config.testCode,
      version,
      snapshot: {
        analyteConfigs: config.analyteConfigs,
        effectiveFrom: config.effectiveFrom,
        approvedBy: config.approvedBy,
      },
      createdBy: userId ? new Types.ObjectId(userId) : null,
    });
    return config;
  }

  async configVersions(testCode: string) {
    return this.configVersionModel
      .find({ testCode: testCode.toUpperCase() })
      .sort({ version: -1 })
      .exec();
  }

  async interference(specimenId: string) {
    if (!Types.ObjectId.isValid(specimenId)) throw new BadRequestException('Invalid specimen id.');
    const rows = await this.interferenceModel
      .find({ specimenId: new Types.ObjectId(specimenId) })
      .sort({ observedAt: -1 })
      .exec();
    return rows;
  }

  async recordInterference(specimenId: string, body: Record<string, unknown>) {
    if (!Types.ObjectId.isValid(specimenId)) throw new BadRequestException('Invalid specimen id.');
    const grades = {
      hemolysisGrade: Number(body.hemolysisGrade ?? 0),
      icterusGrade: Number(body.icterusGrade ?? 0),
      lipemiaGrade: Number(body.lipemiaGrade ?? 0),
    };
    const specimen = await this.specimenModel.findById(specimenId).exec();
    if (!specimen) throw new NotFoundException('Specimen not found.');
    const caseId = body.caseId && Types.ObjectId.isValid(String(body.caseId))
      ? new Types.ObjectId(String(body.caseId))
      : specimen.caseId;
    const requests = await this.requestModel.find({ caseId }).exec();
    const testCodes = (body.testCodes as string[] | undefined)?.map((code) => code.toUpperCase()) ??
      requests.map((request: any) => request.code);
    const flagged: string[] = [];
    const blocked: string[] = [];
    for (const code of new Set(testCodes)) {
      const config = await this.configModel
        .findOne({ testCode: code, active: true })
        .sort({ version: -1 })
        .exec();
      if (!config) continue;
      const result = evaluateSerumIndices(config.analyteConfigs ?? [], grades);
      if (result.action === 'FLAG') flagged.push(code);
      if (result.action === 'BLOCK') blocked.push(code);
    }
    return this.interferenceModel.create({
      specimenId: new Types.ObjectId(specimenId),
      caseId,
      analyzerProfileId: body.analyzerProfileId ?? null,
      ...grades,
      blockedTestCodes: blocked,
      flaggedTestCodes: flagged,
      source: body.source ?? 'MANUAL',
      rawMessageId: body.rawMessageId ?? null,
      notes: body.notes ?? null,
    });
  }

  async dilutions(resultId: string) {
    return this.dilutionModel.find({ resultId: this.oid(resultId) }).sort({ createdAt: -1 }).exec();
  }

  async createDilution(resultId: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.testCode || !body.analyteKey || !body.dilutionFactor) {
      throw new BadRequestException('testCode, analyteKey and dilutionFactor are required.');
    }
    return this.dilutionModel.create({
      resultId: this.oid(resultId),
      testCode: String(body.testCode).toUpperCase(),
      analyteKey: String(body.analyteKey),
      originalValue: body.originalValue ?? null,
      originalUnit: body.originalUnit ?? null,
      linearityHigh: body.linearityHigh ?? null,
      dilutionFactor: Number(body.dilutionFactor),
      dilutionMax: body.dilutionMax ?? null,
      status: 'REQUESTED',
      reason: body.reason ?? null,
      performedBy: userId ? new Types.ObjectId(userId) : null,
    });
  }

  async reruns(resultId: string) {
    return this.rerunModel.find({ resultId: this.oid(resultId) }).sort({ createdAt: -1 }).exec();
  }

  async createRerun(resultId: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.testCode || !body.analyteKey) throw new BadRequestException('testCode and analyteKey are required.');
    return this.rerunModel.create({
      resultId: this.oid(resultId),
      testCode: String(body.testCode).toUpperCase(),
      analyteKey: String(body.analyteKey),
      originalValue: body.originalValue ?? null,
      reason: body.reason ?? 'REPEAT_REQUEST',
      status: 'REQUESTED',
      performedBy: userId ? new Types.ObjectId(userId) : null,
    });
  }

  async reflexes(resultId: string) {
    const result = await this.resultId(resultId);
    return this.reflexModel.find({ parentTestRequestId: result.testRequestId }).exec();
  }

  private async resultId(resultId: string) {
    if (!Types.ObjectId.isValid(resultId)) throw new BadRequestException('Invalid result id.');
    const result = await this.resultModel.findById(resultId).exec();
    if (!result) throw new NotFoundException('Result not found.');
    return result;
  }

  calculators() {
    return CALCULATORS;
  }

  preview(code: string, input: CalculatorInputs) {
    const calculator = CALCULATORS.find((item) => item.code === code);
    if (!calculator) throw new NotFoundException('Calculator not found.');
    const result = runCalculator(code, input);
    if (!result) return { code, version: calculator.version, value: null, message: 'Inputs were insufficient or outside the calculator conditions.' };
    return { code, version: calculator.version, ...result, requiresClinicalSignOff: true };
  }

  async leveyJennings(materialId: string, from?: string, to?: string) {
    if (!Types.ObjectId.isValid(materialId)) throw new BadRequestException('Invalid material id.');
    const material = await this.qcMaterialModel.findById(materialId).exec();
    if (!material) throw new NotFoundException('QC material not found.');
    const filter: Record<string, unknown> = { materialId: new Types.ObjectId(materialId) };
    if (from || to) {
      filter.createdAt = {
        ...(from ? { $gte: new Date(from) } : {}),
        ...(to ? { $lte: new Date(to) } : {}),
      };
    }
    const runs = await this.qcRunModel.find(filter).sort({ createdAt: 1 }).exec();
    return {
      materialId,
      testCode: material.testCode,
      analyteKey: material.analyteKey,
      mean: material.targetMean,
      sd: material.targetSd,
      points: runs.map((run: any) => ({ at: run.createdAt, values: run.values ?? [], z: run.points ?? [], status: run.status, violations: run.violations ?? [] })),
    };
  }

  async eqas() {
    return this.eqaModel.find({}).sort({ createdAt: -1 }).limit(200).exec();
  }
  async createEqa(body: Record<string, unknown>) {
    if (!body.program || !body.cycle || !body.testCode) throw new BadRequestException('program, cycle and testCode are required.');
    return this.eqaModel.create({
      program: body.program, provider: body.provider ?? null, cycle: body.cycle,
      testCode: String(body.testCode).toUpperCase(), analyteKey: body.analyteKey ?? body.testCode,
      material: body.material ?? null, sampleName: body.sampleName ?? null,
      targetValue: body.targetValue ?? null, targetSd: body.targetSd ?? null,
      reportedValue: body.reportedValue ?? null, zScore: body.zScore ?? null,
    });
  }
  async submitEqa(id: string, userId: string | null) {
    return this.eqaModel.findByIdAndUpdate(this.oid(id), { status: 'SUBMITTED', submittedBy: userId ? new Types.ObjectId(userId) : null, submittedAt: new Date() }, { new: true }).exec();
  }

  async lotChanges() { return this.lotChangeModel.find({}).sort({ createdAt: -1 }).limit(200).exec(); }
  async verifyLotChange(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.lotChangeModel
      .findByIdAndUpdate(
        this.oid(id),
        {
          verificationMethod: body.verificationMethod ?? null,
          verificationResult: body.verificationResult ?? 'ACCEPTED',
          verifiedBy: userId ? new Types.ObjectId(userId) : null,
          approvedBy: body.approved ? (userId ? new Types.ObjectId(userId) : null) : null,
          approvedAt: body.approved ? new Date() : null,
        },
        { new: true },
      )
      .exec();
    if (!row) throw new NotFoundException('Reagent lot change not found.');
    return row;
  }
  async createLotChange(body: Record<string, unknown>, userId: string | null) {
    if (!body.testCode) throw new BadRequestException('testCode is required.');
    return this.lotChangeModel.create({
      testCode: String(body.testCode).toUpperCase(), analyteKey: body.analyteKey ?? null,
      previousLotId: body.previousLotId ? this.oid(String(body.previousLotId)) : null,
      newLotId: body.newLotId ? this.oid(String(body.newLotId)) : null,
      effectiveAt: body.effectiveAt ? new Date(String(body.effectiveAt)) : new Date(),
      verificationMethod: body.verificationMethod ?? null, verificationResult: body.verificationResult ?? null,
      verifiedBy: userId ? new Types.ObjectId(userId) : null, notes: body.notes ?? null,
    });
  }

  async urinalysisImports() { return this.urinalysisImportModel.find({}).sort({ createdAt: -1 }).limit(100).exec(); }
  async createUrinalysisImport(body: Record<string, unknown>, userId: string | null) {
    return this.urinalysisImportModel.create({
      profileId: body.profileId ?? null, deviceName: body.deviceName ?? null, fileFormat: body.fileFormat ?? 'MANUAL',
      rawPayload: body.rawPayload ?? null, rowCount: body.rowCount ?? 0, importedCount: body.importedCount ?? 0,
      failedCount: body.failedCount ?? 0, status: body.status ?? 'COMPLETED', errors: body.errors ?? [],
      importedBy: userId ? new Types.ObjectId(userId) : null,
    });
  }
  async urinalysisReport(caseId: string) { return this.urinalysisReportModel.findOne({ caseId: this.oid(caseId) }).sort({ createdAt: -1 }).exec(); }
  async saveUrinalysisReport(caseId: string, body: Record<string, unknown>, userId: string | null) {
    if (!Types.ObjectId.isValid(caseId) || !body.specimenId) throw new BadRequestException('caseId and specimenId are required.');
    return this.urinalysisReportModel.create({
      caseId: this.oid(caseId), specimenId: this.oid(String(body.specimenId)), resultId: body.resultId ? this.oid(String(body.resultId)) : null,
      method: body.method ?? 'BOTH', source: body.source ?? 'MANUAL', dipstick: body.dipstick ?? [],
      microscopy: body.microscopy ?? null, rawImportId: body.rawImportId ? this.oid(String(body.rawImportId)) : null,
      enteredBy: userId ? new Types.ObjectId(userId) : null,
    });
  }

  async poctDevices() { return this.poctDeviceModel.find({}).sort({ name: 1 }).exec(); }
  async createPoctDevice(body: Record<string, unknown>) {
    if (!body.name) throw new BadRequestException('name is required.');
    return this.poctDeviceModel.create({ name: body.name, manufacturer: body.manufacturer ?? null, model: body.model ?? null, serialNumber: body.serialNumber ?? null, location: body.location ?? null, connectionType: body.connectionType ?? 'FILE' });
  }
  async poctImports() { return this.poctImportModel.find({}).sort({ createdAt: -1 }).limit(100).exec(); }
  async createPoctImport(body: Record<string, unknown>, userId: string | null) {
    if (!body.deviceId) throw new BadRequestException('deviceId is required.');
    return this.poctImportModel.create({ deviceId: this.oid(String(body.deviceId)), caseId: body.caseId ? this.oid(String(body.caseId)) : null, patientId: body.patientId ? this.oid(String(body.patientId)) : null, sourceFormat: body.sourceFormat ?? 'FILE', rawPayload: body.rawPayload ?? null, status: body.status ?? 'COMPLETED', importedCount: body.importedCount ?? 0, failedCount: body.failedCount ?? 0, errors: body.errors ?? [], importedBy: userId ? new Types.ObjectId(userId) : null });
  }

  async timedCollections() { return this.timedModel.find({}).sort({ dueAt: 1 }).limit(200).exec(); }
  async createTimedCollection(body: Record<string, unknown>) {
    if (!body.type) throw new BadRequestException('type is required.');
    return this.timedModel.create({
      orderId: body.orderId ? this.oid(String(body.orderId)) : null, testRequestId: body.testRequestId ? this.oid(String(body.testRequestId)) : null,
      type: body.type, protocolVersion: body.protocolVersion ?? '1',
      startedAt: body.startedAt ? new Date(String(body.startedAt)) : null, dueAt: body.dueAt ? new Date(String(body.dueAt)) : null,
      specimenId: body.specimenId ? this.oid(String(body.specimenId)) : null,
      reminderOffsetsMinutes: body.reminderOffsetsMinutes ?? [], notes: body.notes ?? null,
    });
  }
  async timedCollection(id: string) { return this.timedModel.findById(this.oid(id)).exec(); }
  async addTimedEvent(id: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.eventType) throw new BadRequestException('eventType is required.');
    const eventAt = body.eventAt ? new Date(String(body.eventAt)) : new Date();
    const scheduledAt = body.scheduledAt ? new Date(String(body.scheduledAt)) : null;
    const event = await this.timedEventModel.create({ collectionId: this.oid(id), eventType: body.eventType, eventAt, scheduledAt, varianceMinutes: scheduledAt ? Math.round((eventAt.getTime() - scheduledAt.getTime()) / 60000) : null, performedBy: userId ? new Types.ObjectId(userId) : null, notes: body.notes ?? null });
    if (body.eventType === 'STARTED') await this.timedModel.findByIdAndUpdate(this.oid(id), { status: 'IN_PROGRESS', startedAt: eventAt }).exec();
    if (body.eventType === 'COMPLETED') await this.timedModel.findByIdAndUpdate(this.oid(id), { status: 'COMPLETED', completedAt: eventAt }).exec();
    return event;
  }

  async routes() { return this.routeModel.find({}).sort({ createdAt: -1 }).exec(); }
  async resolveRoute(primaryProfileId: string, testCode: string) {
    if (!primaryProfileId || !testCode) throw new BadRequestException('primaryProfileId and testCode are required.');
    const [routes, outages] = await Promise.all([
      this.routeModel.find({}).exec(),
      this.outageModel.find({}).exec(),
    ]);
    const backup = resolveBackupProfile(
      primaryProfileId,
      testCode,
      routes.map((route: any) => ({
        primaryProfileId: route.primaryProfileId,
        backupProfileId: route.backupProfileId,
        testCodes: route.testCodes ?? [],
        active: route.active,
      })),
      outages.map((outage: any) => ({ profileId: outage.profileId, status: outage.status })),
    );
    return { primaryProfileId, testCode: testCode.toUpperCase(), backupProfileId: backup };
  }
  async createRoute(body: Record<string, unknown>, userId: string | null) {
    if (!body.primaryProfileId || !body.backupProfileId) throw new BadRequestException('primaryProfileId and backupProfileId are required.');
    return this.routeModel.create({ primaryProfileId: body.primaryProfileId, backupProfileId: body.backupProfileId, testCodes: body.testCodes ?? [], active: body.active ?? true, effectiveFrom: body.effectiveFrom ? new Date(String(body.effectiveFrom)) : null, createdBy: userId ? new Types.ObjectId(userId) : null });
  }
  async outages() { return this.outageModel.find({}).sort({ startedAt: -1 }).limit(100).exec(); }
  async createOutage(body: Record<string, unknown>, userId: string | null) {
    if (!body.profileId) throw new BadRequestException('profileId is required.');
    return this.outageModel.create({ profileId: body.profileId, startedAt: body.startedAt ? new Date(String(body.startedAt)) : new Date(), reason: body.reason ?? null, status: 'OPEN' });
  }
  async resolveOutage(id: string, userId: string | null) {
    return this.outageModel.findByIdAndUpdate(this.oid(id), { status: 'RESOLVED', endedAt: new Date(), resolvedBy: userId ? new Types.ObjectId(userId) : null }, { new: true }).exec();
  }

  private oid(id: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid id.');
    return new Types.ObjectId(id);
  }
}
