import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RetentionPolicyModelName } from './retention.schema';

@Injectable()
export class RetentionService {
  constructor(@InjectModel(RetentionPolicyModelName) private readonly model: Model<any>) {}

  async policies() {
    return this.model.find({}).sort({ recordClass: 1, version: -1 }).limit(200).exec();
  }

  async createPolicy(body: Record<string, unknown>, userId: string | null) {
    if (!body.recordClass) throw new BadRequestException('recordClass is required.');
    const version = (await this.model.countDocuments({ recordClass: body.recordClass })) + 1;
    return this.model.create({
      recordClass: body.recordClass,
      minimumYears: body.minimumYears ?? null,
      indefinite: Boolean(body.indefinite),
      legalBasis: body.legalBasis ?? null,
      version,
      status: 'DRAFT',
      changeReason: body.changeReason ?? null,
      approvedBy: userId ? new Types.ObjectId(userId) : null,
      approvedAt: userId ? new Date() : null,
    });
  }

  async approvePolicy(id: string, userId: string | null) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Retention policy not found.');
    const row = await this.model.findByIdAndUpdate(
      new Types.ObjectId(id),
      { status: 'ACTIVE', approvedBy: userId ? new Types.ObjectId(userId) : null, approvedAt: new Date() },
      { new: true },
    ).exec();
    if (!row) throw new NotFoundException('Retention policy not found.');
    return row;
  }
}
