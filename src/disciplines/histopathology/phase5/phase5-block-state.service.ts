import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type ClientSession } from 'mongoose';
import { canTransitionBlock, canonicalBlockState } from './phase5-block-state';
import { BlockModelName } from '../blocks/block.schema';

@Injectable()
export class Phase5BlockStateService {
  constructor(@InjectModel(BlockModelName) private readonly blockModel: Model<any>) {}

  async createBlock(data: Record<string, unknown>, session?: ClientSession) {
    const block = new this.blockModel({ ...data, status: 'RECEIVED', version: 0 });
    await block.save({ session });
    return this.transition(block._id.toString(), 'RECEIVED', 'GROSSED', 0, session);
  }

  async transition(blockId: string, expected: string, target: string, expectedVersion: number, session?: ClientSession, extra: Record<string, unknown> = {}) {
    const canonicalTarget = canonicalBlockState(target);
    if (!canTransitionBlock(expected, target)) throw new ConflictException(`Illegal block transition: ${expected} -> ${target}`);
    const result = await this.blockModel.findOneAndUpdate(
      { _id: new Types.ObjectId(blockId), status: expected, version: expectedVersion },
      { $set: { ...extra, status: canonicalTarget, ...(target !== canonicalTarget ? { legacyStatus: target } : {}) }, $inc: { version: 1 } },
      { new: true, session },
    ).exec();
    if (!result) throw new ConflictException('The block state changed before this update. Reload and retry.');
    return result;
  }
}
