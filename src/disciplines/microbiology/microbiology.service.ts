import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type PipelineStage } from 'mongoose';
import { createHash } from 'node:crypto';
import {
  antibioticSchema,
  breakpointSchema,
  cultureSchema,
  cultureUpdateSchema,
  microApproveSchema,
  microReceiveSchema,
  breakpointImportSchema,
  microRuleSchema,
  microWhonetApprovalSchema,
  organismSchema,
  stateMachineRegistry,
  susceptibilitySchema,
  type Antibiotic,
  type AntibiogramRow,
  type Breakpoint,
  type Culture,
  type Isolate,
  type MicroReport,
  type MicroRule,
  type Organism,
  type SusceptibilityResult,
} from '@lims/shared';
import type { Actor } from '../../common/utils/actor';
import { requireTenant } from '../../common/context/tenant-context';
import { AuditService } from '../../core/audit/audit.service';
import { CaseModelName, type CaseEntity } from '../../core/cases/case.schema';
import { PatientModelName, type PatientEntity } from '../../core/patients/patient.schema';
import { TestRequestsService } from '../../core/test-requests/test-requests.service';
import {
  TestRequestModelName,
  type TestRequestEntity,
} from '../../core/test-requests/test-request.schema';
import {
  AntibioticModelName,
  BreakpointModelName,
  CultureModelName,
  IsolateModelName,
  MicroRuleModelName,
  MicroWhonetApprovalModelName,
  OrganismModelName,
  SusceptibilityModelName,
  type AntibioticEntity,
  type BreakpointEntity,
  type CultureEntity,
  type IsolateEntity,
  type MicroRuleEntity,
  type MicroWhonetApprovalEntity,
  type OrganismEntity,
  type SusceptibilityEntity,
} from './microbiology.schema';
import { SpecimenModelName, type SpecimenEntity } from '../../core/specimens/specimen.schema';
import { NotificationService } from '../../core/notifications/notification.service';

@Injectable()
export class MicrobiologyService {
  constructor(
    @InjectModel(OrganismModelName) private readonly organismModel: Model<OrganismEntity>,
    @InjectModel(AntibioticModelName) private readonly antibioticModel: Model<AntibioticEntity>,
    @InjectModel(BreakpointModelName) private readonly breakpointModel: Model<BreakpointEntity>,
    @InjectModel(CultureModelName) private readonly cultureModel: Model<CultureEntity>,
    @InjectModel(IsolateModelName) private readonly isolateModel: Model<IsolateEntity>,
    @InjectModel(SusceptibilityModelName)
    private readonly susceptibilityModel: Model<SusceptibilityEntity>,
    @InjectModel(SpecimenModelName) private readonly specimenModel: Model<SpecimenEntity>,
    @InjectModel(MicroRuleModelName) private readonly microRuleModel: Model<MicroRuleEntity>,
    @InjectModel(MicroWhonetApprovalModelName)
    private readonly whonetApprovalModel: Model<MicroWhonetApprovalEntity>,
    @InjectModel(TestRequestModelName) private readonly requestModel: Model<TestRequestEntity>,
    @InjectModel(CaseModelName) private readonly caseModel: Model<CaseEntity>,
    @InjectModel(PatientModelName) private readonly patientModel: Model<PatientEntity>,
    private readonly testRequests: TestRequestsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationService,
  ) {}

  async organisms(): Promise<Organism[]> {
    const rows = await this.organismModel.find({}).sort({ name: 1 }).exec();
    return rows.map((row) => this.toOrganism(row));
  }

  async createOrganism(body: unknown, actor: Actor): Promise<Organism> {
    const parsed = organismSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const row = await this.organismModel.create({
      ...parsed.data,
      code: parsed.data.code.toUpperCase(),
      whonetCode: parsed.data.whonetCode ?? null,
      active: parsed.data.active ?? true,
    });
    await this.audit.record({
      action: 'CREATE',
      entityType: 'Organism',
      entityId: row._id.toString(),
      after: this.toOrganism(row),
      metadata: { actor: actor.userName },
    });
    return this.toOrganism(row);
  }

  async antibiotics(organismCode?: string, cascade = false): Promise<Antibiotic[]> {
    const filter: Record<string, unknown> = {};
    if (organismCode) {
      const breakpointFilter: Record<string, unknown> = {
        organismCode: organismCode.toUpperCase(),
        active: true,
      };
      if (cascade) breakpointFilter.firstLine = true;
      const breakpoints = await this.breakpointModel
        .find(breakpointFilter)
        .select('antibioticCode')
        .exec();
      filter.code = { $in: breakpoints.map((breakpoint) => breakpoint.antibioticCode) };
    }
    const rows = await this.antibioticModel.find(filter).sort({ name: 1 }).exec();
    return rows.map((row) => this.toAntibiotic(row));
  }

  async createAntibiotic(body: unknown, actor: Actor): Promise<Antibiotic> {
    const parsed = antibioticSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const row = await this.antibioticModel.create({
      ...parsed.data,
      code: parsed.data.code.toUpperCase(),
      whonetCode: parsed.data.whonetCode ?? null,
      active: parsed.data.active ?? true,
    });
    await this.audit.record({
      action: 'CREATE',
      entityType: 'Antibiotic',
      entityId: row._id.toString(),
      after: this.toAntibiotic(row),
      metadata: { actor: actor.userName },
    });
    return this.toAntibiotic(row);
  }

  async breakpoints(organism?: string, antibiotic?: string): Promise<Breakpoint[]> {
    const filter: Record<string, unknown> = {};
    if (organism) filter.organismCode = organism.toUpperCase();
    if (antibiotic) filter.antibioticCode = antibiotic.toUpperCase();
    const rows = await this.breakpointModel
      .find(filter)
      .sort({ organismCode: 1, antibioticCode: 1 })
      .exec();
    return rows.map((row) => this.toBreakpoint(row));
  }

  async createBreakpoint(body: unknown, actor: Actor): Promise<Breakpoint> {
    const parsed = breakpointSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    if (!parsed.data.sourceUrl || !parsed.data.sourceCitation)
      throw new BadRequestException('Breakpoint source URL and citation are required. Import from EUCAST or CLSI and record the usage terms.');
    const row = await this.breakpointModel.create({
      ...parsed.data,
      organismCode: parsed.data.organismCode.toUpperCase(),
      antibioticCode: parsed.data.antibioticCode.toUpperCase(),
      unit: parsed.data.unit ?? null,
      firstLine: parsed.data.firstLine ?? true,
      active: parsed.data.active ?? false,
      sourceUrl: parsed.data.sourceUrl ?? null,
      sourceCitation: parsed.data.sourceCitation ?? null,
      approvedBy: null,
      approvedAt: null,
    });
    await this.audit.record({
      action: 'CREATE',
      entityType: 'Breakpoint',
      entityId: row._id.toString(),
      after: this.toBreakpoint(row),
      metadata: { actor: actor.userName },
    });
    return this.toBreakpoint(row);
  }

  async cultures(status?: string): Promise<Culture[]> {
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    const rows = await this.cultureModel.find(filter).sort({ createdAt: -1 }).limit(100).exec();
    return Promise.all(rows.map((row) => this.toCulture(row)));
  }

  async culture(
    id: string,
  ): Promise<Culture & { isolates: Isolate[]; susceptibilities: SusceptibilityResult[] }> {
    const row = await this.cultureModel.findById(id).exec();
    if (!row) throw new NotFoundException('Culture not found.');
    const [isolates, susceptibilities] = await Promise.all([
      this.isolateModel.find({ cultureId: row._id }).sort({ createdAt: 1 }).exec(),
      this.susceptibilityModel.find({ cultureId: row._id }).sort({ createdAt: 1 }).exec(),
    ]);
    return {
      ...(await this.toCulture(row)),
      isolates: isolates.map((isolate) => this.toIsolate(isolate)),
      susceptibilities: susceptibilities.map((susceptibility) =>
        this.toSusceptibility(susceptibility),
      ),
    };
  }

  async createCulture(body: unknown, actor: Actor): Promise<Culture> {
    const parsed = cultureSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const input = parsed.data;
    let specimen: SpecimenEntity | null = null;
    let request: TestRequestEntity | null = null;
    if (input.specimenId) {
      specimen = await this.specimenModel.findById(input.specimenId).exec();
      if (!specimen) throw new NotFoundException('Specimen not found.');
    }
    if (input.testRequestId) {
      request = await this.requestModel.findById(input.testRequestId).exec();
      if (!request) throw new NotFoundException('Test request not found.');
    } else if (specimen) {
      request = await this.requestModel
        .findOne({ caseId: specimen.caseId, discipline: 'MICROBIOLOGY' })
        .exec();
      if (!request)
        throw new BadRequestException(
          'Create a microbiology test request for this specimen before receiving it.',
        );
    }
    if (!request) throw new BadRequestException('A test request or specimen is required.');
    if (request.discipline !== 'MICROBIOLOGY')
      throw new BadRequestException('This request is not a microbiology culture.');
    const caseDoc = await this.caseModel.findById(request.caseId).exec();
    if (!caseDoc) throw new NotFoundException('Case not found.');
    if (specimen && !specimen.caseId.equals(caseDoc._id))
      throw new BadRequestException('The specimen does not belong to this case.');
    const existing = await this.cultureModel.findOne({ testRequestId: request._id }).exec();
    if (existing) throw new ConflictException('A culture already exists for this request.');
    if (specimen) {
      const specimenCulture = await this.cultureModel.findOne({ specimenId: specimen._id }).exec();
      if (specimenCulture) throw new ConflictException('This specimen has already been received.');
    }
    const specimenType = input.specimenType ?? specimen?.specimenType;
    if (!specimenType) throw new BadRequestException('Specimen type is required.');
    const culture = await this.cultureModel.create({
      caseId: caseDoc._id,
      patientId: caseDoc.patientId,
      testRequestId: request._id,
      specimenId: specimen?._id ?? null,
      ward: input.ward ?? specimen?.ward ?? null,
      status: 'RECEIVED',
      specimenType,
      plateType: input.plateType ?? null,
      media: input.media ?? null,
      incubation: input.incubation ?? null,
      notes: input.notes ?? null,
      resistanceFlags: [],
      ruleFlags: [],
      receivedAt: new Date(),
      createdBy: actor.userId ? new Types.ObjectId(actor.userId) : null,
    });
    await this.testRequests.setStatus(request._id, 'IN_PROGRESS');
    await this.audit.record({
      action: 'CREATE',
      entityType: 'Culture',
      entityId: culture._id.toString(),
      caseId: caseDoc._id.toString(),
      after: await this.toCulture(culture),
      metadata: { actor: actor.userName, specimenBarcode: specimen?.barcode ?? null },
    });
    return this.toCulture(culture);
  }

  async receiveSpecimen(body: unknown, actor: Actor): Promise<Culture> {
    const parsed = microReceiveSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const specimen = await this.specimenModel
      .findOne({ barcode: parsed.data.barcode.trim().toUpperCase() })
      .exec();
    if (!specimen) throw new NotFoundException('No specimen matches that barcode.');
    const request = parsed.data.testRequestId
      ? await this.requestModel.findById(parsed.data.testRequestId).exec()
      : await this.requestModel
          .findOne({ caseId: specimen.caseId, discipline: 'MICROBIOLOGY' })
          .exec();
    if (!request) throw new BadRequestException('No microbiology test request exists for this specimen.');
    if (!request.caseId.equals(specimen.caseId))
      throw new BadRequestException('The test request does not belong to this specimen.');
    return this.createCulture(
      {
        testRequestId: request._id.toString(),
        specimenId: specimen._id.toString(),
        ward: parsed.data.ward ?? specimen.ward,
        plateType: parsed.data.plateType,
        media: parsed.data.media,
        notes: parsed.data.notes,
      },
      actor,
    );
  }

  async updateCulture(id: string, body: unknown, actor: Actor): Promise<Culture> {
    const parsed = cultureUpdateSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const culture = await this.cultureModel.findById(id).exec();
    if (!culture) throw new NotFoundException('Culture not found.');
    const before = culture.status;
    if (parsed.data.status === 'REPORTED') {
      throw new BadRequestException('Use the approval endpoint after a scientist has reviewed the AST and report.');
    }
    if (parsed.data.status && parsed.data.status !== culture.status) {
      const check = stateMachineRegistry.check(
        'MICROBIOLOGY',
        'CULTURE',
        culture.status,
        parsed.data.status,
      );
      if (!check.ok) throw new ConflictException(check.reason);
      culture.status = parsed.data.status;
    }
    if (parsed.data.plateType !== undefined) culture.plateType = parsed.data.plateType ?? null;
    if (parsed.data.media !== undefined) culture.media = parsed.data.media ?? null;
    if (parsed.data.incubation !== undefined) culture.incubation = parsed.data.incubation ?? null;
    if (parsed.data.organismCode !== undefined)
      culture.organismCode = parsed.data.organismCode?.toUpperCase() ?? null;
    if (parsed.data.colonyCount !== undefined)
      culture.colonyCount = parsed.data.colonyCount ?? null;
    if (parsed.data.notes !== undefined) culture.notes = parsed.data.notes ?? null;
    if (parsed.data.resistanceFlags) culture.resistanceFlags = parsed.data.resistanceFlags;
    if (culture.status === 'REPORTED') culture.reportedAt = new Date();
    await culture.save();
    if (culture.status === 'REPORTED')
      await this.testRequests.setStatus(culture.testRequestId, 'VERIFIED');
    await this.audit.record({
      action: 'UPDATE',
      entityType: 'Culture',
      entityId: culture._id.toString(),
      caseId: culture.caseId.toString(),
      before: { status: before },
      after: { status: culture.status },
      metadata: { actor: actor.userName },
    });
    return this.toCulture(culture);
  }

  async addIsolate(cultureId: string, body: unknown, actor: Actor): Promise<Isolate> {
    const culture = await this.cultureModel.findById(cultureId).exec();
    if (!culture) throw new NotFoundException('Culture not found.');
    const parsed = organismSchema
      .partial()
      .extend({ notes: organismSchema.shape.name.optional() })
      .safeParse(body);
    const raw = body as { organismCode?: string; notes?: string };
    const organism = raw.organismCode
      ? await this.organismModel.findOne({ code: raw.organismCode.toUpperCase() }).exec()
      : null;
    if (!organism) throw new NotFoundException('Organism not found.');
    if (parsed.success) {
      // organismSchema is only used to keep the body non-empty for older clients; the organism lookup is authoritative.
    }
    const isolate = await this.isolateModel.create({
      cultureId: culture._id,
      organismCode: organism.code,
      organismName: organism.name,
      gram: organism.gram,
      notes: raw.notes ?? null,
    });
    culture.organismCode = organism.code;
    if (culture.status === 'READ') culture.status = 'ID_DONE';
    else if (culture.status === 'RECEIVED' || culture.status === 'PLATED')
      culture.status = 'ID_DONE';
    await culture.save();
    await this.audit.record({
      action: 'CREATE',
      entityType: 'Isolate',
      entityId: isolate._id.toString(),
      caseId: culture.caseId.toString(),
      after: this.toIsolate(isolate),
      metadata: { actor: actor.userName },
    });
    return this.toIsolate(isolate);
  }

  async susceptibility(
    cultureId: string,
    body: unknown,
    actor: Actor,
  ): Promise<SusceptibilityResult> {
    const parsed = susceptibilitySchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const culture = await this.cultureModel.findById(cultureId).exec();
    if (!culture) throw new NotFoundException('Culture not found.');
    const isolate = await this.isolateModel.findById(parsed.data.isolateId).exec();
    if (!isolate || !isolate.cultureId.equals(culture._id))
      throw new NotFoundException('Isolate not found.');
    const antibiotic = await this.antibioticModel
      .findOne({ code: parsed.data.antibioticCode.toUpperCase() })
      .exec();
    if (!antibiotic) throw new NotFoundException('Antibiotic not found.');
    const breakpoint = await this.breakpointModel
      .findOne({
        organismCode: isolate.organismCode,
        antibioticCode: antibiotic.code,
        method: parsed.data.method,
        active: true,
      })
      .exec();
    if (!breakpoint)
      throw new BadRequestException(
        `No ${parsed.data.method} breakpoint for ${isolate.organismCode}/${antibiotic.code}.`,
      );
    const interpretation = this.interpret(parsed.data.value, breakpoint);
    const flags = new Set(culture.resistanceFlags);
    if (interpretation === 'R' && antibiotic.code === 'OXA' && isolate.organismCode.includes('SA'))
      flags.add('MRSA');
    if (
      interpretation === 'R' &&
      ['CAZ', 'CRO', 'CTX'].includes(antibiotic.code) &&
      ['EC', 'KP'].includes(isolate.organismCode)
    )
      flags.add('ESBL');
    if (interpretation === 'R' && antibiotic.code === 'VAN') flags.add('VRE');
    if (interpretation === 'R' && antibiotic.code === 'MEM' && isolate.organismCode.includes('KP'))
      flags.add('CRE');
    const ruleFlags = await this.evaluateRuleFlags(isolate, antibiotic, interpretation);
    for (const flag of ruleFlags) {
      flags.add(flag);
    }
    culture.resistanceFlags = Array.from(flags);
    culture.ruleFlags = Array.from(new Set([...(culture.ruleFlags ?? []), ...ruleFlags]));
    if (culture.status !== 'AST_DONE' && culture.status !== 'REPORTED') {
      culture.status = culture.status === 'ID_DONE' ? 'AST_DONE' : 'AST_DONE';
    }
    await culture.save();
    const row = await this.susceptibilityModel
      .findOneAndUpdate(
        { cultureId: culture._id, antibioticCode: antibiotic.code },
        {
          $set: {
            isolateId: isolate._id,
            antibioticName: antibiotic.name,
            method: parsed.data.method,
            value: parsed.data.value,
            interpretation,
            breakpointId: breakpoint._id,
            standard: breakpoint.standard,
            breakpointVersion: breakpoint.version,
            unit: breakpoint.unit,
            notes: parsed.data.notes ?? null,
          },
        },
        { upsert: true, new: true },
      )
      .exec();
    await this.audit.record({
      action: 'CREATE',
      entityType: 'SusceptibilityResult',
      entityId: row!._id.toString(),
      caseId: culture.caseId.toString(),
      after: this.toSusceptibility(row!),
      metadata: { actor: actor.userName, rule: 'AST_BREAKPOINT', breakpoint: breakpoint.standard },
    });
    return this.toSusceptibility(row!);
  }

  async rules(): Promise<MicroRule[]> {
    const rows = await this.microRuleModel.find({}).sort({ code: 1 }).exec();
    return rows.map((row) => this.toRule(row));
  }

  async createRule(body: unknown, actor: Actor): Promise<MicroRule> {
    const parsed = microRuleSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const existing = await this.microRuleModel.findOne({ code: parsed.data.code.toUpperCase() }).exec();
    if (existing) throw new ConflictException('A rule with this code already exists.');
    const row = await this.microRuleModel.create({
      ...parsed.data,
      code: parsed.data.code.toUpperCase(),
      organismCode: parsed.data.organismCode?.toUpperCase() ?? null,
      antibioticCode: parsed.data.antibioticCode?.toUpperCase() ?? null,
      active: false,
      approvedBy: null,
      approvedAt: null,
      createdBy: actor.userId ? new Types.ObjectId(actor.userId) : null,
    });
    await this.audit.record({
      action: 'CREATE',
      entityType: 'MicroRule',
      entityId: row._id.toString(),
      after: this.toRule(row),
      metadata: { actor: actor.userName, note: 'Rule is inactive until a microbiologist approves it.' },
    });
    return this.toRule(row);
  }

  async approveRule(id: string, actor: Actor): Promise<MicroRule> {
    const rule = await this.microRuleModel.findById(id).exec();
    if (!rule) throw new NotFoundException('Rule not found.');
    if (!rule.expectedInterpretation)
      throw new BadRequestException('A rule needs an expected interpretation before approval.');
    rule.active = true;
    rule.approvedBy = actor.userId ? new Types.ObjectId(actor.userId) : null;
    rule.approvedAt = new Date();
    await rule.save();
    await this.audit.record({
      action: 'UPDATE',
      entityType: 'MicroRule',
      entityId: rule._id.toString(),
      before: { active: false },
      after: { active: true, approvedBy: actor.userName },
      metadata: { actor: actor.userName, action: 'RULE_APPROVAL' },
    });
    return this.toRule(rule);
  }

  async approveCulture(id: string, body: unknown, actor: Actor): Promise<Culture> {
    const parsed = microApproveSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const culture = await this.cultureModel.findById(id).exec();
    if (!culture) throw new NotFoundException('Culture not found.');
    if (culture.approvedAt) throw new ConflictException('This culture report has already been approved.');
    const [isolates, susceptibilities] = await Promise.all([
      this.isolateModel.find({ cultureId: culture._id }).exec(),
      this.susceptibilityModel.find({ cultureId: culture._id }).exec(),
    ]);
    if (!isolates.length) throw new BadRequestException('Identify an organism before approving the report.');
    if (!susceptibilities.length)
      throw new BadRequestException('Enter at least one susceptibility result before approving the report.');
    if (culture.status !== 'AST_DONE' && culture.status !== 'REPORTED')
      throw new BadRequestException('Complete and review the AST before approving the report.');
    const pendingFlags = (culture.ruleFlags ?? []).filter(
      (flag) => !(parsed.data.acknowledgeFlags ?? []).includes(flag),
    );
    if (pendingFlags.length)
      throw new BadRequestException(
        `Review and acknowledge these rule flags before approval: ${pendingFlags.join(', ')}`,
      );
    const caseDoc = await this.caseModel.findById(culture.caseId).exec();
    if (!caseDoc) throw new NotFoundException('Case not found.');
    const now = new Date();
    culture.status = 'REPORTED';
    culture.reportedAt = now;
    culture.approvedAt = now;
    culture.approvedBy = actor.userId ? new Types.ObjectId(actor.userId) : null;
    culture.approvedByRole = actor.userRole;
    culture.reportText = parsed.data.reportText;
    culture.reportVersion = (culture.reportVersion ?? 0) + 1;
    await culture.save();
    await this.testRequests.setStatus(culture.testRequestId, 'VERIFIED');
    await this.audit.record({
      action: 'UPDATE',
      entityType: 'Culture',
      entityId: culture._id.toString(),
      caseId: culture.caseId.toString(),
      before: { status: 'AST_DONE', reportVersion: culture.reportVersion - 1 },
      after: { status: 'REPORTED', approvedBy: actor.userName, reportVersion: culture.reportVersion },
      metadata: { actor: actor.userName, action: 'MICRO_REPORT_APPROVAL' },
    });
    try {
      await this.notifications.send({
        labId: requireTenant().labId,
        type: 'MICRO_REPORT_READY',
        title: 'Microbiology report ready',
        body: `A microbiology report is ready for case ${caseDoc.accessionNumber}.`,
        channels: ['IN_APP', ...(caseDoc.referringClinician.email ? (['EMAIL'] as const) : [])],
        recipient: {
          email: caseDoc.referringClinician.email ?? undefined,
          name: caseDoc.referringClinician.name,
        },
        caseId: caseDoc._id.toString(),
        entityType: 'Culture',
        entityId: culture._id.toString(),
        metadata: { reportVersion: culture.reportVersion },
      });
    } catch {
      // The approved report remains available in the laboratory if notification delivery fails.
    }
    return this.toCulture(culture);
  }

  async report(id: string): Promise<MicroReport> {
    const culture = await this.cultureModel.findById(id).exec();
    if (!culture) throw new NotFoundException('Culture not found.');
    const [caseDoc, patient, isolates, susceptibilities] = await Promise.all([
      this.caseModel.findById(culture.caseId).exec(),
      this.patientModel.findById(culture.patientId).exec(),
      this.isolateModel.find({ cultureId: culture._id }).sort({ createdAt: 1 }).exec(),
      this.susceptibilityModel.find({ cultureId: culture._id }).sort({ createdAt: 1 }).exec(),
    ]);
    return {
      cultureId: culture._id.toString(),
      caseId: culture.caseId.toString(),
      accessionNumber: caseDoc?.accessionNumber ?? '—',
      patientName: patient ? `${patient.firstName} ${patient.lastName}` : '—',
      reportText: culture.reportText ?? '',
      version: culture.reportVersion ?? 0,
      status: culture.status,
      approvedBy: culture.approvedBy?.toString() ?? null,
      approvedAt: culture.approvedAt?.toISOString() ?? null,
      isolates: isolates.map((row) => this.toIsolate(row)),
      susceptibilities: susceptibilities.map((row) => this.toSusceptibility(row)),
    };
  }

  private async firstIsolatePipeline(from?: string, to?: string, ward?: string): Promise<PipelineStage[]> {
    const labId = new Types.ObjectId(requireTenant().labId);
    const match: Record<string, unknown> = { labId };
    if (ward) match.ward = ward;
    if (from || to) {
      const range: Record<string, Date> = {};
      if (from) range.$gte = new Date(from);
      if (to) range.$lte = new Date(to);
      match.createdAt = range;
    }
    return [
      { $match: match },
      { $lookup: { from: 'isolates', localField: '_id', foreignField: 'cultureId', as: 'isolate' } },
      { $unwind: '$isolate' },
      { $sort: { patientId: 1, 'isolate.organismCode': 1, createdAt: 1, _id: 1, 'isolate._id': 1 } },
      {
        $group: {
          _id: { patientId: '$patientId', organismCode: '$isolate.organismCode' },
          isolateId: { $first: '$isolate._id' },
          organismCode: { $first: '$isolate.organismCode' },
          organismName: { $first: '$isolate.organismName' },
          gram: { $first: '$isolate.gram' },
          patientId: { $first: '$patientId' },
          cultureId: { $first: '$_id' },
          ward: { $first: { $ifNull: ['$ward', 'Unspecified'] } },
          specimenType: { $first: '$specimenType' },
          ruleFlags: { $first: '$ruleFlags' },
          receivedAt: { $first: '$createdAt' },
        },
      },
      {
        $lookup: {
          from: 'susceptibility_results',
          localField: 'isolateId',
          foreignField: 'isolateId',
          as: 'susceptibilities',
        },
      },
    ];
  }

  async antibiogram(from?: string, to?: string, ward?: string): Promise<AntibiogramRow[]> {
    const pipeline = await this.firstIsolatePipeline(from, to, ward);
    const rows = await this.cultureModel
      .aggregate([
        ...pipeline,
        { $unwind: '$susceptibilities' },
        {
          $group: {
            _id: {
              organismCode: '$organismCode',
              antibioticCode: '$susceptibilities.antibioticCode',
              ward: '$ward',
            },
            organismName: { $first: '$organismName' },
            antibioticName: { $first: '$susceptibilities.antibioticName' },
            tested: { $sum: 1 },
            susceptible: { $sum: { $cond: [{ $eq: ['$susceptibilities.interpretation', 'S'] }, 1, 0] } },
            intermediate: { $sum: { $cond: [{ $eq: ['$susceptibilities.interpretation', 'I'] }, 1, 0] } },
            resistant: { $sum: { $cond: [{ $eq: ['$susceptibilities.interpretation', 'R'] }, 1, 0] } },
          },
        },
        { $sort: { organismName: 1, antibioticName: 1, '_id.ward': 1 } },
      ])
      .exec();
    return rows.map((row) => {
      const tested = Number(row.tested);
      return {
        organismCode: row._id.organismCode,
        organismName: row.organismName,
        antibioticCode: row._id.antibioticCode,
        antibioticName: row.antibioticName,
        ward: row._id.ward,
        periodStart: from ?? null,
        periodEnd: to ?? null,
        tested,
        susceptible: Number(row.susceptible),
        intermediate: Number(row.intermediate),
        resistant: Number(row.resistant),
        susceptibilityPercent: tested ? Math.round((Number(row.susceptible) / tested) * 1000) / 10 : 0,
        warning: tested < 30 ? `Only ${tested} first isolates — interpret with caution (fewer than 30).` : null,
        insufficientData: tested < 30,
      };
    });
  }

  async whonet(from?: string, to?: string, ward?: string): Promise<string> {
    const rows = await this.antibiogram(from, to, ward);
    const header = ['Organism', 'Antibiotic', 'Ward', 'Tested', 'Susceptible', 'Intermediate', 'Resistant', 'S_Percent', 'Warning'];
    const lines = [
      header.join(';'),
      ...rows.map((row) => [row.organismCode, row.antibioticCode, row.ward ?? 'Unspecified', row.tested, row.susceptible, row.intermediate, row.resistant, row.susceptibilityPercent, row.warning ?? ''].join(';')),
    ];
    return lines.join('\n');
  }

  async approveWhonet(body: unknown, actor: Actor): Promise<{ approvalId: string; expiresAt: string }> {
    const parsed = microWhonetApprovalSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    const approval = await this.whonetApprovalModel.create({
      type: 'WHONET_LINE_LIST',
      from: parsed.data.from ? new Date(parsed.data.from) : null,
      to: parsed.data.to ? new Date(parsed.data.to) : null,
      ward: parsed.data.ward ?? null,
      purpose: parsed.data.purpose,
      anonymized: true,
      usageTermsAccepted: true,
      approvedBy: actor.userId ? new Types.ObjectId(actor.userId) : new Types.ObjectId(),
      approvedAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 3_600_000),
    });
    await this.audit.record({
      action: 'CREATE',
      entityType: 'MicroWhonetApproval',
      entityId: approval._id.toString(),
      after: { from: approval.from, to: approval.to, ward: approval.ward, purpose: approval.purpose, anonymized: true },
      metadata: { actor: actor.userName, action: 'WHONET_EXPORT_APPROVAL' },
    });
    return { approvalId: approval._id.toString(), expiresAt: approval.expiresAt.toISOString() };
  }

  async whonetLineList(approvalId: string): Promise<string> {
    const approval = await this.whonetApprovalModel.findById(approvalId).exec();
    if (!approval) throw new NotFoundException('Export approval not found.');
    if (approval.expiresAt < new Date()) throw new BadRequestException('Export approval has expired. Request a new approval.');
    const pipeline = await this.firstIsolatePipeline(
      approval.from?.toISOString(),
      approval.to?.toISOString(),
      approval.ward ?? undefined,
    );
    const rows = await this.cultureModel
      .aggregate([
        ...pipeline,
        { $unwind: '$susceptibilities' },
        {
          $lookup: {
            from: 'patients',
            localField: 'patientId',
            foreignField: '_id',
            as: 'patient',
          },
        },
        { $unwind: { path: '$patient', preserveNullAndEmptyArrays: true } },
        { $sort: { organismCode: 1, 'susceptibilities.antibioticCode': 1, 'susceptibilities.createdAt': 1 } },
      ])
      .exec();
    const period = `${approval.from?.toISOString() ?? 'start'}:${approval.to?.toISOString() ?? 'end'}`;
    const header = [
      'Patno', 'Sex', 'Age', 'Ward', 'Specimen', 'Organism', 'Antibiotic', 'Method',
      'Interpretation', 'RawValue', 'Unit', 'BreakpointStandard', 'BreakpointVersion', 'RuleFlags', 'ApprovedPurpose',
    ];
    const escape = (value: unknown): string => {
      const text = value === null || value === undefined ? '' : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [header.join(',')];
    for (const row of rows) {
      const patientCode = `P-${createHash('sha256')
        .update(`${requireTenant().labId}:${String(row.patientId)}:${period}:${approval.ward ?? 'all'}`)
        .digest('hex')
        .slice(0, 16)}`;
      lines.push([
        patientCode,
        row.patient?.sex ?? '',
        row.patient?.age ?? '',
        row.ward ?? 'Unspecified',
        row.specimenType ?? '',
        row.organismCode,
        row.susceptibilities.antibioticCode,
        row.susceptibilities.method,
        row.susceptibilities.interpretation,
        row.susceptibilities.value ?? '',
        row.susceptibilities.unit ?? '',
        row.susceptibilities.standard ?? '',
        row.susceptibilities.breakpointVersion ?? '',
        (row.ruleFlags ?? []).join(';'),
        approval.purpose,
      ].map(escape).join(','));
    }
    return lines.join('\n');
  }

  private async evaluateRuleFlags(
    isolate: IsolateEntity,
    antibiotic: AntibioticEntity,
    interpretation: 'S' | 'I' | 'R',
  ): Promise<string[]> {
    const rules = await this.microRuleModel
      .find({ active: true, approvedAt: { $ne: null } })
      .exec();
    const flags: string[] = [];
    for (const rule of rules) {
      if (rule.organismCode && rule.organismCode !== isolate.organismCode) continue;
      if (rule.antibioticCode && rule.antibioticCode !== antibiotic.code) continue;
      if (!rule.expectedInterpretation || rule.expectedInterpretation === interpretation) continue;
      if (!rule.flagWhenDifferent) continue;
      flags.push(`RULE:${rule.code}`);
    }
    return flags;
  }

  async importBreakpoints(body: unknown, actor: Actor): Promise<{ imported: number; approvalRequired: true }> {
    const parsed = breakpointImportSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(' '));
    let imported = 0;
    for (const row of parsed.data.rows) {
      const existing = await this.breakpointModel.findOne({
        organismCode: row.organismCode.toUpperCase(),
        antibioticCode: row.antibioticCode.toUpperCase(),
        method: row.method,
      }).exec();
      if (existing?.approvedAt) continue;
      await this.breakpointModel.updateOne(
        {
          organismCode: row.organismCode.toUpperCase(),
          antibioticCode: row.antibioticCode.toUpperCase(),
          method: row.method,
        },
        {
          $set: {
            standard: parsed.data.standard,
            version: parsed.data.version,
            unit: row.unit ?? null,
            susceptibleThreshold: row.susceptibleThreshold,
            resistantThreshold: row.resistantThreshold,
            firstLine: row.firstLine ?? true,
            active: false,
            sourceUrl: parsed.data.sourceUrl,
            sourceCitation: parsed.data.sourceCitation,
            approvedBy: null,
            approvedAt: null,
          },
          $setOnInsert: { organismCode: row.organismCode.toUpperCase(), antibioticCode: row.antibioticCode.toUpperCase(), method: row.method },
        },
        { upsert: true },
      );
      imported += 1;
    }
    await this.audit.record({
      action: 'CREATE',
      entityType: 'BreakpointImport',
      entityId: null,
      after: { standard: parsed.data.standard, version: parsed.data.version, sourceUrl: parsed.data.sourceUrl, sourceCitation: parsed.data.sourceCitation, imported },
      metadata: { actor: actor.userName, approvalRequired: true, usageTermsAccepted: true },
    });
    return { imported, approvalRequired: true };
  }

  async approveBreakpoint(id: string, actor: Actor): Promise<Breakpoint> {
    const row = await this.breakpointModel.findById(id).exec();
    if (!row) throw new NotFoundException('Breakpoint not found.');
    if (!row.sourceUrl || !row.sourceCitation)
      throw new BadRequestException('Breakpoint provenance is incomplete.');
    row.active = true;
    row.approvedBy = actor.userId ? new Types.ObjectId(actor.userId) : null;
    row.approvedAt = new Date();
    await row.save();
    await this.audit.record({
      action: 'UPDATE',
      entityType: 'Breakpoint',
      entityId: row._id.toString(),
      before: { active: false },
      after: { active: true, approvedBy: actor.userName, sourceCitation: row.sourceCitation },
      metadata: { actor: actor.userName, action: 'BREAKPOINT_APPROVAL' },
    });
    return this.toBreakpoint(row);
  }

  private interpret(value: number, breakpoint: BreakpointEntity) {
    if (breakpoint.method === 'MIC') {
      if (value <= breakpoint.susceptibleThreshold) return 'S' as const;
      if (value >= breakpoint.resistantThreshold) return 'R' as const;
      return 'I' as const;
    }
    if (value >= breakpoint.susceptibleThreshold) return 'S' as const;
    if (value <= breakpoint.resistantThreshold) return 'R' as const;
    return 'I' as const;
  }

  private async toCulture(culture: CultureEntity): Promise<Culture> {
    const [caseDoc, patient, organism] = await Promise.all([
      this.caseModel.findById(culture.caseId).exec(),
      this.patientModel.findById(culture.patientId).exec(),
      culture.organismCode
        ? this.organismModel.findOne({ code: culture.organismCode }).exec()
        : null,
    ]);
    return {
      id: culture._id.toString(),
      caseId: culture.caseId.toString(),
      accessionNumber: caseDoc?.accessionNumber ?? '—',
      patientId: culture.patientId.toString(),
      patientName: patient ? `${patient.firstName} ${patient.lastName}` : '—',
      testRequestId: culture.testRequestId.toString(),
      specimenId: culture.specimenId?.toString() ?? null,
      ward: culture.ward,
      status: culture.status,
      specimenType: culture.specimenType,
      plateType: culture.plateType,
      media: culture.media,
      incubation: culture.incubation,
      organismCode: culture.organismCode,
      organismName: organism?.name ?? null,
      colonyCount: culture.colonyCount,
      notes: culture.notes,
      resistanceFlags: culture.resistanceFlags,
      ruleFlags: culture.ruleFlags ?? [],
      reportedAt: culture.reportedAt?.toISOString() ?? null,
      approvedBy: culture.approvedBy?.toString() ?? null,
      approvedAt: culture.approvedAt?.toISOString() ?? null,
      approvedByRole: culture.approvedByRole,
      reportText: culture.reportText,
      reportVersion: culture.reportVersion ?? 0,
      createdAt: culture.createdAt.toISOString(),
      updatedAt: culture.updatedAt.toISOString(),
    };
  }

  private toOrganism(row: OrganismEntity): Organism {
    return {
      id: row._id.toString(),
      code: row.code,
      name: row.name,
      gram: row.gram,
      whonetCode: row.whonetCode,
      active: row.active,
    };
  }
  private toAntibiotic(row: AntibioticEntity): Antibiotic {
    return {
      id: row._id.toString(),
      code: row.code,
      name: row.name,
      className: row.className,
      whonetCode: row.whonetCode,
      active: row.active,
    };
  }
  private toBreakpoint(row: BreakpointEntity): Breakpoint {
    return {
      id: row._id.toString(),
      standard: row.standard,
      version: row.version,
      organismCode: row.organismCode,
      antibioticCode: row.antibioticCode,
      method: row.method,
      susceptibleThreshold: row.susceptibleThreshold,
      resistantThreshold: row.resistantThreshold,
      unit: row.unit,
      firstLine: row.firstLine,
      active: row.active,
      sourceUrl: row.sourceUrl,
      sourceCitation: row.sourceCitation,
      approvedBy: row.approvedBy?.toString() ?? null,
      approvedAt: row.approvedAt?.toISOString() ?? null,
    };
  }
  private toRule(row: MicroRuleEntity): MicroRule {
    return {
      id: row._id.toString(),
      code: row.code,
      name: row.name,
      organismCode: row.organismCode,
      antibioticCode: row.antibioticCode,
      expectedInterpretation: row.expectedInterpretation,
      flagWhenDifferent: row.flagWhenDifferent,
      severity: row.severity,
      message: row.message,
      active: row.active,
      approvedBy: row.approvedBy?.toString() ?? null,
      approvedAt: row.approvedAt?.toISOString() ?? null,
    };
  }
  private toIsolate(row: IsolateEntity): Isolate {
    return {
      id: row._id.toString(),
      cultureId: row.cultureId.toString(),
      organismCode: row.organismCode,
      organismName: row.organismName,
      gram: row.gram,
      notes: row.notes,
      identifiedAt: row.identifiedAt?.toISOString() ?? null,
    };
  }
  private toSusceptibility(row: SusceptibilityEntity): SusceptibilityResult {
    return {
      id: row._id.toString(),
      cultureId: row.cultureId.toString(),
      isolateId: row.isolateId.toString(),
      antibioticCode: row.antibioticCode,
      antibioticName: row.antibioticName,
      method: row.method,
      value: row.value,
      interpretation: row.interpretation,
      breakpointId: row.breakpointId?.toString() ?? null,
      standard: row.standard,
      breakpointVersion: row.breakpointVersion ?? null,
      unit: row.unit,
      notes: row.notes,
    };
  }
}
