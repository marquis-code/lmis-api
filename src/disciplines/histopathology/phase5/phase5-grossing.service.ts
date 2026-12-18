import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditService } from '../../../core/audit/audit.service';
import {
  GrossPhotoModelName,
  GrossRecordModelName,
  GrossTaskModelName,
  GrossTemplateModelName,
} from './phase5-grossing.schema';
import {
  buildSpecialHandlingTasks,
  buildTemplateSnapshot,
  missingGrossFields,
} from './phase5-grossing.rules';
import { SEED_GROSS_TEMPLATES } from './phase5-grossing.seed';

@Injectable()
export class Phase5GrossingService {
  constructor(
    @InjectModel(GrossTemplateModelName) private readonly templateModel: Model<any>,
    @InjectModel(GrossRecordModelName) private readonly recordModel: Model<any>,
    @InjectModel(GrossPhotoModelName) private readonly photoModel: Model<any>,
    @InjectModel(GrossTaskModelName) private readonly taskModel: Model<any>,
    private readonly audit: AuditService,
  ) {}

  async templates() { return this.templateModel.find({}).sort({ code: 1, version: -1 }).limit(300).exec(); }
  async templateVersions(code: string) { return this.templateModel.find({ code: code.toUpperCase() }).sort({ version: -1 }).exec(); }

  async seedTemplates(userId: string | null) {
    let created = 0;
    for (const seed of SEED_GROSS_TEMPLATES) {
      const exists = await this.templateModel.findOne({ code: seed.code }).exec();
      if (exists) continue;
      await this.templateModel.create({ ...seed, version: 1, status: 'DRAFT', sourceReference: 'SEED', changeReason: 'Seed gross template', approvedBy: null, approvedAt: null });
      created += 1;
    }
    return { created };
  }

  async createTemplate(body: Record<string, unknown>, userId: string | null) {
    if (!body.code || !body.name || !body.specimenType) throw new BadRequestException('code, name and specimenType are required.');
    const code = String(body.code).toUpperCase();
    const previous = await this.templateModel.findOne({ code }).sort({ version: -1 }).exec();
    if (previous && previous.status === 'ACTIVE') {
      throw new ConflictException('An active version exists. Create a new version instead.');
    }
    const version = (previous?.version ?? 0) + 1;
    return this.templateModel.create({ ...body, code, version, status: 'DRAFT' });
  }

  async updateTemplate(id: string, body: Record<string, unknown>, userId: string | null) {
    const current = await this.templateModel.findById(this.oid(id)).exec();
    if (!current) throw new NotFoundException('Gross template not found.');
    const copy = current.toObject();
    delete copy._id;
    delete copy.__v;
    delete copy.createdAt;
    delete copy.updatedAt;
    const version = (await this.templateModel.countDocuments({ code: current.code })) + 1;
    return this.templateModel.create({ ...copy, ...body, code: current.code, version, status: 'DRAFT', approvedBy: null, approvedAt: null });
  }

  async approveTemplate(id: string, userId: string | null) {
    const row = await this.templateModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross template not found.');
    await this.templateModel.updateMany({ code: row.code, _id: { $ne: row._id }, status: 'ACTIVE' }, { $set: { status: 'RETIRED' } }).exec();
    row.status = 'ACTIVE';
    row.approvedBy = userId ? new Types.ObjectId(userId) : null;
    row.approvedAt = new Date();
    await row.save();
    return row;
  }

  async records(caseId?: string) {
    const filter: Record<string, unknown> = {};
    if (caseId && Types.ObjectId.isValid(caseId)) filter.caseId = new Types.ObjectId(caseId);
    return this.recordModel.find(filter).sort({ createdAt: -1 }).limit(300).exec();
  }

  async getRecord(id: string) {
    const row = await this.recordModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross record not found.');
    return row;
  }

  async createRecord(body: Record<string, unknown>, userId: string | null) {
    if (!body.templateId || !body.caseId || !body.specimenId) throw new BadRequestException('templateId, caseId and specimenId are required.');
    const template = await this.templateModel.findById(this.oid(String(body.templateId))).exec();
    if (!template) throw new NotFoundException('Gross template not found.');
    if (template.status !== 'ACTIVE') throw new ConflictException('An active gross template is required.');
    const snapshot = buildTemplateSnapshot(template);
    const finalLabels = Array.isArray(body.blockLabels) ? body.blockLabels.map(String) : snapshot.blockLabelSuggestions;
    const finalCount = body.blockCount !== undefined && body.blockCount !== null ? Number(body.blockCount) : snapshot.blockCountSuggestion;
    const tasks = buildSpecialHandlingTasks(snapshot.specialHandling);
    const record = await this.recordModel.create({
      caseId: new Types.ObjectId(String(body.caseId)),
      specimenId: new Types.ObjectId(String(body.specimenId)),
      templateId: template._id,
      templateCode: template.code,
      templateVersion: template.version,
      templateSnapshot: snapshot,
      status: 'DRAFT',
      data: body.data ?? {},
      grossDescription: body.grossDescription ?? null,
      suggestedBlockCount: snapshot.blockCountSuggestion,
      suggestedBlockLabels: snapshot.blockLabelSuggestions,
      blockCount: finalCount,
      blockLabels: finalLabels,
      specialHandlingTasks: tasks,
      dictation: body.dictation ?? { transcript: null, dictatedBy: null, dictatedAt: null, reviewedBy: null, reviewedAt: null },
      createdBy: userId ? new Types.ObjectId(userId) : null,
      updatedBy: userId ? new Types.ObjectId(userId) : null,
    });
    await this.taskModel.insertMany(tasks.map((task) => ({ grossRecordId: record._id, caseId: record.caseId, specimenId: record.specimenId, ...task })));
    await this.audit.record({ action: 'CREATE', entityType: 'HistopathologyGrossRecord', entityId: record._id.toString(), after: { templateCode: template.code, templateVersion: template.version, blockLabels: finalLabels }, metadata: { actor: userId } });
    return record;
  }

  async updateRecord(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.recordModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross record not found.');
    if (row.status === 'COMPLETE') throw new ConflictException('A completed gross record cannot be edited; use addendum/correction process.');
    const before = { data: row.data, grossDescription: row.grossDescription, blockLabels: row.blockLabels, blockCount: row.blockCount };
    if (body.data !== undefined) row.data = body.data;
    if (body.grossDescription !== undefined) row.grossDescription = body.grossDescription;
    if (body.blockLabels !== undefined) row.blockLabels = body.blockLabels;
    if (body.blockCount !== undefined) row.blockCount = body.blockCount;
    if (body.dictation !== undefined) row.dictation = body.dictation;
    row.updatedBy = userId ? new Types.ObjectId(userId) : null;
    await row.save();
    await this.audit.record({ action: 'UPDATE', entityType: 'HistopathologyGrossRecord', entityId: row._id.toString(), before, after: { data: row.data, grossDescription: row.grossDescription, blockLabels: row.blockLabels, blockCount: row.blockCount }, metadata: { actor: userId } });
    return row;
  }

  async completeRecord(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.recordModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross record not found.');
    const missing = missingGrossFields(row.templateSnapshot, row.data ?? {}, body.grossDescription ?? row.grossDescription);
    if (missing.length > 0) throw new ConflictException(`Cannot complete gross record. Missing required fields: ${missing.join(', ')}.`);
    const before = { status: row.status };
    row.status = 'COMPLETE';
    row.completedBy = userId ? new Types.ObjectId(userId) : null;
    row.completedAt = new Date();
    await row.save();
    await this.audit.record({ action: 'UPDATE', entityType: 'HistopathologyGrossRecord', entityId: row._id.toString(), before, after: { status: 'COMPLETE' }, metadata: { actor: userId, action: 'COMPLETE' } });
    return row;
  }

  async setDictation(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.recordModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross record not found.');
    row.dictation = { ...(row.dictation ?? {}), transcript: body.transcript ?? null, dictatedBy: userId ? new Types.ObjectId(userId) : null, dictatedAt: new Date() };
    row.updatedBy = userId ? new Types.ObjectId(userId) : null;
    await row.save();
    await this.audit.record({ action: 'UPDATE', entityType: 'HistopathologyGrossRecord', entityId: row._id.toString(), after: { dictation: { dictatedBy: userId } }, metadata: { actor: userId, action: 'DICTATION' } });
    return row;
  }

  async reviewDictation(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.recordModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross record not found.');
    row.dictation = { ...(row.dictation ?? {}), reviewedBy: userId ? new Types.ObjectId(userId) : null, reviewedAt: new Date() };
    if (body.transcript !== undefined) row.dictation.transcript = body.transcript;
    await row.save();
    await this.audit.record({ action: 'UPDATE', entityType: 'HistopathologyGrossRecord', entityId: row._id.toString(), after: { dictation: { reviewedBy: userId } }, metadata: { actor: userId, action: 'DICTATION_REVIEW' } });
    return row;
  }

  async attachPhoto(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.recordModel.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Gross record not found.');
    if (!body.storageKey) throw new BadRequestException('storageKey is required.');
    const photo = await this.photoModel.create({ grossRecordId: row._id, fileId: body.fileId ?? null, storageKey: body.storageKey, caption: body.caption ?? null, mimeType: body.mimeType ?? null, checksum: body.checksum ?? null, position: body.position ?? (row.images?.length ?? 0), uploadedBy: userId ? new Types.ObjectId(userId) : null });
    row.images = [...(row.images ?? []), { id: photo._id.toString(), storageKey: photo.storageKey, caption: photo.caption }];
    await row.save();
    await this.audit.record({ action: 'UPDATE', entityType: 'HistopathologyGrossRecord', entityId: row._id.toString(), after: { image: body.storageKey }, metadata: { actor: userId, action: 'PHOTO' } });
    return photo;
  }

  private oid(value: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(value)) throw new BadRequestException('Invalid identifier.');
    return new Types.ObjectId(value);
  }
}
