import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { calculateInr } from './haematology-phase4.rules';
import { hm } from './haematology-phase4.schema';

@Injectable()
export class HaematologyPhase4Service {
  constructor(
    @InjectModel(hm.testConfig.name) private readonly configModel: Model<any>,
    @InjectModel(hm.testConfigVersion.name) private readonly configVersionModel: Model<any>,
    @InjectModel(hm.referenceRange.name) private readonly rangeModel: Model<any>,
    @InjectModel(hm.clinicalEvent.name) private readonly eventModel: Model<any>,
    @InjectModel(hm.reagentLot.name) private readonly reagentLotModel: Model<any>,
    @InjectModel(hm.coagSettings.name) private readonly coagModel: Model<any>,
    @InjectModel(hm.anticoagPlan.name) private readonly planModel: Model<any>,
    @InjectModel(hm.cbcAnalysis.name) private readonly cbcModel: Model<any>,
    @InjectModel(hm.cbcArtifact.name) private readonly artifactModel: Model<any>,
    @InjectModel(hm.manualDifferential.name) private readonly diffModel: Model<any>,
    @InjectModel(hm.smearReview.name) private readonly smearModel: Model<any>,
    @InjectModel(hm.deltaCheck.name) private readonly deltaModel: Model<any>,
    @InjectModel(hm.reportTemplate.name) private readonly templateModel: Model<any>,
    @InjectModel(hm.specialReport.name) private readonly specialModel: Model<any>,
  ) {}

  async configs() { return this.configModel.find({}).sort({ testCode: 1, version: -1 }).exec(); }
  async publishConfig(testCode: string, body: Record<string, unknown>, userId: string | null) {
    const version = (await this.configModel.countDocuments({ testCode: testCode.toUpperCase() })) + 1;
    return this.configModel.create({ testCode: testCode.toUpperCase(), version, status: 'DRAFT', analyteConfigs: body.analyteConfigs ?? [], testVersionId: body.testVersionId ?? null, changeReason: body.changeReason ?? null, effectiveFrom: body.effectiveFrom ? new Date(String(body.effectiveFrom)) : null, approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: userId ? new Date() : null });
  }
  async approveConfig(id: string, userId: string | null) {
    const row = await this.configModel.findByIdAndUpdate(this.oid(id), { status: 'ACTIVE', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: new Date() }, { new: true }).exec();
    if (!row) throw new NotFoundException('Haematology configuration not found.');
    return row;
  }
  async configVersions(testCode: string) { return this.configModel.find({ testCode: testCode.toUpperCase() }).sort({ version: -1 }).exec(); }

  async referenceRanges(testCode?: string, analyteKey?: string) {
    const filter: Record<string, unknown> = {};
    if (testCode) filter.testCode = testCode.toUpperCase();
    if (analyteKey) filter.analyteKey = analyteKey;
    return this.rangeModel.find(filter).sort({ version: -1 }).limit(300).exec();
  }
  async createReferenceRange(body: Record<string, unknown>, userId: string | null) {
    if (!body.testCode || !body.analyteKey) throw new BadRequestException('testCode and analyteKey are required.');
    const version = (await this.rangeModel.countDocuments({ testCode: String(body.testCode).toUpperCase(), analyteKey: String(body.analyteKey) })) + 1;
    return this.rangeModel.create({ testCode: String(body.testCode).toUpperCase(), analyteKey: String(body.analyteKey), version, ranges: body.ranges ?? [], status: 'DRAFT', changeReason: body.changeReason ?? null, approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: userId ? new Date() : null });
  }
  async clinicalEvents(patientId?: string) {
    const filter: Record<string, unknown> = {};
    if (patientId && Types.ObjectId.isValid(patientId)) filter.patientId = new Types.ObjectId(patientId);
    return this.eventModel.find(filter).sort({ eventDate: -1 }).limit(200).exec();
  }
  async createClinicalEvent(body: Record<string, unknown>, userId: string | null) {
    if (!body.patientId || !body.eventType || !body.eventDate) throw new BadRequestException('patientId, eventType and eventDate are required.');
    return this.eventModel.create({ patientId: this.oid(String(body.patientId)), caseId: body.caseId ? this.oid(String(body.caseId)) : null, eventType: body.eventType, eventDate: new Date(String(body.eventDate)), trimester: body.trimester ?? null, gestationalAgeWeeks: body.gestationalAgeWeeks ?? null, note: body.note ?? null, source: body.source ?? 'MANUAL', createdBy: userId ? new Types.ObjectId(userId) : null });
  }

  async reagentLots() { return this.reagentLotModel.find({}).sort({ effectiveFrom: -1 }).limit(200).exec(); }
  async createReagentLot(body: Record<string, unknown>, userId: string | null) {
    if (!body.instrumentProfileId || !body.reagentCode || !body.lotNumber) throw new BadRequestException('instrumentProfileId, reagentCode and lotNumber are required.');
    return this.reagentLotModel.create({ instrumentProfileId: body.instrumentProfileId, reagentCode: body.reagentCode, lotNumber: body.lotNumber, reagentName: body.reagentName ?? null, expiryDate: body.expiryDate ? new Date(String(body.expiryDate)) : null, isi: body.isi ?? null, mnptSeconds: body.mnptSeconds ?? null, mnptMethod: body.mnptMethod ?? null, mnptSampleCount: body.mnptSampleCount ?? null, mnptPopulation: body.mnptPopulation ?? null, effectiveTo: body.effectiveTo ? new Date(String(body.effectiveTo)) : null, status: 'DRAFT', changeReason: body.changeReason ?? null, approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: userId ? new Date() : null });
  }
  async approveReagentLot(id: string, userId: string | null) {
    return this.reagentLotModel.findByIdAndUpdate(this.oid(id), { status: 'ACTIVE', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: new Date() }, { new: true }).exec();
  }

  async coagSettings() { return this.coagModel.find({}).sort({ version: -1 }).limit(100).exec(); }
  async createCoagSetting(body: Record<string, unknown>, userId: string | null) {
    if (!body.testCode) throw new BadRequestException('testCode is required.');
    return this.coagModel.create({ ...body, testCode: String(body.testCode).toUpperCase(), version: 1, status: 'DRAFT', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: userId ? new Date() : null });
  }
  async anticoagulationPlans(patientId?: string) {
    const filter: Record<string, unknown> = {};
    if (patientId && Types.ObjectId.isValid(patientId)) filter.patientId = new Types.ObjectId(patientId);
    return this.planModel.find(filter).sort({ startedAt: -1 }).exec();
  }
  async createAnticoagulationPlan(body: Record<string, unknown>) {
    if (!body.patientId || body.targetInrLow === undefined || body.targetInrHigh === undefined) throw new BadRequestException('patientId, targetInrLow and targetInrHigh are required.');
    return this.planModel.create({ patientId: this.oid(String(body.patientId)), indication: body.indication ?? null, targetInrLow: Number(body.targetInrLow), targetInrHigh: Number(body.targetInrHigh), startedAt: body.startedAt ? new Date(String(body.startedAt)) : new Date(), stoppedAt: body.stoppedAt ? new Date(String(body.stoppedAt)) : null, prescriberId: body.prescriberId ? this.oid(String(body.prescriberId)) : null, monitoringIntervalDays: body.monitoringIntervalDays ?? null, status: body.status ?? 'ACTIVE', notes: body.notes ?? null });
  }
  inrPreview(body: { ptSeconds?: number; mnptSeconds?: number; isi?: number }) {
    const inr = calculateInr(Number(body.ptSeconds), Number(body.mnptSeconds), Number(body.isi));
    return { ptSeconds: body.ptSeconds, mnptSeconds: body.mnptSeconds, isi: body.isi, inr, blocked: inr === null };
  }

  async cbc(resultId: string) {
    return this.cbcModel.findOne({ resultId: this.oid(resultId) }).exec();
  }
  async saveCbc(resultId: string, body: Record<string, unknown>) {
    if (!body.specimenId) throw new BadRequestException('specimenId is required.');
    return this.cbcModel.findOneAndUpdate({ resultId: this.oid(resultId) }, { resultId: this.oid(resultId), caseId: body.caseId ? this.oid(String(body.caseId)) : null, specimenId: this.oid(String(body.specimenId)), analyzerProfileId: body.analyzerProfileId ?? null, rawMessageId: body.rawMessageId ?? null, flags: body.flags ?? [], deltaFlags: body.deltaFlags ?? [], smearReviewRequired: body.smearReviewRequired ?? false, smearReviewRuleVersion: body.smearReviewRuleVersion ?? null }, { upsert: true, new: true }).exec();
  }
  async addCbcArtifact(resultId: string, body: Record<string, unknown>) {
    if (!body.cbcAnalysisId || !body.kind) throw new BadRequestException('cbcAnalysisId and kind are required.');
    return this.artifactModel.create({ cbcAnalysisId: this.oid(String(body.cbcAnalysisId)), resultId: this.oid(resultId), kind: body.kind, channel: body.channel ?? null, analyzerFormat: body.analyzerFormat ?? null, originalStorageKey: body.originalStorageKey ?? null, originalChecksum: body.originalChecksum ?? null, originalSize: body.originalSize ?? null, pngStorageKey: body.pngStorageKey ?? null, pngChecksum: body.pngChecksum ?? null, pngSize: body.pngSize ?? null, conversionVersion: body.conversionVersion ?? null, convertedAt: body.convertedAt ? new Date(String(body.convertedAt)) : null });
  }
  async manualDifferential(resultId: string) { return this.diffModel.findOne({ resultId: this.oid(resultId) }).sort({ createdAt: -1 }).exec(); }
  async saveManualDifferential(resultId: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.specimenId || body.totalCells === undefined) throw new BadRequestException('specimenId and totalCells are required.');
    return this.diffModel.create({ resultId: this.oid(resultId), specimenId: this.oid(String(body.specimenId)), method: body.method ?? '100_CELL', totalCells: Number(body.totalCells), counts: body.counts ?? [], morphologyComments: body.morphologyComments ?? null, imageFileIds: body.imageFileIds ?? [], enteredBy: userId ? new Types.ObjectId(userId) : null });
  }
  async smearReviews(resultId: string) { return this.smearModel.find({ resultId: this.oid(resultId) }).sort({ createdAt: -1 }).exec(); }
  async createSmearReview(resultId: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.specimenId) throw new BadRequestException('specimenId is required.');
    return this.smearModel.create({ resultId: this.oid(resultId), specimenId: this.oid(String(body.specimenId)), reason: body.reason ?? null, ruleVersion: body.ruleVersion ?? null, reviewedBy: userId ? new Types.ObjectId(userId) : null, reviewedAt: new Date(), rbcMorphology: body.rbcMorphology ?? null, wbcMorphology: body.wbcMorphology ?? null, plateletMorphology: body.plateletMorphology ?? null, blasts: body.blasts ?? null, immatureCells: body.immatureCells ?? null, schistocytes: body.schistocytes ?? null, parasites: body.parasites ?? null, comments: body.comments ?? null, imageFileIds: body.imageFileIds ?? [] });
  }
  async deltaChecks(resultId: string) { return this.deltaModel.find({ resultId: this.oid(resultId) }).sort({ createdAt: -1 }).exec(); }
  async createDeltaCheck(resultId: string, body: Record<string, unknown>) {
    return this.deltaModel.create({ resultId: this.oid(resultId), patientId: this.oid(String(body.patientId)), analyteKey: String(body.analyteKey), currentValue: body.currentValue ?? null, previousValue: body.previousValue ?? null, previousResultId: body.previousResultId ? this.oid(String(body.previousResultId)) : null, windowHours: body.windowHours ?? 168, absoluteDelta: body.absoluteDelta ?? null, percentDelta: body.percentDelta ?? null, thresholds: body.thresholds ?? {}, status: body.status ?? 'PASS', skipReason: body.skipReason ?? null });
  }

  async templates() { return this.templateModel.find({}).sort({ code: 1, version: -1 }).limit(200).exec(); }
  async createTemplate(body: Record<string, unknown>, userId: string | null) {
    if (!body.code || !body.name || !body.reportType) throw new BadRequestException('code, name and reportType are required.');
    return this.templateModel.create({ code: String(body.code).toUpperCase(), name: body.name, reportType: body.reportType, version: 1, schema: body.schema ?? null, status: 'DRAFT', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: userId ? new Date() : null });
  }
  async specialReports() { return this.specialModel.find({}).sort({ createdAt: -1 }).limit(200).exec(); }
  async createSpecialReport(body: Record<string, unknown>, userId: string | null) {
    if (!body.caseId || !body.patientId || !body.reportType) throw new BadRequestException('caseId, patientId and reportType are required.');
    return this.specialModel.create({ caseId: this.oid(String(body.caseId)), patientId: this.oid(String(body.patientId)), resultId: body.resultId ? this.oid(String(body.resultId)) : null, reportType: body.reportType, templateId: body.templateId ? this.oid(String(body.templateId)) : null, templateVersion: body.templateVersion ?? null, structuredFindings: body.structuredFindings ?? null, conclusion: body.conclusion ?? null, sendOutId: body.sendOutId ? this.oid(String(body.sendOutId)) : null, status: 'DRAFT', enteredBy: userId ? new Types.ObjectId(userId) : null });
  }

  private oid(value: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(value)) throw new BadRequestException('Invalid identifier.');
    return new Types.ObjectId(value);
  }
}
