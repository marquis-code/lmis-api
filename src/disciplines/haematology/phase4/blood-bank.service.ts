import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { donorEligibility, issueBlockReason, isAboCompatible } from './haematology-phase4.rules';
import { bb } from './haematology-phase4.schema';
import { PatientModelName } from '../../../core/patients/patient.schema';

@Injectable()
export class BloodBankService {
  constructor(
    @InjectModel(bb.donor.name) private readonly donorModel: Model<any>,
    @InjectModel(bb.deferral.name) private readonly deferralModel: Model<any>,
    @InjectModel(bb.donation.name) private readonly donationModel: Model<any>,
    @InjectModel(bb.screening.name) private readonly screeningModel: Model<any>,
    @InjectModel(bb.unit.name) private readonly unitModel: Model<any>,
    @InjectModel(bb.processing.name) private readonly processingModel: Model<any>,
    @InjectModel(bb.unitEvent.name) private readonly unitEventModel: Model<any>,
    @InjectModel(bb.request.name) private readonly requestModel: Model<any>,
    @InjectModel(bb.typeDetermination.name) private readonly typeModel: Model<any>,
    @InjectModel(bb.antibodyScreen.name) private readonly antibodyModel: Model<any>,
    @InjectModel(bb.crossmatch.name) private readonly crossmatchModel: Model<any>,
    @InjectModel(bb.issue.name) private readonly issueModel: Model<any>,
    @InjectModel(bb.transfusion.name) private readonly transfusionModel: Model<any>,
    @InjectModel(bb.reaction.name) private readonly reactionModel: Model<any>,
    @InjectModel(bb.policy.name) private readonly policyModel: Model<any>,
    @InjectModel(bb.competency.name) private readonly competencyModel: Model<any>,
    @InjectModel(PatientModelName) private readonly patientModel: Model<any>,
  ) {}

  async donors() { return this.donorModel.find({}).sort({ donorCode: 1 }).exec(); }
  async createDonor(body: Record<string, unknown>) {
    if (!body.donorCode || !body.firstName || !body.lastName) throw new BadRequestException('donorCode, firstName and lastName are required.');
    return this.donorModel.create({ ...body, donorCode: String(body.donorCode).toUpperCase() });
  }
  async deferrals(donorId: string) { return this.deferralModel.find({ donorId: this.oid(donorId) }).sort({ fromAt: -1 }).exec(); }
  async createDeferral(donorId: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.reason) throw new BadRequestException('reason is required.');
    const donor = await this.donorModel.findById(this.oid(donorId)).exec();
    if (!donor) throw new NotFoundException('Donor not found.');
    const deferral = await this.deferralModel.create({ donorId: donor._id, reason: body.reason, fromAt: body.fromAt ? new Date(String(body.fromAt)) : new Date(), toAt: body.toAt ? new Date(String(body.toAt)) : null, permanent: body.permanent ?? false, deferredBy: userId ? new Types.ObjectId(userId) : null, notes: body.notes ?? null });
    donor.status = 'DEFERRED';
    await donor.save();
    return deferral;
  }
  async expireDeferrals() {
    const donors = await this.donorModel.find({ status: 'DEFERRED' }).exec();
    let reactivated = 0;
    for (const donor of donors) {
      const deferrals = await this.deferralModel.find({ donorId: donor._id }).exec();
      const stillDeferred = deferrals.some((row: any) => {
        if (row.permanent) return true;
        if (!row.toAt) return true;
        return new Date(row.toAt).getTime() >= Date.now();
      });
      if (!stillDeferred) {
        donor.status = 'ACTIVE';
        await donor.save();
        reactivated += 1;
      }
    }
    return { reactivated };
  }
  async donations() { return this.donationModel.find({}).sort({ donatedAt: -1 }).limit(200).exec(); }
  async createDonation(body: Record<string, unknown>, userId: string | null) {
    if (!body.donorId || !body.donationCode) throw new BadRequestException('donorId and donationCode are required.');
    const donor = await this.donorModel.findById(this.oid(String(body.donorId))).exec();
    if (!donor) throw new NotFoundException('Donor not found.');
    if (donor.status !== 'ACTIVE') throw new ConflictException('Donor is not active.');
    const policy = (await this.policyModel.findOne({ status: 'ACTIVE' }).sort({ version: -1 }).exec()) ?? {};
    const checks = (body.predonationChecks ?? {}) as Record<string, unknown>;
    const age = (checks.age as number | undefined) ?? (donor.dateOfBirth ? Math.floor((Date.now() - new Date(donor.dateOfBirth).getTime()) / (365.25 * 86_400_000)) : null);
    const deferrals = await this.deferralModel.find({ donorId: donor._id }).exec();
    const block = donorEligibility({
      sex: donor.sex ?? null,
      age,
      weightKg: checks.weightKg as number | undefined,
      haemoglobin: checks.haemoglobin as number | undefined,
      lastDonationAt: donor.lastDonationAt,
      deferrals: deferrals.map((row: any) => ({ fromAt: row.fromAt, toAt: row.toAt, permanent: row.permanent })),
      now: new Date(),
      minAge: policy.donorMinimumAge ?? 18,
      maxAge: policy.donorMaximumAge ?? 65,
      minWeightKg: policy.donorMinimumWeightKg ?? 45,
      minHb: policy.donorMinimumHb ?? 12.5,
      maleIntervalWeeks: policy.donorIntervalMaleWeeks ?? 12,
      femaleIntervalWeeks: policy.donorIntervalFemaleWeeks ?? 16,
    });
    if (block) throw new ConflictException(block);
    const donation = await this.donationModel.create({ donorId: donor._id, donationCode: body.donationCode, donatedAt: body.donatedAt ? new Date(String(body.donatedAt)) : new Date(), donationType: body.donationType ?? 'WHOLE_BLOOD', wholeBloodVolumeMl: body.wholeBloodVolumeMl ?? null, predonationChecks: body.predonationChecks ?? null, staffId: userId ? new Types.ObjectId(userId) : null, status: body.status ?? 'COLLECTED', notes: body.notes ?? null });
    donor.lastDonationAt = donation.donatedAt;
    await donor.save();
    return donation;
  }
  async screenings(donationId: string) { return this.screeningModel.find({ donationId: this.oid(donationId) }).exec(); }
  async createScreening(donationId: string, body: Record<string, unknown>, userId: string | null) {
    if (!body.marker) throw new BadRequestException('marker is required.');
    const policy = await this.policyModel.findOne({ status: 'ACTIVE' }).sort({ version: -1 }).exec();
    const panel = (policy?.donorTtiPanel ?? []).map((marker: string) => marker.toUpperCase());
    if (panel.length > 0 && String(body.marker).toUpperCase() !== 'OTHER' && !panel.includes(String(body.marker).toUpperCase())) {
      throw new BadRequestException('This screening marker is not in the active donor TTI panel.');
    }
    const donation = await this.donationModel.findById(this.oid(donationId)).exec();
    if (!donation) throw new NotFoundException('Donation not found.');
    const screening = await this.screeningModel.create({ donationId: donation._id, marker: body.marker, method: body.method ?? null, result: body.result ?? null, reactive: Boolean(body.reactive), performedBy: userId ? new Types.ObjectId(userId) : null, performedAt: new Date(), notes: body.notes ?? null });
    if (screening.reactive) {
      donation.status = 'QUARANTINED';
      await donation.save();
      await this.unitModel.updateMany({ donationId: donation._id }, { $set: { status: 'QUARANTINE' } }).exec();
    }
    return screening;
  }
  async units() { return this.unitModel.find({}).sort({ effectiveExpiryAt: 1 }).limit(300).exec(); }
  async createUnit(body: Record<string, unknown>) {
    if (!body.unitNumber || !body.donationId || !body.donorId || !body.component || !body.abo || !body.rhd) throw new BadRequestException('unitNumber, donationId, donorId, component, abo and rhd are required.');
    const donation = await this.donationModel.findById(this.oid(String(body.donationId))).exec();
    if (!donation) throw new NotFoundException('Donation not found.');
    const reactive = await this.screeningModel.exists({ donationId: donation._id, reactive: true });
    return this.unitModel.create({ ...body, unitNumber: String(body.unitNumber).toUpperCase(), donationId: donation._id, donorId: this.oid(String(body.donorId)), collectedAt: body.collectedAt ? new Date(String(body.collectedAt)) : donation.donatedAt, labelExpiryAt: body.labelExpiryAt ? new Date(String(body.labelExpiryAt)) : null, effectiveExpiryAt: body.effectiveExpiryAt ? new Date(String(body.effectiveExpiryAt)) : null, status: reactive ? 'QUARANTINE' : (body.status ?? 'QUARANTINE') });
  }
  async processUnit(unitId: string, body: Record<string, unknown>, userId: string | null) {
    const unit = await this.unitModel.findById(this.oid(unitId)).exec();
    if (!unit) throw new NotFoundException('Unit not found.');
    if (!body.type) throw new BadRequestException('type is required.');
    const processing = await this.processingModel.create({ unitId: unit._id, type: body.type, processedAt: body.processedAt ? new Date(String(body.processedAt)) : new Date(), expiryOverrideAt: body.expiryOverrideAt ? new Date(String(body.expiryOverrideAt)) : null, performedBy: userId ? new Types.ObjectId(userId) : null, reason: body.reason ?? null, notes: body.notes ?? null });
    if (processing.expiryOverrideAt) {
      const current = unit.effectiveExpiryAt ? new Date(unit.effectiveExpiryAt) : null;
      if (!current || processing.expiryOverrideAt < current) {
        unit.effectiveExpiryAt = processing.expiryOverrideAt;
        await unit.save();
      }
    }
    await this.unitEventModel.create({ unitId: unit._id, eventType: 'PROCESSED', actorId: userId ? new Types.ObjectId(userId) : null, reason: body.type });
    return processing;
  }
  async unitEvents(unitId: string) { return this.unitEventModel.find({ unitId: this.oid(unitId) }).sort({ occurredAt: -1 }).exec(); }
  async createUnitEvent(unitId: string, body: Record<string, unknown>, userId: string | null) {
    const unit = await this.unitModel.findById(this.oid(unitId)).exec();
    if (!unit) throw new NotFoundException('Unit not found.');
    if (!body.eventType) throw new BadRequestException('eventType is required.');
    const event = await this.unitEventModel.create({ unitId: unit._id, eventType: body.eventType, actorId: userId ? new Types.ObjectId(userId) : null, secondActorId: body.secondActorId ? this.oid(String(body.secondActorId)) : null, location: body.location ?? null, relatedRequestId: body.relatedRequestId ? this.oid(String(body.relatedRequestId)) : null, relatedTransfusionId: body.relatedTransfusionId ? this.oid(String(body.relatedTransfusionId)) : null, reason: body.reason ?? null, metadata: body.metadata ?? null });
    if (body.eventType === 'TEMPERATURE_EXCURSION') {
      unit.status = 'QUARANTINE';
      await unit.save();
    }
    return event;
  }
  async requests() { return this.requestModel.find({}).sort({ requestedAt: -1 }).limit(200).exec(); }
  async createRequest(body: Record<string, unknown>) {
    if (!body.patientId || !body.component) throw new BadRequestException('patientId and component are required.');
    return this.requestModel.create({ caseId: body.caseId ? this.oid(String(body.caseId)) : null, patientId: this.oid(String(body.patientId)), component: body.component, unitsRequested: body.unitsRequested ?? 1, urgency: body.urgency ?? 'ROUTINE', irradiatedRequired: Boolean(body.irradiatedRequired), cmvSafeRequired: Boolean(body.cmvSafeRequired), indication: body.indication ?? null, requestingClinicianId: body.requestingClinicianId ? this.oid(String(body.requestingClinicianId)) : null, requiredBy: body.requiredBy ? new Date(String(body.requiredBy)) : null, notes: body.notes ?? null });
  }
  async createTypeDetermination(requestId: string, body: Record<string, unknown>, userId: string | null) {
    const request = await this.requestModel.findById(this.oid(requestId)).exec();
    if (!request) throw new NotFoundException('Blood request not found.');
    if (!body.forwardAbo || !body.reverseAbo || !body.rhd) throw new BadRequestException('forwardAbo, reverseAbo and rhd are required.');
    const discrepancy = String(body.forwardAbo).toUpperCase() !== String(body.reverseAbo).toUpperCase();
    return this.typeModel.create({ requestId: request._id, patientId: request.patientId, sampleId: body.sampleId ?? null, determinationType: body.determinationType ?? 'CURRENT', collectedAt: body.collectedAt ? new Date(String(body.collectedAt)) : null, forwardAbo: String(body.forwardAbo).toUpperCase(), reverseAbo: String(body.reverseAbo).toUpperCase(), rhd: String(body.rhd).toUpperCase(), weakD: body.weakD ?? null, method: body.method ?? null, performedBy: userId ? new Types.ObjectId(userId) : null, validUntil: body.validUntil ? new Date(String(body.validUntil)) : null, discrepancy, notes: body.notes ?? null });
  }
  async createAntibodyScreen(requestId: string, body: Record<string, unknown>, userId: string | null) {
    const request = await this.requestModel.findById(this.oid(requestId)).exec();
    if (!request) throw new NotFoundException('Blood request not found.');
    return this.antibodyModel.create({ requestId: request._id, patientId: request.patientId, sampleId: body.sampleId ?? null, method: body.method ?? null, screenCells: body.screenCells ?? null, result: body.result ?? 'NEGATIVE', detail: body.detail ?? null, performedBy: userId ? new Types.ObjectId(userId) : null, notes: body.notes ?? null });
  }
  async createCrossmatch(requestId: string, body: Record<string, unknown>, userId: string | null) {
    const request = await this.requestModel.findById(this.oid(requestId)).exec();
    if (!request) throw new NotFoundException('Blood request not found.');
    if (!body.unitId) throw new BadRequestException('unitId is required.');
    return this.crossmatchModel.create({ requestId: request._id, patientId: request.patientId, unitId: this.oid(String(body.unitId)), method: body.method ?? 'IS', result: body.result ?? 'INCONCLUSIVE', electronicCrossmatchValidated: Boolean(body.electronicCrossmatchValidated), performedBy: userId ? new Types.ObjectId(userId) : null, validUntil: body.validUntil ? new Date(String(body.validUntil)) : null, notes: body.notes ?? null });
  }
  async issue(requestId: string, body: Record<string, unknown>, user: AuthenticatedUser) {
    const request = await this.requestModel.findById(this.oid(requestId)).exec();
    if (!request) throw new NotFoundException('Blood request not found.');
    if (!body.unitId) throw new BadRequestException('unitId is required.');
    const unit = await this.unitModel.findById(this.oid(String(body.unitId))).exec();
    if (!unit) throw new NotFoundException('Unit not found.');
    const typeRows = await this.typeModel.find({ requestId: request._id }).sort({ performedAt: -1 }).exec();
    if (typeRows.some((row) => row.discrepancy)) throw new ConflictException('ABO/Rh discrepancy must be resolved before issue.');
    const latestType = typeRows[0];
    if (!latestType) throw new ConflictException('Patient ABO/Rh determination is required before issue.');
    const currentTypes = typeRows.filter((row) => row.determinationType === 'CURRENT' || row.determinationType === 'SECOND_SAMPLE' || row.determinationType === 'HISTORICAL');
    if (new Set(currentTypes.map((row) => `${row.forwardAbo}|${row.rhd}`)).size > 1) throw new ConflictException('ABO/Rh history is discrepant.');
    if (body.issueType !== 'EMERGENCY' && currentTypes.length < 2) throw new ConflictException('Two ABO/Rh determinations are required for group-specific issue.');
    const antibody = await this.antibodyModel.findOne({ requestId: request._id }).sort({ performedAt: -1 }).exec();
    const crossmatch = await this.crossmatchModel.findOne({ requestId: request._id, unitId: unit._id }).sort({ performedAt: -1 }).exec();
    const emergency = body.issueType === 'EMERGENCY';
    if (emergency) {
      const patient = await this.patientModel.findById(request.patientId).exec();
      const patientAge = patient?.dateOfBirth ? Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 86_400_000)) : patient?.age;
      if (patient?.sex === 'FEMALE' && (patientAge === null || patientAge === undefined || patientAge < 50) && unit.rhd !== 'NEGATIVE') {
        throw new ConflictException('Emergency release for a female of childbearing potential must use Rh-negative group O red cells.');
      }
    }
    const competency = await this.competencyModel.findOne({ userId: new Types.ObjectId(user.id), status: 'ACTIVE', $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }] }).exec();
    if (!competency) throw new ConflictException('A valid blood-bank competency is required to issue blood products.');
    const emergencyData = body.emergencyRelease as { reasonCode?: string; authorizedBy?: string; physicianStatement?: string } | undefined;
    if (emergency) {
      if (user.role !== 'PATHOLOGIST' && user.role !== 'LAB_ADMIN') throw new ConflictException('Emergency issue requires a pathologist or medical director.');
      if (!emergencyData?.reasonCode || !emergencyData?.physicianStatement) throw new ConflictException('Emergency release requires a reason code and physician statement.');
      if (unit.abo !== 'O') throw new ConflictException('Emergency release must use group O red cells.');
    }
    if (request.irradiatedRequired && !unit.irradiated) throw new ConflictException('This request requires an irradiated component.');
    if (request.cmvSafeRequired && !unit.cmvSafe) throw new ConflictException('This request requires a CMV-safe component.');
    const block = issueBlockReason({ unitStatus: unit.status, effectiveExpiryAt: unit.effectiveExpiryAt, now: new Date(), crossmatchResult: crossmatch?.result ?? null, crossmatchValidUntil: crossmatch?.validUntil ?? null, antibodyScreenPositive: antibody?.result === 'POSITIVE', crossmatchMethod: crossmatch?.method ?? null, aboCompatible: isAboCompatible(latestType.forwardAbo, unit.abo), twoPersonConfirmed: Boolean(body.secondCheckBy && body.patientIdConfirmed && body.unitNumberConfirmed && body.groupConfirmed && body.expiryConfirmed && body.crossmatchConfirmed), emergencyRelease: emergency });
    if (block) throw new ConflictException(block);
    if (!emergency) {
      const activePolicy = await this.policyModel.findOne({ status: 'ACTIVE' }).sort({ version: -1 }).exec();
      if (activePolicy?.crossmatchValidityHours && crossmatch?.validUntil && new Date(crossmatch.validUntil) < new Date()) throw new ConflictException('Crossmatch is no longer valid.');
    }
    const issue = await this.issueModel.create({ requestId: request._id, unitId: unit._id, patientId: request.patientId, issueType: body.issueType ?? 'ROUTINE', issuedBy: new Types.ObjectId(user.id), issuedAt: new Date(), collectorId: body.collectorId ? this.oid(String(body.collectorId)) : null, collectorConfirmedAt: body.collectorConfirmedAt ? new Date(String(body.collectorConfirmedAt)) : null, secondCheckBy: body.secondCheckBy ? this.oid(String(body.secondCheckBy)) : null, secondCheckAt: body.secondCheckBy ? new Date() : null, patientIdConfirmed: Boolean(body.patientIdConfirmed), unitNumberConfirmed: Boolean(body.unitNumberConfirmed), groupConfirmed: Boolean(body.groupConfirmed), expiryConfirmed: Boolean(body.expiryConfirmed), crossmatchConfirmed: Boolean(body.crossmatchConfirmed), emergencyRelease: emergencyData ?? null });
    unit.status = 'ISSUED';
    unit.currentRequestId = request._id;
    unit.currentPatientId = request.patientId;
    await unit.save();
    request.status = 'ISSUED';
    await request.save();
    await this.unitEventModel.create({ unitId: unit._id, eventType: 'ISSUED', actorId: new Types.ObjectId(user.id), secondActorId: body.secondCheckBy ? this.oid(String(body.secondCheckBy)) : null, relatedRequestId: request._id, reason: emergency ? 'EMERGENCY_RELEASE' : 'ROUTINE' });
    return issue;
  }
  async transfusions() { return this.transfusionModel.find({}).sort({ createdAt: -1 }).limit(200).exec(); }
  async createTransfusion(body: Record<string, unknown>, userId: string | null) {
    if (!body.requestId || !body.unitId || !body.patientId) throw new BadRequestException('requestId, unitId and patientId are required.');
    return this.transfusionModel.create({ requestId: this.oid(String(body.requestId)), unitId: this.oid(String(body.unitId)), patientId: this.oid(String(body.patientId)), issueId: body.issueId ? this.oid(String(body.issueId)) : null, startedAt: body.startedAt ? new Date(String(body.startedAt)) : new Date(), startedBy: userId ? new Types.ObjectId(userId) : null, status: 'STARTED', notes: body.notes ?? null });
  }
  async createReaction(transfusionId: string, body: Record<string, unknown>, userId: string | null) {
    const transfusion = await this.transfusionModel.findById(this.oid(transfusionId)).exec();
    if (!transfusion) throw new NotFoundException('Transfusion not found.');
    return this.reactionModel.create({ transfusionId: transfusion._id, unitId: transfusion.unitId, patientId: transfusion.patientId, onsetAt: body.onsetAt ? new Date(String(body.onsetAt)) : new Date(), signs: body.signs ?? [], severity: body.severity ?? null, imputability: body.imputability ?? null, suspectedCategory: body.suspectedCategory ?? null, investigation: body.investigation ?? null, outcome: body.outcome ?? null, stopTime: body.stopTime ? new Date(String(body.stopTime)) : null, reportedBy: userId ? new Types.ObjectId(userId) : null, notes: body.notes ?? null } as any);
  }
  async competencies() { return this.competencyModel.find({}).sort({ validUntil: -1 }).limit(200).exec(); }
  async createCompetency(body: Record<string, unknown>, userId: string | null) {
    if (!body.userId || !body.mlscnRegistrationNumber) throw new BadRequestException('userId and mlscnRegistrationNumber are required.');
    return this.competencyModel.create({ ...body, userId: this.oid(String(body.userId)), assessedBy: userId ? new Types.ObjectId(userId) : null, status: 'ACTIVE' });
  }
  async policies() { return this.policyModel.find({}).sort({ version: -1 }).limit(100).exec(); }
  async approvePolicy(id: string, userId: string | null) {
    return this.policyModel.findByIdAndUpdate(this.oid(id), { status: 'ACTIVE', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: new Date() }, { new: true }).exec();
  }
  async createPolicy(body: Record<string, unknown>, userId: string | null) {
    const version = (await this.policyModel.countDocuments({})) + 1;
    return this.policyModel.create({ ...body, version, status: 'DRAFT', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: userId ? new Date() : null });
  }
  async traceability(unitId: string) {
    const unit = await this.unitModel.findById(this.oid(unitId)).exec();
    if (!unit) throw new NotFoundException('Unit not found.');
    const [events, issues, transfusions, reactions] = await Promise.all([
      this.unitEventModel.find({ unitId: unit._id }).sort({ occurredAt: 1 }).exec(),
      this.issueModel.find({ unitId: unit._id }).sort({ issuedAt: 1 }).exec(),
      this.transfusionModel.find({ unitId: unit._id }).sort({ startedAt: 1 }).exec(),
      this.reactionModel.find({ unitId: unit._id }).sort({ onsetAt: 1 }).exec(),
    ]);
    return { unit, events, issues, transfusions, reactions };
  }
  private oid(value: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(value)) throw new BadRequestException('Invalid identifier.');
    return new Types.ObjectId(value);
  }
}
