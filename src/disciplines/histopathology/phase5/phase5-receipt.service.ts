import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { HistopathologyConfigModelName } from './phase5-config.schema';
import { HistopathologyReceiptModelName } from './phase5-receipt.schema';
import { evaluateFixation, type FixationPolicy } from './phase5-receipt.rules';

@Injectable()
export class Phase5ReceiptService {
  constructor(
    @InjectModel(HistopathologyReceiptModelName) private readonly receiptModel: Model<any>,
    @InjectModel(HistopathologyConfigModelName) private readonly configModel: Model<any>,
  ) {}

  async list(caseId?: string) {
    const filter: Record<string, unknown> = {};
    if (caseId && Types.ObjectId.isValid(caseId)) filter.caseId = new Types.ObjectId(caseId);
    return this.receiptModel.find(filter).sort({ receivedAt: -1 }).limit(300).exec();
  }

  async get(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Receipt not found.');
    const row = await this.receiptModel.findById(id).exec();
    if (!row) throw new NotFoundException('Receipt not found.');
    return row;
  }

  async create(body: Record<string, unknown>, userId: string | null) {
    if (!body.caseId || !body.specimenId) throw new BadRequestException('caseId and specimenId are required.');
    if (!Types.ObjectId.isValid(String(body.caseId)) || !Types.ObjectId.isValid(String(body.specimenId))) {
      throw new BadRequestException('Invalid caseId or specimenId.');
    }
    const policyRow = await this.configModel
      .findOne({ type: 'POLICY', code: 'FIXATION', status: 'ACTIVE' })
      .sort({ version: -1 })
      .exec();
    if (!policyRow) throw new ConflictException('An approved active FIXATION policy is required before receipts can be assessed.');
    const evaluation = evaluateFixation(body as never, (policyRow.schema ?? {}) as FixationPolicy);
    return this.receiptModel.create({
      caseId: new Types.ObjectId(String(body.caseId)),
      specimenId: new Types.ObjectId(String(body.specimenId)),
      clinicalHistory: body.clinicalHistory ?? null,
      specimenType: body.specimenType ?? null,
      site: body.site ?? null,
      fixativeType: body.fixativeType ?? null,
      fixativeVolumeMl: body.fixativeVolumeMl ?? null,
      tissueVolumeMl: body.tissueVolumeMl ?? null,
      tissueToFixativeRatio: evaluation.tissueToFixativeRatio,
      collectionAt: body.collectionAt ? new Date(String(body.collectionAt)) : null,
      devascularisationAt: body.devascularisationAt ? new Date(String(body.devascularisationAt)) : null,
      intoFixativeAt: body.intoFixativeAt ? new Date(String(body.intoFixativeAt)) : null,
      fixationEndedAt: body.fixationEndedAt ? new Date(String(body.fixationEndedAt)) : null,
      receivedAt: body.receivedAt ? new Date(String(body.receivedAt)) : new Date(),
      coldIschaemiaMinutes: evaluation.coldIschaemiaMinutes,
      fixationHours: evaluation.fixationHours,
      containerCount: body.containerCount ?? 1,
      receivedBy: userId ? new Types.ObjectId(userId) : null,
      noFixativeAlert: evaluation.noFixativeAlert,
      wrongFixativeAlert: evaluation.wrongFixativeAlert,
      largeSpecimenSlicingPrompt: evaluation.largeSpecimenSlicingPrompt,
      flags: evaluation.flags,
      policyId: policyRow._id,
      policyVersion: policyRow.version,
      notes: body.notes ?? null,
    });
  }
}
