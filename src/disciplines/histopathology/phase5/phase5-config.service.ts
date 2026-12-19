import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { HistopathologyConfigModelName } from './phase5-config.schema';
import { licenceActivationBlock } from './phase5-config.rules';
import { PHASE5_CHECKLIST_SEEDS } from './phase5-checklist.seed';

const TYPES = ['CHECKLIST', 'GROSS_TEMPLATE', 'CYTOLOGY_TEMPLATE', 'IHC_PANEL', 'IHC_SCORING_RULE', 'POLICY', 'STAGING_EDITION'];

@Injectable()
export class Phase5ConfigService {
  constructor(@InjectModel(HistopathologyConfigModelName) private readonly model: Model<any>) {}

  async list(type: string) {
    if (!TYPES.includes(type)) throw new BadRequestException('Unknown configuration type.');
    return this.model.find({ type }).sort({ code: 1, version: -1 }).limit(500).exec();
  }

  async versions(type: string, code: string) {
    return this.model.find({ type, code: code.toUpperCase() }).sort({ version: -1 }).exec();
  }

  async create(type: string, body: Record<string, unknown>, userId: string | null) {
    if (!TYPES.includes(type)) throw new BadRequestException('Unknown configuration type.');
    if (!body.code || !body.name) throw new BadRequestException('code and name are required.');
    const code = String(body.code).toUpperCase();
    const latest = await this.model.findOne({ type, code }).sort({ version: -1 }).exec();
    if (latest && latest.status === 'ACTIVE' && body.force !== true) {
      // Do not silently overlap an active version; create a new DRAFT version instead.
    }
    const version = (latest?.version ?? 0) + 1;
    return this.model.create({
      type,
      code,
      name: body.name,
      source: body.source ?? 'INTERNAL',
      datasetName: body.datasetName ?? null,
      datasetVersion: body.datasetVersion ?? null,
      publicationDate: body.publicationDate ? new Date(String(body.publicationDate)) : null,
      edition: body.edition ?? null,
      schema: body.schema ?? null,
      licence: body.licence ?? null,
      licenceConfirmed: false,
      version,
      status: 'DRAFT',
      changeReason: body.changeReason ?? null,
      effectiveFrom: body.effectiveFrom ? new Date(String(body.effectiveFrom)) : null,
      isSeed: Boolean(body.isSeed),
      stagingEdition: body.stagingEdition ?? null,
      stagingEditionExpected: body.stagingEditionExpected ?? body.stagingEdition ?? null,
      stagingEditionVerified: false,
      createdBy: userId ? new Types.ObjectId(userId) : null,
    });
  }

  async confirmLicence(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.model.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Configuration not found.');
    if (row.type !== 'CHECKLIST') throw new BadRequestException('Licence confirmation applies to checklists only.');
    const licence = body.licence as { provider?: string; licenceNote?: string } | undefined;
    if (!licence?.provider || !licence?.licenceNote) {
      throw new BadRequestException('licence.provider and licence.licenceNote are required.');
    }
    row.licence = { ...row.licence, ...licence, loadedBy: userId, loadedAt: new Date() };
    row.licenceConfirmed = true;
    row.licenceConfirmedBy = userId ? new Types.ObjectId(userId) : null;
    row.licenceConfirmedAt = new Date();
    await row.save();
    return row;
  }

  async seedChecklists() {
    let created = 0;
    for (const seed of PHASE5_CHECKLIST_SEEDS) {
      const existing = await this.model.findOne({ type: 'CHECKLIST', code: seed.code }).exec();
      if (existing) {
        if (existing.stagingEditionVerified && !existing.stagingEditionVerifiedAt) {
          existing.stagingEditionVerified = false;
          await existing.save();
        }
        continue;
      }
      await this.model.create({
        type: 'CHECKLIST', code: seed.code, name: seed.datasetName,
        datasetName: seed.datasetName, datasetVersion: seed.datasetVersion,
        publicationDate: new Date(seed.publicationDate), source: 'ICCR',
        stagingEditionExpected: seed.stagingEditionExpected,
        stagingEditionVerified: seed.stagingEditionVerified,
        licence: { provider: 'ICCR', licenceNote: 'ICCR published dataset; confirm local licence terms.' },
        licenceConfirmed: false, isSeed: true, version: 1, status: 'DRAFT', schema: { sections: [] },
      });
      created += 1;
    }
    return { created };
  }

  async inactiveChecklists() {
    return this.model.find({ type: 'CHECKLIST', status: { $ne: 'ACTIVE' } }).sort({ code: 1 }).exec();
  }

  async confirmStaging(id: string, body: Record<string, unknown>, userId: string | null) {
    const row = await this.model.findById(id).exec();
    if (!row) throw new NotFoundException('Checklist not found.');
    if (row.type !== 'CHECKLIST') throw new BadRequestException('Not a checklist.');
    if (!body.stagingEdition) throw new BadRequestException('stagingEdition is required.');
    row.stagingEditionExpected = String(body.stagingEdition);
    row.stagingEditionVerified = true;
    row.stagingEditionVerifiedBy = userId ? new Types.ObjectId(userId) : null;
    row.stagingEditionVerifiedAt = new Date();
    await row.save();
    return row;
  }

  async approve(id: string, body: Record<string, unknown> | undefined, userId: string | null) {
    const row = await this.model.findById(this.oid(id)).exec();
    if (!row) throw new NotFoundException('Configuration not found.');
    const block = licenceActivationBlock({ type: row.type, source: row.source, licenceConfirmed: row.licenceConfirmed });
    if (block) throw new ConflictException(block);
    if (row.type === 'CHECKLIST') {
      if (!row.stagingEditionVerified || !row.stagingEditionExpected) throw new ConflictException('The checklist staging edition is UNVERIFIED. A pathologist must confirm it before activation.');
      const setting = await this.model.findOne({ type: 'STAGING_EDITION', code: row.code, status: 'ACTIVE' }).sort({ version: -1 }).exec();
      if (!setting?.stagingEdition) throw new ConflictException('No approved staging edition is configured for this cancer type.');
      if (setting.stagingEdition !== row.stagingEditionExpected) {
        if (!body?.reason) throw new ConflictException('The tenant staging edition differs from the edition this checklist expects. A reason is required.');
        row.stagingEditionConflictReason = String(body.reason);
      }
    }
    await this.model.updateMany(
      { type: row.type, code: row.code, _id: { $ne: row._id }, status: 'ACTIVE' },
      { $set: { status: 'RETIRED' } },
    ).exec();
    row.status = 'ACTIVE';
    row.approvedBy = userId ? new Types.ObjectId(userId) : null;
    row.approvedAt = new Date();
    await row.save();
    return row;
  }

  async retire(id: string) {
    const row = await this.model.findByIdAndUpdate(this.oid(id), { status: 'RETIRED' }, { new: true }).exec();
    if (!row) throw new NotFoundException('Configuration not found.');
    return row;
  }

  private oid(value: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(value)) throw new NotFoundException('Configuration not found.');
    return new Types.ObjectId(value);
  }
}
